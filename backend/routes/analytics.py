"""Dashboard analytique : activite, sessions, sujets, progression XP."""
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session as DbSession

from pydantic import BaseModel, Field

from database import get_db
from dependencies import utilisateur_courant
from models import Chat, Message, SessionEtude, Utilisateur
from services.gamification_service import attribuer_xp, obtenir_ou_creer

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

XP_POMODORO = 20


class PomodoroRequete(BaseModel):
    minutes: int = Field(ge=5, le=120)


@router.post("/pomodoro")
def pomodoro_termine(donnees: PomodoroRequete, db: DbSession = Depends(get_db),
                     utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """Session Pomodoro de travail terminee : bonus d'XP.
    (Les minutes sont deja comptees par le heartbeat — pas de double comptage.)"""
    gamification = attribuer_xp(db, utilisateur.id, xp=XP_POMODORO)
    return {"xp_bonus": XP_POMODORO, "gamification": gamification}


@router.post("/heartbeat")
def heartbeat(db: DbSession = Depends(get_db),
              utilisateur: Utilisateur = Depends(utilisateur_courant)):
    """Appele chaque minute par le frontend quand l'onglet est actif :
    incremente le temps d'etude reel du jour (table sessions_etude)."""
    aujourd_hui = datetime.utcnow().date()
    session = (db.query(SessionEtude)
               .filter(SessionEtude.utilisateur_id == utilisateur.id,
                       func.date(SessionEtude.date_session) == aujourd_hui)
               .first())
    if session is None:
        session = SessionEtude(utilisateur_id=utilisateur.id, sujet="etude",
                               duree_minutes=0)
        db.add(session)
    session.duree_minutes += 1
    db.commit()

    # Regle de serie : 5 minutes d'etude dans la journee suffisent a maintenir
    # la serie (et rapportent un petit bonus), meme sans envoyer de message.
    if session.duree_minutes == 5:
        attribuer_xp(db, utilisateur.id, xp=5)

    return {"minutes_aujourdhui": session.duree_minutes}


@router.get("/moi")
def mon_dashboard(db: DbSession = Depends(get_db),
                  utilisateur: Utilisateur = Depends(utilisateur_courant)):
    il_y_a_30j = datetime.utcnow() - timedelta(days=30)

    activite = (
        db.query(func.date(Message.date_creation).label("jour"), func.count(Message.id))
        .join(Chat, Message.chat_id == Chat.id)
        .filter(Chat.utilisateur_id == utilisateur.id,
                Message.role == "user",
                Message.date_creation >= il_y_a_30j)
        .group_by("jour").order_by("jour").all()
    )

    par_agent = (
        db.query(Chat.agent_specialise, func.count(Message.id))
        .join(Message, Message.chat_id == Chat.id)
        .filter(Chat.utilisateur_id == utilisateur.id, Message.role == "user")
        .group_by(Chat.agent_specialise).all()
    )

    par_mode = (
        db.query(Chat.mode_pedagogique, func.count(Message.id))
        .join(Message, Message.chat_id == Chat.id)
        .filter(Chat.utilisateur_id == utilisateur.id, Message.role == "user")
        .group_by(Chat.mode_pedagogique).all()
    )

    total_sessions_etude = (
        db.query(func.coalesce(func.sum(SessionEtude.duree_minutes), 0))
        .filter(SessionEtude.utilisateur_id == utilisateur.id).scalar()
    )

    gamification = obtenir_ou_creer(db, utilisateur.id)

    return {
        "activite_30j": [{"jour": str(j), "messages": n} for j, n in activite],
        "par_agent": dict(par_agent),
        "par_mode": dict(par_mode),
        "minutes_etude_total": total_sessions_etude,
        "xp_total": gamification.xp_total,
        "niveau": gamification.niveau,
        "streak_jours": gamification.streak_jours,
    }
