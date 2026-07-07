"""Studio (style NotebookLM) : generation de resume, flashcards, quiz et devoir
complet a partir d'un document de cours — chaque generation rapporte de l'XP."""
import json
import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Document, Flashcard, QuizQuestion, Utilisateur
from services import rag_service
from services.gamification_service import attribuer_xp
from services.llm_service import generer_reponse

router = APIRouter(prefix="/api/studio", tags=["studio"])

XP_RESUME = 10
XP_FLASHCARDS = 15
XP_QUIZ = 15
XP_DEVOIR = 25

LIMITE_TEXTE = 15000  # caracteres de document envoyes au LLM


def _document_de(db: DbSession, document_id: int, utilisateur_id: int) -> Document:
    document = db.get(Document, document_id)
    if document is None or document.utilisateur_id != utilisateur_id:
        raise HTTPException(status_code=404, detail="Document introuvable")
    return document


def _texte_document(document: Document) -> str:
    import os
    extension = os.path.splitext(document.chemin)[1].lower()
    extracteur = rag_service._EXTRACTEURS.get(extension)
    if extracteur is None:
        raise HTTPException(status_code=422, detail="Type de document non supporte")
    try:
        texte = extracteur(document.chemin)
    except FileNotFoundError:
        raise HTTPException(status_code=410, detail="Fichier du document introuvable sur le serveur")
    if not texte.strip():
        raise HTTPException(status_code=422, detail="Aucun texte exploitable dans ce document")
    return texte[:LIMITE_TEXTE]


def _extraire_json(texte: str):
    """Extrait le premier tableau JSON d'une reponse LLM.

    Tolere les blocs ```json et surtout le LaTeX : les commandes comme \\frac ou
    \\sqrt produisent des sequences d'echappement invalides en JSON strict —
    c'etait la cause des quiz/flashcards qui echouaient systematiquement."""
    texte = re.sub(r"```(?:json)?", "", texte).strip("` \n")
    debut = texte.find("[")
    fin = texte.rfind("]")
    if debut == -1 or fin == -1:
        raise ValueError("Pas de tableau JSON dans la reponse")
    brut = texte[debut:fin + 1]
    try:
        return json.loads(brut)
    except json.JSONDecodeError:
        # La reponse contient des antislashs LaTeX non echappes. On ne peut pas
        # se limiter aux echappements invalides : \frac, \neq, \times passent
        # pour \f, \n, \t (valides) et seraient silencieusement corrompus.
        # On double donc TOUS les antislashs sauf devant une quote.
        repare = re.sub(r'\\(?!")', r"\\\\", brut)
        return json.loads(repare)


async def _generer(prompt: str, niveau: str) -> str:
    _, reponse = await generer_reponse(prompt, mode="standard", agent="general", niveau=niveau)
    return reponse


@router.post("/{document_id}/resume")
async def resume(document_id: int, db: DbSession = Depends(get_db),
                 utilisateur: Utilisateur = Depends(utilisateur_courant)):
    document = _document_de(db, document_id, utilisateur.id)
    texte = _texte_document(document)
    contenu = await _generer(
        "Redige un resume structure et pedagogique du cours suivant : notions cles, "
        "definitions, theoremes (en LaTeX $...$), et points a retenir. "
        f"Sois fidele au document.\n\n---\n{texte}",
        utilisateur.niveau_scolaire,
    )
    gamification = attribuer_xp(db, utilisateur.id, xp=XP_RESUME)
    return {"contenu": contenu, "gamification": gamification}


