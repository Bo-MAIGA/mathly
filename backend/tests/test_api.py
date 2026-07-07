"""Tests d'integration HTTP : auth, chats, parametres, gamification, objectifs."""


# --- Authentification ---

def test_inscription_puis_connexion(client):
    reponse = client.post("/api/auth/inscription", json={
        "nom": "Awa", "email": "awa@test.fr",
        "mot_de_passe": "secret123", "niveau_scolaire": "licence1",
    })
    assert reponse.status_code == 201
    assert reponse.json()["utilisateur"]["email"] == "awa@test.fr"

    connexion = client.post("/api/auth/connexion", json={
        "email": "awa@test.fr", "mot_de_passe": "secret123",
    })
    assert connexion.status_code == 200
    assert connexion.json()["access_token"]


def test_email_duplique_refuse(client):
    corps = {"nom": "Ali", "email": "dup@test.fr", "mot_de_passe": "secret123"}
    assert client.post("/api/auth/inscription", json=corps).status_code == 201
    assert client.post("/api/auth/inscription", json=corps).status_code == 409


def test_mauvais_mot_de_passe_refuse(client):
    client.post("/api/auth/inscription", json={
        "nom": "B", "email": "b@test.fr", "mot_de_passe": "secret123"})
    reponse = client.post("/api/auth/connexion", json={
        "email": "b@test.fr", "mot_de_passe": "faux"})
    assert reponse.status_code == 401


def test_route_protegee_sans_token(client):
    assert client.get("/api/chats").status_code in (401, 403)


# --- Chats ---

def test_cycle_de_vie_chat(client, entetes_auth):
    creation = client.post("/api/chats", headers=entetes_auth, json={
        "mode_pedagogique": "socratique", "agent_specialise": "algebre"})
    assert creation.status_code == 201
    chat = creation.json()
    assert chat["mode_pedagogique"] == "socratique"

    liste = client.get("/api/chats", headers=entetes_auth).json()
    assert len(liste) == 1

    suppression = client.delete(f"/api/chats/{chat['id']}", headers=entetes_auth)
    assert suppression.status_code == 204
    assert client.get("/api/chats", headers=entetes_auth).json() == []


def test_mode_invalide_refuse(client, entetes_auth):
    reponse = client.post("/api/chats", headers=entetes_auth,
                          json={"mode_pedagogique": "hypnose"})
    assert reponse.status_code == 422


def test_isolation_entre_utilisateurs(client, entetes_auth):
    chat = client.post("/api/chats", headers=entetes_auth, json={}).json()

    autre = client.post("/api/auth/inscription", json={
        "nom": "Intrus", "email": "intrus@test.fr", "mot_de_passe": "secret123"})
    entetes_intrus = {"Authorization": f"Bearer {autre.json()['access_token']}"}

    # L'intrus ne voit ni ne supprime le chat d'autrui
    assert client.get("/api/chats", headers=entetes_intrus).json() == []
    assert client.delete(f"/api/chats/{chat['id']}",
                         headers=entetes_intrus).status_code == 404


# --- Parametres ---

def test_parametres_defaut_et_mise_a_jour(client, entetes_auth):
    defauts = client.get("/api/parametres", headers=entetes_auth).json()
    assert defauts["theme"] == "clair"

    maj = client.patch("/api/parametres", headers=entetes_auth,
                       json={"theme": "sombre", "mode_defaut": "indice"})
    assert maj.json()["theme"] == "sombre"
    assert maj.json()["mode_defaut"] == "indice"


# --- Gamification ---

def test_etat_gamification_initial(client, entetes_auth):
    etat = client.get("/api/gamification/moi", headers=entetes_auth).json()
    assert etat["xp_total"] == 0
    assert etat["niveau"] == 1
    assert etat["nom_niveau"] == "Novice"
    assert etat["progression_pct"] == 0


def test_classement_marque_soi(client, entetes_auth):
    classement = client.get("/api/gamification/classement", headers=entetes_auth).json()
    assert len(classement) == 1
    assert classement[0]["est_moi"] is True


# --- Objectifs ---

def test_objectif_complete_automatiquement(client, entetes_auth):
    objectif = client.post("/api/objectifs", headers=entetes_auth, json={
        "titre": "Reviser les limites", "cible": 3}).json()
    assert objectif["est_complete"] is False

    maj = client.patch(f"/api/objectifs/{objectif['id']}", headers=entetes_auth,
                       json={"progres": 3}).json()
    assert maj["est_complete"] is True


# --- Analytics ---

def test_heartbeat_compte_les_minutes(client, entetes_auth):
    premiere = client.post("/api/analytics/heartbeat", headers=entetes_auth).json()
    seconde = client.post("/api/analytics/heartbeat", headers=entetes_auth).json()
    assert premiere["minutes_aujourdhui"] == 1
    assert seconde["minutes_aujourdhui"] == 2


def test_pomodoro_rapporte_xp(client, entetes_auth):
    reponse = client.post("/api/analytics/pomodoro", headers=entetes_auth,
                          json={"minutes": 25}).json()
    assert reponse["xp_bonus"] == 20
    assert reponse["gamification"]["xp_total"] >= 20
