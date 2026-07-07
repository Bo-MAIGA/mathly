"""Gamification : courbe de niveaux, XP, serie quotidienne, badges."""
from datetime import date, timedelta

from models import Utilisateur
from security import hasher_mot_de_passe
from services.gamification_service import (SEUILS_NIVEAUX, _niveau_pour_xp,
                                           attribuer_xp, etat_complet,
                                           obtenir_ou_creer)


def _creer_utilisateur(db) -> int:
    utilisateur = Utilisateur(nom="U", email="u@t.fr",
                              mot_de_passe=hasher_mot_de_passe("x"))
    db.add(utilisateur)
    db.commit()
    return utilisateur.id


def test_courbe_de_niveaux_croissante_et_exigeante():
    assert SEUILS_NIVEAUX[0] == 0
    # Strictement croissante
    assert all(a < b for a, b in zip(SEUILS_NIVEAUX, SEUILS_NIVEAUX[1:]))
    # Chaque palier demande plus d'effort que le precedent (ecarts croissants)
    ecarts = [b - a for a, b in zip(SEUILS_NIVEAUX, SEUILS_NIVEAUX[1:])]
    assert all(e2 >= e1 for e1, e2 in zip(ecarts, ecarts[1:]))


def test_niveau_pour_xp():
    assert _niveau_pour_xp(0) == 1
    assert _niveau_pour_xp(SEUILS_NIVEAUX[1]) == 2
    assert _niveau_pour_xp(SEUILS_NIVEAUX[-1] + 1) == len(SEUILS_NIVEAUX)


def test_attribuer_xp_accumule(db):
    uid = _creer_utilisateur(db)
    attribuer_xp(db, uid, xp=30)
    etat = attribuer_xp(db, uid, xp=80)
    assert etat["xp_total"] == 110
    assert etat["niveau"] == 2  # seuil 100 franchi


def test_serie_demarre_a_1(db):
    uid = _creer_utilisateur(db)
    etat = attribuer_xp(db, uid, xp=10)
    assert etat["streak_jours"] == 1


def test_serie_incremente_apres_activite_hier(db):
    uid = _creer_utilisateur(db)
    gam = obtenir_ou_creer(db, uid)
    gam.streak_jours = 3
    gam.derniere_activite = date.today() - timedelta(days=1)
    db.commit()
    etat = attribuer_xp(db, uid, xp=10)
    assert etat["streak_jours"] == 4


def test_serie_reinitialisee_apres_un_jour_manque(db):
    uid = _creer_utilisateur(db)
    gam = obtenir_ou_creer(db, uid)
    gam.streak_jours = 9
    gam.derniere_activite = date.today() - timedelta(days=2)
    db.commit()
    etat = attribuer_xp(db, uid, xp=10)
    assert etat["streak_jours"] == 1


def test_etat_complet_progression(db):
    uid = _creer_utilisateur(db)
    attribuer_xp(db, uid, xp=150)  # niveau 2 (100), suivant 300
    etat = etat_complet(db, uid)
    assert etat["niveau"] == 2
    assert etat["seuil_actuel"] == 100
    assert etat["seuil_suivant"] == 300
    assert etat["progression_pct"] == 25  # (150-100)/(300-100)
