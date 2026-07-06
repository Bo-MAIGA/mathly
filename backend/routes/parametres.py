from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Parametre, Utilisateur
from schemas import ParametreOut, ParametreUpdate

router = APIRouter(prefix="/api/parametres", tags=["parametres"])


def _parametre_de(db: DbSession, utilisateur_id: int) -> Parametre:
    parametre = db.query(Parametre).filter(Parametre.utilisateur_id == utilisateur_id).first()
    if parametre is None:
        parametre = Parametre(utilisateur_id=utilisateur_id)
        db.add(parametre)
        db.commit()
        db.refresh(parametre)
    return parametre


@router.get("", response_model=ParametreOut)
def obtenir(db: DbSession = Depends(get_db),
            utilisateur: Utilisateur = Depends(utilisateur_courant)):
    return _parametre_de(db, utilisateur.id)


@router.patch("", response_model=ParametreOut)
def modifier(donnees: ParametreUpdate, db: DbSession = Depends(get_db),
             utilisateur: Utilisateur = Depends(utilisateur_courant)):
    parametre = _parametre_de(db, utilisateur.id)
    for champ, valeur in donnees.model_dump(exclude_none=True).items():
        setattr(parametre, champ, valeur)
    db.commit()
    db.refresh(parametre)
    return parametre
