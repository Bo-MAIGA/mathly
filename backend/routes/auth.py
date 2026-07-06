from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Admin, Parametre, Utilisateur
from schemas import Token, UtilisateurCreate, UtilisateurLogin, UtilisateurOut
from security import creer_token, hasher_mot_de_passe, verifier_mot_de_passe
from services.gamification_service import obtenir_ou_creer

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _est_admin(db: DbSession, utilisateur_id: int) -> bool:
    return db.query(Admin).filter(Admin.utilisateur_id == utilisateur_id).first() is not None


def _utilisateur_out(db: DbSession, utilisateur: Utilisateur) -> UtilisateurOut:
    donnees = UtilisateurOut.model_validate(utilisateur)
    donnees.est_admin = _est_admin(db, utilisateur.id)
    return donnees


@router.post("/inscription", response_model=Token, status_code=201)
def inscription(donnees: UtilisateurCreate, db: DbSession = Depends(get_db)):
    if db.query(Utilisateur).filter(Utilisateur.email == donnees.email).first():
        raise HTTPException(status_code=409, detail="Email deja utilise")

    utilisateur = Utilisateur(
        nom=donnees.nom,
        email=donnees.email,
        mot_de_passe=hasher_mot_de_passe(donnees.mot_de_passe),
        niveau_scolaire=donnees.niveau_scolaire,
    )
    db.add(utilisateur)
    db.commit()
    db.refresh(utilisateur)

    db.add(Parametre(utilisateur_id=utilisateur.id))
    db.commit()
    obtenir_ou_creer(db, utilisateur.id)

    return Token(access_token=creer_token(utilisateur.id),
                 utilisateur=_utilisateur_out(db, utilisateur))


@router.post("/connexion", response_model=Token)
def connexion(donnees: UtilisateurLogin, db: DbSession = Depends(get_db)):
    utilisateur = db.query(Utilisateur).filter(Utilisateur.email == donnees.email).first()
    if utilisateur is None or not verifier_mot_de_passe(donnees.mot_de_passe, utilisateur.mot_de_passe):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    if not utilisateur.est_actif:
        raise HTTPException(status_code=403, detail="Compte desactive")

    utilisateur.derniere_connexion = datetime.utcnow()
    db.commit()

    return Token(access_token=creer_token(utilisateur.id),
                 utilisateur=_utilisateur_out(db, utilisateur))


@router.get("/moi", response_model=UtilisateurOut)
def moi(utilisateur: Utilisateur = Depends(utilisateur_courant), db: DbSession = Depends(get_db)):
    return _utilisateur_out(db, utilisateur)
