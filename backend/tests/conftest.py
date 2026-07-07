"""Configuration des tests : base SQLite jetable + application FastAPI de test.

L'application de test n'inclut que les routes sans dependance lourde
(pas de ChromaDB, LangChain ni Matplotlib) : auth, chats, parametres,
gamification, objectifs, analytics. Les services IA sont testes
unitairement, pas via HTTP.
"""
import os
import sys
import tempfile

import pytest

# La base doit etre configuree AVANT d'importer les modules du backend
# (get_settings est mis en cache au premier import).
_DOSSIER_TMP = tempfile.mkdtemp(prefix="mathly_tests_")
os.environ["DATABASE_URL"] = f"sqlite:///{_DOSSIER_TMP}/test.db"
os.environ["SECRET_KEY"] = "cle-de-test-uniquement"

RACINE_BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RACINE_BACKEND)
sys.path.insert(0, os.path.dirname(RACINE_BACKEND))  # racine du depot (pour evals/)

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from database import Base, SessionLocal, engine  # noqa: E402
from routes import (analytics, auth, chats, gamification, objectifs,  # noqa: E402
                    parametres, revision)


@pytest.fixture(scope="session")
def application() -> FastAPI:
    app = FastAPI()
    for module in (auth, chats, parametres, gamification, objectifs, analytics, revision):
        app.include_router(module.router)
    return app


@pytest.fixture()
def client(application) -> TestClient:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    return TestClient(application)


@pytest.fixture()
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


@pytest.fixture()
def entetes_auth(client) -> dict:
    """Cree un utilisateur et retourne les en-tetes Authorization prets."""
    reponse = client.post("/api/auth/inscription", json={
        "nom": "Testeur", "email": "test@mathly.app",
        "mot_de_passe": "motdepasse", "niveau_scolaire": "terminale",
    })
    assert reponse.status_code == 201, reponse.text
    token = reponse.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
