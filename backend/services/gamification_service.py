"""Gamification : XP, 10 niveaux, 16 badges, streak quotidien."""
import json
from datetime import date, timedelta

from sqlalchemy.orm import Session as DbSession

from models import Gamification, Message

# Seuils d'XP des 10 niveaux — courbe quasi exponentielle : chaque niveau
# demande nettement plus d'efforts que le precedent.
SEUILS_NIVEAUX = [0, 100, 300, 700, 1400, 2500, 4300, 7000, 11000, 17000]

NOMS_NIVEAUX = [
    "Novice", "Apprenti", "Initié", "Confirmé", "Avancé",
    "Expert", "Maître", "Grand Maître", "Virtuose", "Légende",
]

XP_PAR_MESSAGE = 10
XP_PAR_CALCUL = 5
XP_STREAK_BONUS = 20

BADGES = {
    "premier_pas": "Premier message envoye",
    "curieux": "10 messages envoyes",
    "assidu": "100 messages envoyes",
    "marathonien": "500 messages envoyes",
    "streak_3": "3 jours de suite",
    "streak_7": "7 jours de suite",
    "streak_30": "30 jours de suite",
    "niveau_5": "Niveau 5 atteint",
    "niveau_10": "Niveau maximum atteint",
    "calculateur": "Premier calcul SymPy",
    "traceur": "Premier graphe trace",
    "archiviste": "Premier document indexe",
    "chercheur": "Premiere recherche academique",
    "polyvalent": "Les 6 agents utilises",
    "pedagogue": "Les 6 modes utilises",
    "noctambule": "Session apres minuit",
}


def _niveau_pour_xp(xp: int) -> int:
    niveau = 1
    for i, seuil in enumerate(SEUILS_NIVEAUX, start=1):
        if xp >= seuil:
            niveau = i
    return niveau


def obtenir_ou_creer(db: DbSession, utilisateur_id: int) -> Gamification:
    gam = db.query(Gamification).filter(Gamification.utilisateur_id == utilisateur_id).first()
    if gam is None:
        gam = Gamification(utilisateur_id=utilisateur_id)
        db.add(gam)
        db.commit()
        db.refresh(gam)
    return gam


def _maj_streak(gam: Gamification) -> None:
    aujourd_hui = date.today()
    if gam.derniere_activite == aujourd_hui:
        return
    if gam.derniere_activite == aujourd_hui - timedelta(days=1):
        gam.streak_jours += 1
        gam.xp_total += XP_STREAK_BONUS
    else:
        gam.streak_jours = 1
    gam.derniere_activite = aujourd_hui


def _verifier_badges(db: DbSession, gam: Gamification) -> list[str]:
    badges = set(json.loads(gam.badges or "[]"))
    nouveaux = []

    nb_messages = (
        db.query(Message)
        .join(Message.chat)
        .filter(Message.role == "user")
        .filter_by(utilisateur_id=gam.utilisateur_id)
        .count()
    )

    conditions = {
        "premier_pas": nb_messages >= 1,
        "curieux": nb_messages >= 10,
        "assidu": nb_messages >= 100,
        "marathonien": nb_messages >= 500,
        "streak_3": gam.streak_jours >= 3,
        "streak_7": gam.streak_jours >= 7,
        "streak_30": gam.streak_jours >= 30,
        "niveau_5": gam.niveau >= 5,
        "niveau_10": gam.niveau >= 10,
    }
    for badge, obtenu in conditions.items():
        if obtenu and badge not in badges:
            badges.add(badge)
            nouveaux.append(badge)

    gam.badges = json.dumps(sorted(badges))
    return nouveaux


def attribuer_xp(db: DbSession, utilisateur_id: int, xp: int = XP_PAR_MESSAGE) -> dict:
    """Ajoute de l'XP, met a jour streak/niveau/badges. Retourne l'etat + nouveaux badges."""
    gam = obtenir_ou_creer(db, utilisateur_id)
    _maj_streak(gam)
    gam.xp_total += xp
    gam.niveau = _niveau_pour_xp(gam.xp_total)
    nouveaux_badges = _verifier_badges(db, gam)
    db.commit()
    return {
        "xp_total": gam.xp_total,
        "niveau": gam.niveau,
        "streak_jours": gam.streak_jours,
        "nouveaux_badges": nouveaux_badges,
    }


def etat_complet(db: DbSession, utilisateur_id: int) -> dict:
    """Etat de gamification enrichi : progression vers le niveau suivant, badges."""
    gam = obtenir_ou_creer(db, utilisateur_id)
    niveau = gam.niveau
    seuil_actuel = SEUILS_NIVEAUX[niveau - 1]
    seuil_suivant = SEUILS_NIVEAUX[niveau] if niveau < len(SEUILS_NIVEAUX) else None
    if seuil_suivant is not None:
        progression_pct = round(
            100 * (gam.xp_total - seuil_actuel) / (seuil_suivant - seuil_actuel)
        )
    else:
        progression_pct = 100
    return {
        "xp_total": gam.xp_total,
        "niveau": niveau,
        "nom_niveau": NOMS_NIVEAUX[niveau - 1],
        "streak_jours": gam.streak_jours,
        "badges": json.loads(gam.badges or "[]"),
        "seuil_actuel": seuil_actuel,
        "seuil_suivant": seuil_suivant,
        "progression_pct": max(0, min(100, progression_pct)),
    }


def attribuer_badge(db: DbSession, utilisateur_id: int, badge: str) -> bool:
    """Attribue manuellement un badge evenementiel (calculateur, traceur, ...)."""
    if badge not in BADGES:
        return False
    gam = obtenir_ou_creer(db, utilisateur_id)
    badges = set(json.loads(gam.badges or "[]"))
    if badge in badges:
        return False
    badges.add(badge)
    gam.badges = json.dumps(sorted(badges))
    db.commit()
    return True
