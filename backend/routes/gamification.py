from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Gamification, Utilisateur
from services.gamification_service import (BADGES, NOMS_NIVEAUX, SEUILS_NIVEAUX,
                                           etat_complet)

router = APIRouter(prefix="/api/gamification", tags=["gamification"])


@router.get("/moi")
def mon_etat(db: DbSession = Depends(get_db),
             utilisateur: Utilisateur = Depends(utilisateur_courant)):
    return etat_complet(db, utilisateur.id)


@router.get("/badges")
def catalogue_badges():
    return BADGES


@router.get("/niveaux")
def seuils_niveaux():
    return {"seuils": SEUILS_NIVEAUX, "noms": NOMS_NIVEAUX}


@router.get("/classement")
def classement_top10(db: DbSession = Depends(get_db),
                     utilisateur: Utilisateur = Depends(utilisateur_courant)):
    lignes = (db.query(Gamification, Utilisateur)
              .join(Utilisateur, Gamification.utilisateur_id == Utilisateur.id)
              .order_by(Gamification.xp_total.desc()).limit(10).all())
    return [
        {"nom": u.nom, "xp_total": g.xp_total, "niveau": g.niveau,
         "nom_niveau": NOMS_NIVEAUX[g.niveau - 1], "streak_jours": g.streak_jours,
         "est_moi": u.id == utilisateur.id}
        for g, u in lignes
    ]
