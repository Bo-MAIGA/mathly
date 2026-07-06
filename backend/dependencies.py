from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session as DbSession

from database import get_db
from models import Admin, Utilisateur
from security import decoder_token

bearer = HTTPBearer()


def utilisateur_courant(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: DbSession = Depends(get_db),
) -> Utilisateur:
    utilisateur_id = decoder_token(credentials.credentials)
    if utilisateur_id is None:
        raise HTTPException(status_code=401, detail="Token invalide ou expire")
    utilisateur = db.get(Utilisateur, utilisateur_id)
    if utilisateur is None or not utilisateur.est_actif:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable ou desactive")
    return utilisateur


def admin_courant(
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: DbSession = Depends(get_db),
) -> Utilisateur:
    admin = db.query(Admin).filter(Admin.utilisateur_id == utilisateur.id).first()
    if admin is None:
        raise HTTPException(status_code=403, detail="Acces administrateur requis")
    return utilisateur
