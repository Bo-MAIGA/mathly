"""Calcul symbolique SymPy + tracage Matplotlib."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Utilisateur
from schemas import CalculRequete, CalculResultat
from services.gamification_service import attribuer_badge, attribuer_xp
from services.plot_service import tracer_fonction
from services.sympy_service import calculer

router = APIRouter(prefix="/api/calcul", tags=["calcul"])


@router.post("", response_model=CalculResultat)
def executer(requete: CalculRequete, db: DbSession = Depends(get_db),
             utilisateur: Utilisateur = Depends(utilisateur_courant)):
    try:
        if requete.operation == "plot":
            bornes = requete.bornes or [-10, 10]
            graphe = tracer_fonction(requete.expression, requete.variable, bornes[0], bornes[1])
            attribuer_badge(db, utilisateur.id, "traceur")
            attribuer_xp(db, utilisateur.id, xp=5)
            return CalculResultat(resultat="graphe", graphe_base64=graphe)

        res = calculer(requete.operation, requete.expression, requete.variable, requete.bornes)
        attribuer_badge(db, utilisateur.id, "calculateur")
        attribuer_xp(db, utilisateur.id, xp=5)
        return CalculResultat(**res)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Expression invalide : {exc}")
