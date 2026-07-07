"""Schemas Pydantic pour la validation des requetes/reponses."""
from datetime import date, datetime

from pydantic import BaseModel, EmailStr, Field

MODES_PEDAGOGIQUES = ["standard", "socratique", "indice", "enfant", "professeur", "verification"]
AGENTS_SPECIALISES = ["general", "algebre", "analyse", "geometrie", "probabilites", "informatique"]
NIVEAUX = ["bepc", "seconde", "premiere", "terminale", "licence1", "licence2",
           "licence3", "master", "doctorat", "recherche"]


# --- Auth ---
class UtilisateurCreate(BaseModel):
    nom: str = Field(min_length=2, max_length=100)
    email: EmailStr
    mot_de_passe: str = Field(min_length=6)
    niveau_scolaire: str = "terminale"


class UtilisateurLogin(BaseModel):
    email: EmailStr
    mot_de_passe: str


class UtilisateurOut(BaseModel):
    id: int
    nom: str
    email: str
    niveau_scolaire: str
    avatar_url: str | None = None
    date_creation: datetime
    est_admin: bool = False
    est_actif: bool = True

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    utilisateur: UtilisateurOut


# --- Chat / Messages ---
class ChatCreate(BaseModel):
    titre: str = "Nouvelle conversation"
    mode_pedagogique: str = "standard"
    agent_specialise: str = "general"


class ChatUpdate(BaseModel):
    titre: str | None = None
    mode_pedagogique: str | None = None
    agent_specialise: str | None = None
    est_archive: bool | None = None


class ChatOut(BaseModel):
    id: int
    titre: str
    mode_pedagogique: str
    agent_specialise: str
    est_archive: bool
    date_creation: datetime

    class Config:
        from_attributes = True


class MessageCreate(BaseModel):
    contenu: str = Field(min_length=1)
    # Document explicitement joint a ce message : son contenu est injecte
    # dans le contexte de l'IA de maniere garantie (pas de recherche aleatoire).
    document_id: int | None = None


class MessageOut(BaseModel):
    id: int
    role: str
    contenu: str
    graphe_base64: str | None = None
    modele_utilise: str | None = None
    date_creation: datetime

    class Config:
        from_attributes = True


# --- Parametres ---
class ParametreUpdate(BaseModel):
    theme: str | None = None
    langue: str | None = None
    notifications: bool | None = None
    mode_defaut: str | None = None
    agent_defaut: str | None = None


class ParametreOut(BaseModel):
    theme: str
    langue: str
    notifications: bool
    mode_defaut: str
    agent_defaut: str

    class Config:
        from_attributes = True


# --- Gamification ---
class GamificationOut(BaseModel):
    xp_total: int
    niveau: int
    streak_jours: int
    badges: str

    class Config:
        from_attributes = True


class ClassementEntree(BaseModel):
    nom: str
    xp_total: int
    niveau: int


# --- Objectifs ---
class ObjectifCreate(BaseModel):
    titre: str
    description: str | None = None
    cible: int = 1
    date_echeance: date | None = None


class ObjectifUpdate(BaseModel):
    titre: str | None = None
    description: str | None = None
    cible: int | None = None
    progres: int | None = None
    est_complete: bool | None = None
    date_echeance: date | None = None


class ObjectifOut(BaseModel):
    id: int
    titre: str
    description: str | None
    cible: int
    progres: int
    est_complete: bool
    date_echeance: date | None
    date_creation: datetime

    class Config:
        from_attributes = True


# --- Calcul SymPy ---
class CalculRequete(BaseModel):
    operation: str  # solve | integrate | diff | limit | simplify | expand | factor | series | matrix | plot
    expression: str
    variable: str = "x"
    bornes: list[float] | None = None


class CalculResultat(BaseModel):
    resultat: str
    latex: str | None = None
    graphe_base64: str | None = None


# --- Documents / RAG ---
class DocumentOut(BaseModel):
    id: int
    titre: str
    nom_fichier: str
    nb_chunks: int
    est_indexe: bool
    date_creation: datetime

    class Config:
        from_attributes = True


# --- Recherche ---
class RechercheRequete(BaseModel):
    requete: str = Field(min_length=2, max_length=500)
