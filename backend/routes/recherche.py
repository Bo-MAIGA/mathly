"""Recherche academique (Google Scholar via SerpAPI — optionnel)."""
import json

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Recherche, Utilisateur
from schemas import RechercheRequete
from services.gamification_service import attribuer_badge

router = APIRouter(prefix="/api/recherche", tags=["recherche"])

import os

SERPAPI_KEY = os.environ.get("SERPAPI_KEY", "")


@router.post("")
async def rechercher(requete: RechercheRequete, db: DbSession = Depends(get_db),
                     utilisateur: Utilisateur = Depends(utilisateur_courant)):
    if not SERPAPI_KEY:
        raise HTTPException(status_code=503, detail="Recherche academique non configuree (SERPAPI_KEY)")

    async with httpx.AsyncClient(timeout=15) as client:
        reponse = await client.get("https://serpapi.com/search", params={
            "engine": "google_scholar", "q": requete.requete, "api_key": SERPAPI_KEY, "num": 5,
        })
    reponse.raise_for_status()
    resultats = [
        {"titre": r.get("title"), "lien": r.get("link"), "resume": r.get("snippet")}
        for r in reponse.json().get("organic_results", [])
    ]

    db.add(Recherche(utilisateur_id=utilisateur.id, requete=requete.requete,
                     resultats=json.dumps(resultats)))
    db.commit()
    attribuer_badge(db, utilisateur.id, "chercheur")

    return {"resultats": resultats}
