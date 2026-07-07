"""Carnet d'erreurs intelligent + repetition espacee.

Chaque erreur commise dans l'application (quiz Studio, seances Coach) est
enregistree ici, diagnostiquee par l'IA (quelle misconception ?), puis
revient dans la « pile du jour » aux intervalles SM-2 jusqu'a maitrise.
"""
import json
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import ErreurRevision, Utilisateur
from services.gamification_service import attribuer_xp
from services.revision_service import planifier
from utils.json_llm import extraire_tableau_json

router = APIRouter(prefix="/api/revision", tags=["revision"])

XP_RAPPEL_REUSSI = 4
XP_MAITRISE = 15
LIMITE_PILE = 20


class ErreurEntrante(BaseModel):
    question: str = Field(min_length=3)
    bonne_reponse: str = Field(min_length=1)
    ma_reponse: str = Field(min_length=1)
    explication: str = ""
    theme: str = Field(default="general", max_length=100)


class LotErreurs(BaseModel):
    erreurs: list[ErreurEntrante] = Field(min_length=1, max_length=20)


async def _diagnostiquer(erreurs: list[ErreurEntrante], niveau: str) -> list[str | None]:
    """Une phrase de diagnostic par erreur : QUELLE misconception a produit
    cette faute ? Best-effort : en cas d'echec LLM, pas de diagnostic."""
    try:
        from services.llm_service import generer_reponse
        descriptif = "\n".join(
            f"{i + 1}. Question : {e.question[:300]} | Bonne reponse : {e.bonne_reponse[:150]} "
            f"| Reponse de l'etudiant : {e.ma_reponse[:150]}"
            for i, e in enumerate(erreurs)
        )
        _, brut = await generer_reponse(
            "Un etudiant a commis ces erreurs. Pour CHACUNE, identifie en UNE "
            "phrase la misconception ou l'erreur de raisonnement probable "
            "(pas la correction, la CAUSE).\n"
            f"{descriptif}\n"
            'Reponds UNIQUEMENT avec un tableau JSON : [{"n": 1, "diagnostic": "..."}]. '
            "Double chaque antislash LaTeX.",
            niveau=niveau,
        )
        diagnostics = extraire_tableau_json(brut)
        par_numero = {int(d.get("n", 0)): str(d.get("diagnostic", "")) for d in diagnostics}
        return [par_numero.get(i + 1) for i in range(len(erreurs))]
    except Exception:
        return [None] * len(erreurs)


@router.post("/erreurs", status_code=201)
async def enregistrer_erreurs(lot: LotErreurs, db: DbSession = Depends(get_db),
                              utilisateur: Utilisateur = Depends(utilisateur_courant)):
    diagnostics = await _diagnostiquer(lot.erreurs, utilisateur.niveau_scolaire)
    for erreur, diagnostic in zip(lot.erreurs, diagnostics):
        db.add(ErreurRevision(
            utilisateur_id=utilisateur.id,
            question=erreur.question, bonne_reponse=erreur.bonne_reponse,
            ma_reponse=erreur.ma_reponse, explication=erreur.explication,
            diagnostic=diagnostic, theme=erreur.theme,
            prochaine_revision=date.today(),
        ))
    db.commit()
    return {"enregistrees": len(lot.erreurs)}


@router.get("/dues")
def pile_du_jour(db: DbSession = Depends(get_db),
                 utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """Les erreurs a re-tester aujourd'hui (les plus anciennes d'abord)."""
    erreurs = (db.query(ErreurRevision)
               .filter(ErreurRevision.utilisateur_id == utilisateur.id,
                       ErreurRevision.maitrisee.is_(False),
                       ErreurRevision.prochaine_revision <= date.today())
               .order_by(ErreurRevision.prochaine_revision)
               .limit(LIMITE_PILE).all())
    return {"erreurs": [{
        "id": e.id, "question": e.question, "bonne_reponse": e.bonne_reponse,
        "ma_reponse": e.ma_reponse, "explication": e.explication,
        "diagnostic": e.diagnostic, "theme": e.theme,
        "repetitions": e.repetitions,
    } for e in erreurs]}


class ResultatRappel(BaseModel):
    succes: bool


@router.post("/{erreur_id}/resultat")
def resultat_rappel(erreur_id: int, donnees: ResultatRappel,
                    db: DbSession = Depends(get_db),
                    utilisateur: Utilisateur = Depends(utilisateur_courant)):
    erreur = db.get(ErreurRevision, erreur_id)
    if erreur is None or erreur.utilisateur_id != utilisateur.id:
        raise HTTPException(status_code=404, detail="Erreur introuvable")

    erreur.facilite, erreur.intervalle_jours, erreur.repetitions, maitrisee_maintenant = \
        planifier(erreur.facilite, erreur.intervalle_jours, erreur.repetitions, donnees.succes)
    erreur.prochaine_revision = date.today() + timedelta(days=erreur.intervalle_jours)
    vient_d_etre_maitrisee = maitrisee_maintenant and not erreur.maitrisee
    erreur.maitrisee = maitrisee_maintenant
    db.commit()

    xp = 0
    gamification = None
    if donnees.succes:
        xp = XP_RAPPEL_REUSSI + (XP_MAITRISE if vient_d_etre_maitrisee else 0)
        gamification = attribuer_xp(db, utilisateur.id, xp=xp)

    return {"prochaine_revision": erreur.prochaine_revision.isoformat(),
            "intervalle_jours": erreur.intervalle_jours,
            "maitrisee": erreur.maitrisee, "xp_gagne": xp,
            "gamification": gamification}


@router.get("/stats")
def statistiques(db: DbSession = Depends(get_db),
                 utilisateur: Utilisateur = Depends(utilisateur_courant)):
    base = db.query(ErreurRevision).filter(ErreurRevision.utilisateur_id == utilisateur.id)
    dues = base.filter(ErreurRevision.maitrisee.is_(False),
                       ErreurRevision.prochaine_revision <= date.today()).count()
    maitrisees = base.filter(ErreurRevision.maitrisee.is_(True)).count()
    total = base.count()
    par_theme = dict(
        db.query(ErreurRevision.theme, func.count(ErreurRevision.id))
        .filter(ErreurRevision.utilisateur_id == utilisateur.id,
                ErreurRevision.maitrisee.is_(False))
        .group_by(ErreurRevision.theme).all()
    )
    return {"dues_aujourdhui": dues, "maitrisees": maitrisees,
            "total": total, "en_cours_par_theme": par_theme}
