from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Gamification, Utilisateur
from schemas import ClassementEntree, GamificationOut
from services.gamification_service import BADGES, SEUILS_NIVEAUX, obtenir_ou_creer

router = APIRouter(prefix="/api/gamification", tags=["gamification"])


@router.get("/moi", response_model=GamificationOut)
def mon_etat(db: DbSession = Depends(get_db),
             utilisateur: Utilisateur = Depends(utilisateur_courant)):
    return obtenir_ou_creer(db, utilisateur.id)


@router.get("/badges")
def catalogue_badges():
    return BADGES


@router.get("/niveaux")
def seuils_niveaux():
    return {"seuils": SEUILS_NIVEAUX}


@router.get("/classement", response_model=list[ClassementEntree])
def classement_top10(db: DbSession = Depends(get_db),
                     _: Utilisateur = Depends(utilisateur_courant)):
    lignes = (db.query(Gamification, Utilisateur)
              .join(Utilisateur, Gamification.utilisateur_id == Utilisateur.id)
              .order_by(Gamification.xp_total.desc()).limit(10).all())
    return [ClassementEntree(nom=u.nom, xp_total=g.xp_total, niveau=g.niveau)
            for g, u in lignes]