@router.post("/{document_id}/flashcards")
async def generer_flashcards(document_id: int, nombre: int = 8,
                             db: DbSession = Depends(get_db),
                             utilisateur: Utilisateur = Depends(utilisateur_courant)):
    document = _document_de(db, document_id, utilisateur.id)
    texte = _texte_document(document)
    brut = await _generer(
        f"A partir du cours suivant, genere exactement {min(nombre, 20)} flashcards de revision. "
        'Reponds UNIQUEMENT avec un tableau JSON : [{"recto": "question ou notion", '
        '"verso": "reponse ou definition"}]. Formules en LaTeX $...$. '
        "IMPORTANT : dans le JSON, double chaque antislash LaTeX (ecris \\\\frac, \\\\sqrt)."
        f"\n\n---\n{texte}",
        utilisateur.niveau_scolaire,
    )
    try:
        cartes = _extraire_json(brut)
    except (ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=502, detail=f"Reponse LLM inexploitable : {exc}")

    # Remplace les anciennes flashcards de ce document
    db.query(Flashcard).filter(Flashcard.document_id == document.id).delete()
    objets = [Flashcard(document_id=document.id, utilisateur_id=utilisateur.id,
                        recto=str(c.get("recto", "")), verso=str(c.get("verso", "")))
              for c in cartes if c.get("recto") and c.get("verso")]
    db.add_all(objets)
    db.commit()

    gamification = attribuer_xp(db, utilisateur.id, xp=XP_FLASHCARDS)
    return {"flashcards": [{"id": f.id, "recto": f.recto, "verso": f.verso} for f in objets],
            "gamification": gamification}


@router.post("/{document_id}/quiz")
async def generer_quiz(document_id: int, nombre: int = 5,
                       db: DbSession = Depends(get_db),
                       utilisateur: Utilisateur = Depends(utilisateur_courant)):
    document = _document_de(db, document_id, utilisateur.id)
    texte = _texte_document(document)
    brut = await _generer(
        f"A partir du cours suivant, genere exactement {min(nombre, 15)} questions de quiz QCM. "
        'Reponds UNIQUEMENT avec un tableau JSON : [{"question": "...", '
        '"options": ["A", "B", "C", "D"], "bonne_reponse": "texte exact d\'une option", '
        '"explication": "pourquoi"}]. Formules en LaTeX $...$. '
        "IMPORTANT : dans le JSON, double chaque antislash LaTeX (ecris \\\\frac, \\\\sqrt)."
        f"\n\n---\n{texte}",
        utilisateur.niveau_scolaire,
    )
    try:
        questions = _extraire_json(brut)
    except (ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=502, detail=f"Reponse LLM inexploitable : {exc}")

    db.query(QuizQuestion).filter(QuizQuestion.document_id == document.id).delete()
    objets = []
    for q in questions:
        if not (q.get("question") and q.get("options") and q.get("bonne_reponse")):
            continue
        objets.append(QuizQuestion(
            document_id=document.id, utilisateur_id=utilisateur.id,
            question=str(q["question"]), options=json.dumps(q["options"], ensure_ascii=False),
            bonne_reponse=str(q["bonne_reponse"]), explication=str(q.get("explication", "")),
            niveau=utilisateur.niveau_scolaire,
        ))
    db.add_all(objets)
    db.commit()

    gamification = attribuer_xp(db, utilisateur.id, xp=XP_QUIZ)
    return {"quiz": [{"id": q.id, "question": q.question, "options": json.loads(q.options),
                      "bonne_reponse": q.bonne_reponse, "explication": q.explication}
                     for q in objets],
            "gamification": gamification}


