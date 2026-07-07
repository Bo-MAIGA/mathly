"""Mathly — AI Math Chatbot. Point d'entree FastAPI."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import Base, engine
from routes import (admin, analytics, auth, calcul, chats, documents,
                    gamification, messages, objectifs, parametres, recherche,
                    studio)

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Mathly API",
    description="AI Math Chatbot — FastAPI + LangChain (Gemini/Claude) + SymPy + ChromaDB",
    version="3.0.0",
)

# Origines du frontend. "*" + allow_credentials est invalide selon la spec CORS
# et provoque des "Failed to fetch" : on liste explicitement.
ORIGINES_AUTORISEES = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8080",
    "http://127.0.0.1:8080",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINES_AUTORISEES,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (auth, chats, messages, calcul, documents, gamification,
               objectifs, parametres, analytics, admin, recherche, studio):
    app.include_router(module.router)


@app.get("/api/sante")
def sante():
    return {"statut": "ok", "version": "3.0.0"}
