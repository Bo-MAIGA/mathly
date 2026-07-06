"""Dashboard analytique : activite, sessions, sujets, progression XP."""
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session as DbSession

from database import get_db
from dependencies import utilisateur_courant
from models import Chat, Message, SessionEtude, Utilisateur
from services.gamification_service import obtenir_ou_creer

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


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