@router.post("/{document_id}/devoir")
async def generer_devoir(document_id: int, db: DbSession = Depends(get_db),
                         utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """Genere le devoir en deux passes distinctes : l'enonce seul, puis le
    corrige redige a partir de cet enonce exact — separation garantie et
    corrige parfaitement aligne sur les exercices."""
    document = _document_de(db, document_id, utilisateur.id)
    texte = _texte_document(document)

    enonce = await _generer(
        "A partir du cours suivant, redige UNIQUEMENT l'enonce d'un devoir de "
        "mathematiques : 3 a 5 exercices progressifs (du plus simple au plus "
        "difficile), chacun avec son bareme (total sur 20 points). "
        "Structure avec ### Exercice N (X points). Formules en LaTeX $...$. "
        "N'inclus AUCUN element de solution ni indication de reponse."
        f"\n\n---\n{texte}",
        utilisateur.niveau_scolaire,
    )

    corrige = await _generer(
        "Voici l'enonce d'un devoir de mathematiques :\n\n"
        f"{enonce}\n\n"
        "Redige le corrige complet de CE devoir : pour chaque exercice, la "
        "solution detaillee etape par etape, le resultat final en **gras**, "
        "et la repartition des points du bareme. Structure avec "
        "### Exercice N — corrige. Formules en LaTeX $...$.",
        utilisateur.niveau_scolaire,
    )

    gamification = attribuer_xp(db, utilisateur.id, xp=XP_DEVOIR)
    return {"enonce": enonce, "corrige": corrige, "gamification": gamification}


class SoumissionDevoir(BaseModel):
    enonce: str = Field(min_length=10)
    reponses: str = Field(min_length=3)
    corrige: str = ""


@router.post("/{document_id}/devoir/evaluer")
async def evaluer_devoir(document_id: int, donnees: SoumissionDevoir,
                         db: DbSession = Depends(get_db),
                         utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """L'etudiant soumet sa copie : l'IA la corrige exercice par exercice
    contre le corrige de reference, note sur 20, et l'XP suit la note (x2)."""
    _document_de(db, document_id, utilisateur.id)

    evaluation = await _generer(
        "Tu corriges la copie d'un etudiant.\n\n"
        f"ENONCE DU DEVOIR :\n{donnees.enonce[:8000]}\n\n"
        + (f"CORRIGE DE REFERENCE :\n{donnees.corrige[:8000]}\n\n" if donnees.corrige else "")
        + f"COPIE DE L'ETUDIANT :\n{donnees.reponses[:8000]}\n\n"
        "Pour CHAQUE exercice : indique les points obtenus sur le bareme "
        "(### Exercice N — X/Y points), ce qui est juste, chaque erreur "
        "precise et comment la corriger. Sois juste mais exigeant : un "
        "exercice non traite vaut 0. Formules en LaTeX $...$.\n"
        "Termine ta reponse par cette ligne exacte : NOTE_FINALE: X/20",
        utilisateur.niveau_scolaire,
    )

    correspondance = re.search(r"NOTE_FINALE\s*:\s*(\d+(?:[.,]\d+)?)", evaluation)
    note = None
    if correspondance:
        note = min(20.0, float(correspondance.group(1).replace(",", ".")))
    xp = round(note * 2) if note is not None else 10
    gamification = attribuer_xp(db, utilisateur.id, xp=xp)
    return {"evaluation": evaluation, "note": note, "xp_gagne": xp,
            "gamification": gamification}


class ScoreQuiz(BaseModel):
    score: int = Field(ge=0)
    total: int = Field(ge=1, le=50)


@router.post("/{document_id}/quiz/score")
def enregistrer_score_quiz(document_id: int, donnees: ScoreQuiz,
                           db: DbSession = Depends(get_db),
                           utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """XP proportionnel au resultat du quiz : 3 XP par bonne reponse,
    +10 XP de bonus pour un sans-faute."""
    _document_de(db, document_id, utilisateur.id)
    score = min(donnees.score, donnees.total)
    xp = score * 3 + (10 if score == donnees.total else 0)
    gamification = attribuer_xp(db, utilisateur.id, xp=xp)
    return {"xp_gagne": xp, "gamification": gamification}


@router.get("/{document_id}/flashcards")
def lister_flashcards(document_id: int, db: DbSession = Depends(get_db),
                      utilisateur: Utilisateur = Depends(utilisateur_courant)):
    _document_de(db, document_id, utilisateur.id)
    cartes = db.query(Flashcard).filter(Flashcard.document_id == document_id).all()
    return {"flashcards": [{"id": f.id, "recto": f.recto, "verso": f.verso} for f in cartes]}


@router.get("/{document_id}/quiz")
def lister_quiz(document_id: int, db: DbSession = Depends(get_db),
                utilisateur: Utilisateur = Depends(utilisateur_courant)):
    _document_de(db, document_id, utilisateur.id)
    questions = db.query(QuizQuestion).filter(QuizQuestion.document_id == document_id).all()
    return {"quiz": [{"id": q.id, "question": q.question, "options": json.loads(q.options),
                      "bonne_reponse": q.bonne_reponse, "explication": q.explication}
                     for q in questions]}
