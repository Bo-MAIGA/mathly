"""Carnet d'erreurs + repetition espacee SM-2 : algorithme et API."""
from datetime import date

from services.revision_service import (FACILITE_DEFAUT, FACILITE_MIN, planifier)


# --- Algorithme SM-2 ---

def test_echelle_des_intervalles_en_cas_de_succes():
    facilite, intervalle, repetitions = FACILITE_DEFAUT, 0, 0
    intervalles = []
    for _ in range(5):
        facilite, intervalle, repetitions, _ = planifier(facilite, intervalle, repetitions, True)
        intervalles.append(intervalle)
    assert intervalles[0] == 1
    assert intervalles[1] == 3
    # Ensuite : croissance geometrique (x facilite)
    assert all(b > a for a, b in zip(intervalles[1:], intervalles[2:]))


def test_echec_reinitialise_et_durcit_la_carte():
    facilite, intervalle, repetitions, maitrisee = planifier(2.5, 15, 3, False)
    assert repetitions == 0
    assert intervalle == 1          # on revoit des demain
    assert facilite < 2.5           # la carte devient plus exigeante
    assert maitrisee is False


def test_facilite_ne_descend_jamais_sous_le_plancher():
    facilite = FACILITE_DEFAUT
    for _ in range(20):
        facilite, _, _, _ = planifier(facilite, 1, 0, False)
    assert facilite >= FACILITE_MIN


def test_maitrise_exige_rappels_ET_long_intervalle():
    # 4 succes d'affilee : repetitions atteint 4 avec intervalle >= 21 j
    facilite, intervalle, repetitions = FACILITE_DEFAUT, 0, 0
    maitrisee = False
    for _ in range(4):
        facilite, intervalle, repetitions, maitrisee = planifier(
            facilite, intervalle, repetitions, True)
    assert repetitions == 4
    assert maitrisee is (intervalle >= 21)


# --- API ---

def _enregistrer_deux_erreurs(client, entetes_auth):
    reponse = client.post("/api/revision/erreurs", headers=entetes_auth, json={
        "erreurs": [
            {"question": "Derivee de $x^2$ ?", "bonne_reponse": "$2x$",
             "ma_reponse": "$x$", "explication": "On multiplie par l'exposant.",
             "theme": "analyse"},
            {"question": "$2^3$ ?", "bonne_reponse": "8", "ma_reponse": "6",
             "theme": "arithmetique"},
        ]
    })
    assert reponse.status_code == 201, reponse.text
    assert reponse.json()["enregistrees"] == 2


def test_erreurs_enregistrees_apparaissent_dans_la_pile(client, entetes_auth):
    _enregistrer_deux_erreurs(client, entetes_auth)
    pile = client.get("/api/revision/dues", headers=entetes_auth).json()["erreurs"]
    assert len(pile) == 2
    assert pile[0]["theme"] in ("analyse", "arithmetique")


def test_rappel_reussi_reporte_la_carte_et_donne_de_l_xp(client, entetes_auth):
    _enregistrer_deux_erreurs(client, entetes_auth)
    pile = client.get("/api/revision/dues", headers=entetes_auth).json()["erreurs"]

    resultat = client.post(f"/api/revision/{pile[0]['id']}/resultat",
                           headers=entetes_auth, json={"succes": True}).json()
    assert resultat["intervalle_jours"] == 1
    assert resultat["prochaine_revision"] > date.today().isoformat()
    assert resultat["xp_gagne"] > 0

    # La carte reussie a quitte la pile du jour
    reste = client.get("/api/revision/dues", headers=entetes_auth).json()["erreurs"]
    assert len(reste) == 1


def test_rappel_rate_garde_la_carte_pour_demain_sans_xp(client, entetes_auth):
    _enregistrer_deux_erreurs(client, entetes_auth)
    pile = client.get("/api/revision/dues", headers=entetes_auth).json()["erreurs"]
    resultat = client.post(f"/api/revision/{pile[0]['id']}/resultat",
                           headers=entetes_auth, json={"succes": False}).json()
    assert resultat["xp_gagne"] == 0
    assert resultat["intervalle_jours"] == 1
    assert resultat["maitrisee"] is False


def test_stats(client, entetes_auth):
    _enregistrer_deux_erreurs(client, entetes_auth)
    stats = client.get("/api/revision/stats", headers=entetes_auth).json()
    assert stats["dues_aujourdhui"] == 2
    assert stats["maitrisees"] == 0
    assert stats["en_cours_par_theme"] == {"analyse": 1, "arithmetique": 1}


def test_isolation_des_erreurs_entre_utilisateurs(client, entetes_auth):
    _enregistrer_deux_erreurs(client, entetes_auth)
    autre = client.post("/api/auth/inscription", json={
        "nom": "Autre", "email": "autre@test.fr", "mot_de_passe": "secret123"})
    entetes_autre = {"Authorization": f"Bearer {autre.json()['access_token']}"}
    assert client.get("/api/revision/dues", headers=entetes_autre).json()["erreurs"] == []
