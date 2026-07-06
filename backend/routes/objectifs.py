from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Objectif, Utilisateur
from schemas import ObjectifCreate, ObjectifOut, ObjectifUpdate

router = APIRouter(prefix="/api/objectifs", tags=["objectifs"])


def _objectif_de(db: DbSession, objectif_id: int, utilisateur_id: int) -> Objectif:
    objectif = db.get(Objectif, objectif_id)
    if objectif is None or objectif.utilisateur_id != utilisateur_id:
        raise HTTPException(status_code=404, detail="Objectif introuvable")
    return objectif


@router.get("", response_model=list[ObjectifOut])
def lister(db: DbSession = Depends(get_db),
           utilisateur: Utilisateur = Depends(utilisateur_courant)):
    return (db.query(Objectif).filter(Objectif.utilisateur_id == utilisateur.id)
            .order_by(Objectif.date_creation.desc()).all())


@router.post("", response_model=ObjectifOut, status_code=201)
def creer(donnees: ObjectifCreate, db: DbSession = Depends(get_db),
          utilisateur: Utilisateur = Depends(utilisateur_courant)):
    objectif = Objectif(utilisateur_id=utilisateur.id, **donnees.model_dump())
    db.add(objectif)
    db.commit()
    db.refresh(objectif)
    return objectif


@router.patch("/{objectif_id}", response_model=ObjectifOut)
def modifier(objectif_id: int, donnees: ObjectifUpdate, db: DbSession = Depends(get_db),
             utilisateur: Utilisateur = Depends(utilisateur_courant)):
    objectif = _objectif_de(db, objectif_id, utilisateur.id)
    for champ, valeur in donnees.model_dump(exclude_none=True).items():
        setattr(objectif, champ, valeur)
    if objectif.progres >= objectif.cible:
        objectif.est_complete = True
    db.commit()
    db.refresh(objectif)
    return objectif


@router.delete("/{objectif_id}", status_code=204)
def supprimer(objectif_id: int, db: DbSession = Depends(get_db),
              utilisateur: Utilisateur = Depends(utilisateur_courant)):
    db.delete(_objectif_de(db, objectif_id, utilisateur.id))
    db.commit()
