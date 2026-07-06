from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Chat, Utilisateur
from schemas import (AGENTS_SPECIALISES, MODES_PEDAGOGIQUES, ChatCreate,
                     ChatOut, ChatUpdate, MessageOut)

router = APIRouter(prefix="/api/chats", tags=["chats"])


def _chat_de(db: DbSession, chat_id: int, utilisateur_id: int) -> Chat:
    chat = db.get(Chat, chat_id)
    if chat is None or chat.utilisateur_id != utilisateur_id:
        raise HTTPException(status_code=404, detail="Conversation introuvable")
    return chat


@router.get("", response_model=list[ChatOut])
def lister(archives: bool = False, db: DbSession = Depends(get_db),
           utilisateur: Utilisateur = Depends(utilisateur_courant)):
    return (db.query(Chat)
            .filter(Chat.utilisateur_id == utilisateur.id, Chat.est_archive == archives)
            .order_by(Chat.date_creation.desc()).all())


@router.post("", response_model=ChatOut, status_code=201)
def creer(donnees: ChatCreate, db: DbSession = Depends(get_db),
          utilisateur: Utilisateur = Depends(utilisateur_courant)):
    if donnees.mode_pedagogique not in MODES_PEDAGOGIQUES:
        raise HTTPException(status_code=422, detail="Mode pedagogique invalide")
    if donnees.agent_specialise not in AGENTS_SPECIALISES:
        raise HTTPException(status_code=422, detail="Agent specialise invalide")
    chat = Chat(utilisateur_id=utilisateur.id, **donnees.model_dump())
    db.add(chat)
    db.commit()
    db.refresh(chat)
    return chat


@router.get("/{chat_id}/messages", response_model=list[MessageOut])
def messages(chat_id: int, db: DbSession = Depends(get_db),
             utilisateur: Utilisateur = Depends(utilisateur_courant)):
    return _chat_de(db, chat_id, utilisateur.id).messages


@router.patch("/{chat_id}", response_model=ChatOut)
def modifier(chat_id: int, donnees: ChatUpdate, db: DbSession = Depends(get_db),
             utilisateur: Utilisateur = Depends(utilisateur_courant)):
    chat = _chat_de(db, chat_id, utilisateur.id)
    for champ, valeur in donnees.model_dump(exclude_none=True).items():
        setattr(chat, champ, valeur)
    db.commit()
    db.refresh(chat)
    return chat


@router.delete("/{chat_id}", status_code=204)
def supprimer(chat_id: int, db: DbSession = Depends(get_db),
              utilisateur: Utilisateur = Depends(utilisateur_courant)):
    db.delete(_chat_de(db, chat_id, utilisateur.id))
    db.commit()
