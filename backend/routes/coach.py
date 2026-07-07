"""Coach Concours : diagnostic des lacunes, plan de 30 jours personnalise,
seance d'entrainement quotidienne — sans document requis, l'IA genere tout."""
import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Utilisateur
from services.gamification_service import attribuer_xp
from services.llm_service import generer_reponse
from utils.json_llm import extraire_tableau_json

router = APIRouter(prefix="/api/coach", tags=["coach"])

XP_DIAGNOSTIC = 15
XP_SEANCE = 20

THEMES_CONCOURS = [
    "algebre", "analyse", "geometrie", "probabilites",
    "arithmetique", "trigonometrie", "suites et fonctions", "logique",
]


async def _generer(prompt: str, niveau: str) -> str:
    _, reponse = await generer_reponse(prompt, mode="standard", agent="general", niveau=niveau)
    return reponse


CONSIGNE_JSON = ("Reponds UNIQUEMENT avec un tableau JSON. Formules en LaTeX $...$. "
                 "IMPORTANT : double chaque antislash LaTeX (ecris \\\\frac, \\\\sqrt).")


class RequeteDiagnostic(BaseModel):
    objectif: str = Field(min_length=3, max_length=200)  # ex: "concours d'entree ecole d'ingenieur"


@router.post("/diagnostic")
async def generer_diagnostic(donnees: RequeteDiagnostic, db: DbSession = Depends(get_db),
                             utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """16 QCM couvrant les 8 themes du concours (2 par theme), pour localiser
    les lacunes avant de construire le plan."""
    brut = await _generer(
        f"Objectif de l'etudiant : {donnees.objectif}. Niveau : {utilisateur.niveau_scolaire}.\n"
        "Genere exactement 16 questions QCM de diagnostic, 2 par theme parmi : "
        f"{', '.join(THEMES_CONCOURS)}. Difficulte type concours, progressive. "
        '[{"theme": "...", "question": "...", "options": ["...", "...", "...", "..."], '
        '"bonne_reponse": "texte exact d\'une option", "explication": "..."}]. '
        + CONSIGNE_JSON,
        utilisateur.niveau_scolaire,
    )
    try:
        questions = extraire_tableau_json(brut)
    except (ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=502, detail=f"Reponse LLM inexploitable : {exc}")

    return {"questions": [q for q in questions
                          if q.get("question") and q.get("options") and q.get("bonne_reponse")]}


class ResultatDiagnostic(BaseModel):
    objectif: str = Field(min_length=3, max_length=200)
    jours_disponibles: int = Field(ge=7, le=90, default=30)
    heures_par_jour: int = Field(ge=1, le=10, default=3)
    scores_par_theme: dict[str, list[int]]  # theme -> [bonnes, total]


@router.post("/plan")
async def generer_plan(donnees: ResultatDiagnostic, db: DbSession = Depends(get_db),
                       utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """Plan d'entrainement personnalise : plus un theme est faible au
    diagnostic, plus il recoit de jours."""
    bilan = "\n".join(
        f"- {theme} : {score[0]}/{score[1]} bonnes reponses"
        for theme, score in donnees.scores_par_theme.items()
    )
    brut = await _generer(
        f"Tu es un coach de preparation aux concours. Objectif : {donnees.objectif}. "
        f"Niveau actuel : {utilisateur.niveau_scolaire}. "
        f"Temps : {donnees.jours_disponibles} jours, {donnees.heures_par_jour} h/jour.\n"
        f"Resultats du diagnostic :\n{bilan}\n\n"
        f"Construis un plan de {donnees.jours_disponibles} jours : consacre plus de "
        "jours aux themes les plus faibles, garde 20% du temps pour les revisions "
        "espacees des themes deja vus, et reserve les 3 derniers jours a des "
        "concours blancs. "
        '[{"jour": 1, "theme": "...", "objectif": "phrase precise et mesurable", '
        '"exercices": "types d\'exercices a travailler"}]. '
        + CONSIGNE_JSON,
        utilisateur.niveau_scolaire,
    )
    try:
        plan = extraire_tableau_json(brut)
    except (ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=502, detail=f"Reponse LLM inexploitable : {exc}")

    gamification = attribuer_xp(db, utilisateur.id, xp=XP_DIAGNOSTIC)
    return {"plan": plan, "gamification": gamification}


class RequeteSeance(BaseModel):
    theme: str = Field(min_length=3, max_length=100)
    objectif_du_jour: str = Field(default="", max_length=300)


@router.post("/seance")
async def generer_seance(donnees: RequeteSeance, db: DbSession = Depends(get_db),
                         utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """Seance du jour : 5 QCM d'entrainement sur le theme du plan."""
    brut = await _generer(
        f"Seance d'entrainement concours. Theme : {donnees.theme}. "
        f"Objectif du jour : {donnees.objectif_du_jour or 'maitrise du theme'}. "
        f"Niveau : {utilisateur.niveau_scolaire}.\n"
        "Genere exactement 5 questions QCM de difficulte croissante (la derniere "
        "de niveau concours), avec des pieges classiques. "
        '[{"question": "...", "options": ["...", "...", "...", "..."], '
        '"bonne_reponse": "texte exact d\'une option", '
        '"explication": "solution detaillee etape par etape"}]. '
        + CONSIGNE_JSON,
        utilisateur.niveau_scolaire,
    )
    try:
        questions = extraire_tableau_json(brut)
    except (ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=502, detail=f"Reponse LLM inexploitable : {exc}")

    return {"questions": [q for q in questions
                          if q.get("question") and q.get("options") and q.get("bonne_reponse")]}


class ScoreSeance(BaseModel):
    score: int = Field(ge=0)
    total: int = Field(ge=1, le=20)


@router.post("/seance/score")
def valider_seance(donnees: ScoreSeance, db: DbSession = Depends(get_db),
                   utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """XP de la seance : base + proportionnel au score, bonus sans-faute."""
    score = min(donnees.score, donnees.total)
    xp = XP_SEANCE + score * 2 + (10 if score == donnees.total else 0)
    gamification = attribuer_xp(db, utilisateur.id, xp=xp)
    return {"xp_gagne": xp, "gamification": gamification}
