"""Envoi de message avec streaming SSE — flux central du diagramme de sequence.

Trois niveaux de contexte documentaire, du plus fiable au plus opportuniste :
1. document_id joint au message  → contenu du document injecte, garanti ;
2. la question fait reference a un document ("resume ce fichier"...) → contenu
   du document le plus recent de l'etudiant ;
3. sinon → recherche semantique RAG (ChromaDB), avec timeout court.
"""
import asyncio
import json
import os
import time

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession
from sse_starlette.sse import EventSourceResponse
from starlette.concurrency import run_in_threadpool

from database import SessionLocal, get_db
from dependencies import utilisateur_courant
from models import Chat, Document, Message, Utilisateur
from schemas import MessageCreate
from services import rag_service
from services.gamification_service import attribuer_xp
from services.llm_service import generer_reponse_stream

router = APIRouter(prefix="/api/chats/{chat_id}/messages", tags=["messages"])

LIMITE_TEXTE_DOCUMENT = 12000
MOTS_CLES_DOCUMENT = ("document", "fichier", "pdf", "docx", "ce cours", "resume",
                      "résume", "résumé", "chapitre", "importé", "importe", "joint")


def _texte_document(document: Document) -> str | None:
    """Extrait le texte d'un document (PDF/DOCX/image) pour injection directe."""
    extension = os.path.splitext(document.chemin)[1].lower()
    extracteur = rag_service._EXTRACTEURS.get(extension)
    if extracteur is None:
        return None
    try:
        texte = extracteur(document.chemin)
    except Exception:
        return None
    texte = texte.strip()
    if not texte:
        return None
    return f"Document joint par l'etudiant : « {document.titre} »\n\n{texte[:LIMITE_TEXTE_DOCUMENT]}"


def _contexte_documentaire(db: DbSession, donnees: MessageCreate,
                           utilisateur_id: int) -> str | None:
    """Niveaux 1 et 2 : document joint explicitement, ou reference implicite."""
    if donnees.document_id is not None:
        document = db.get(Document, donnees.document_id)
        if document is None or document.utilisateur_id != utilisateur_id:
            raise HTTPException(status_code=404, detail="Document joint introuvable")
        return _texte_document(document)

    question_minuscule = donnees.contenu.lower()
    if any(mot in question_minuscule for mot in MOTS_CLES_DOCUMENT):
        recent = (db.query(Document)
                  .filter(Document.utilisateur_id == utilisateur_id)
                  .order_by(Document.date_creation.desc()).first())
        if recent is not None:
            return _texte_document(recent)
    return None


@router.post("/stream")
async def envoyer_message_sse(chat_id: int, donnees: MessageCreate,
                              db: DbSession = Depends(get_db),
                              utilisateur: Utilisateur = Depends(utilisateur_courant)):
    chat = db.get(Chat, chat_id)
    if chat is None or chat.utilisateur_id != utilisateur.id:
        raise HTTPException(status_code=404, detail="Conversation introuvable")

    # Historique (10 derniers messages) pour la memoire de conversation
    historique = [
        {"role": m.role, "contenu": m.contenu}
        for m in db.query(Message).filter(Message.chat_id == chat_id)
        .order_by(Message.date_creation.desc()).limit(10).all()
    ][::-1]

    db.add(Message(chat_id=chat_id, role="user", contenu=donnees.contenu))
    # Titre automatique de la conversation a partir du premier message
    if chat.titre == "Nouvelle conversation":
        chat.titre = donnees.contenu[:60] + ("…" if len(donnees.contenu) > 60 else "")
    db.commit()

    # Contexte documentaire deterministe (document joint / reference implicite),
    # resolu avant de demarrer le flux — c'est lui qui garantit la discussion
    # autour d'un fichier importe.
    contexte_document = await run_in_threadpool(
        _contexte_documentaire, db, donnees, utilisateur.id
    )

    mode, agent = chat.mode_pedagogique, chat.agent_specialise
    niveau = utilisateur.niveau_scolaire
    utilisateur_id = utilisateur.id
    question = donnees.contenu
    titre_chat = chat.titre

    async def flux():
        debut = time.monotonic()
        contexte_rag = contexte_document
        if contexte_rag is None:
            try:
                # Recherche semantique en repli, hors thread + timeout pour ne
                # jamais retarder excessivement le premier chunk de reponse.
                contexte_rag = await asyncio.wait_for(
                    run_in_threadpool(rag_service.rechercher_contexte, question, utilisateur_id),
                    timeout=6.0,
                )
            except Exception:
                pass

        morceaux, modele = [], None
        try:
            async for m, texte in generer_reponse_stream(
                question, historique, mode, agent, niveau, contexte_rag
            ):
                modele = m
                morceaux.append(texte)
                yield {"event": "chunk", "data": json.dumps({"texte": texte})}
        except Exception as exc:
            yield {"event": "erreur", "data": json.dumps({"detail": str(exc)})}
            return

        reponse = "".join(morceaux)
        latence_ms = int((time.monotonic() - debut) * 1000)

        # Persistance + XP dans une session dediee (la requete SSE survit a get_db)
        db2 = SessionLocal()
        try:
            db2.add(Message(chat_id=chat_id, role="assistant", contenu=reponse,
                            modele_utilise=modele, latence_ms=latence_ms))
            db2.commit()
            etat_gamification = attribuer_xp(db2, utilisateur_id)
        finally:
            db2.close()

        yield {"event": "fin", "data": json.dumps({
            "modele": modele,
            "latence_ms": latence_ms,
            "titre_chat": titre_chat,
            "gamification": etat_gamification,
        })}

    return EventSourceResponse(flux())
