"""Envoi de message avec streaming SSE — flux central du diagramme de sequence."""
import asyncio
import json
import time

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession
from sse_starlette.sse import EventSourceResponse
from starlette.concurrency import run_in_threadpool

from database import SessionLocal, get_db
from dependencies import utilisateur_courant
from models import Chat, Message, Utilisateur
from schemas import MessageCreate
from services import rag_service
from services.gamification_service import attribuer_xp
from services.llm_service import generer_reponse_stream

router = APIRouter(prefix="/api/chats/{chat_id}/messages", tags=["messages"])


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

    message_user = Message(chat_id=chat_id, role="user", contenu=donnees.contenu)
    db.add(message_user)
    db.commit()

    mode, agent = chat.mode_pedagogique, chat.agent_specialise
    niveau = utilisateur.niveau_scolaire
    utilisateur_id = utilisateur.id
    question = donnees.contenu

    async def flux():
        debut = time.monotonic()
        contexte_rag = None
        try:
            # Hors thread + timeout : un appel Chroma/Google lent ne doit jamais
            # retarder le premier chunk de reponse au-dela de 3 secondes.
            contexte_rag = await asyncio.wait_for(
                run_in_threadpool(rag_service.rechercher_contexte, question, utilisateur_id),
                timeout=3.0,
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
            "gamification": etat_gamification,
        })}

    return EventSourceResponse(flux())
