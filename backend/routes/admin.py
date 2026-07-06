"""Administration : utilisateurs, statistiques globales, modules IA."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import admin_courant
from models import Admin, Chat, Message, ModuleIA, Utilisateur
from schemas import UtilisateurOut

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _vers_sortie(db: DbSession, utilisateur: Utilisateur) -> UtilisateurOut:
    donnees = UtilisateurOut.model_validate(utilisateur)
    donnees.est_admin = db.query(Admin).filter(Admin.utilisateur_id == utilisateur.id).first() is not None
    return donnees


@router.get("/utilisateurs", response_model=list[UtilisateurOut])
def lister_utilisateurs(db: DbSession = Depends(get_db),
                        _: Utilisateur = Depends(admin_courant)):
    utilisateurs = db.query(Utilisateur).order_by(Utilisateur.date_creation.desc()).all()
    return [_vers_sortie(db, u) for u in utilisateurs]


@router.patch("/utilisateurs/{utilisateur_id}/basculer-actif", response_model=UtilisateurOut)
def basculer_actif(utilisateur_id: int, db: DbSession = Depends(get_db),
                   _: Utilisateur = Depends(admin_courant)):
    utilisateur = db.get(Utilisateur, utilisateur_id)
    if utilisateur is None:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    utilisateur.est_actif = not utilisateur.est_actif
    db.commit()
    db.refresh(utilisateur)
    return _vers_sortie(db, utilisateur)


@router.get("/statistiques")
def statistiques(db: DbSession = Depends(get_db), _: Utilisateur = Depends(admin_courant)):
    return {
        "utilisateurs": db.query(func.count(Utilisateur.id)).scalar(),
        "chats": db.query(func.count(Chat.id)).scalar(),
        "messages": db.query(func.count(Message.id)).scalar(),
        "latence_moyenne_ms": db.query(func.avg(Message.latence_ms)).scalar(),
    }


@router.get("/modules-ia")
def lister_modules(db: DbSession = Depends(get_db), _: Utilisateur = Depends(admin_courant)):
    return [{"id": m.id, "nom": m.nom, "fournisseur": m.fournisseur, "modele": m.modele,
             "est_actif": m.est_actif, "est_fallback": m.est_fallback}
            for m in db.query(ModuleIA).all()]
