"""Modeles SQLAlchemy — 15 tables conformes a l'ERD du cahier des charges v3.0."""
from datetime import datetime, date

from sqlalchemy import (
    Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class Utilisateur(Base):
    __tablename__ = "utilisateurs"

    id: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    mot_de_passe: Mapped[str] = mapped_column(String(255))
    niveau_scolaire: Mapped[str] = mapped_column(String(50), default="terminale")
    avatar_url: Mapped[str | None] = mapped_column(String(500))
    est_actif: Mapped[bool] = mapped_column(Boolean, default=True)
    derniere_connexion: Mapped[datetime | None] = mapped_column(DateTime)
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    sessions = relationship("Session", back_populates="utilisateur", cascade="all, delete-orphan")
    chats = relationship("Chat", back_populates="utilisateur", cascade="all, delete-orphan")
    parametre = relationship("Parametre", back_populates="utilisateur", uselist=False, cascade="all, delete-orphan")
    gamification = relationship("Gamification", back_populates="utilisateur", uselist=False, cascade="all, delete-orphan")
    objectifs = relationship("Objectif", back_populates="utilisateur", cascade="all, delete-orphan")
    sessions_etude = relationship("SessionEtude", back_populates="utilisateur", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="utilisateur", cascade="all, delete-orphan")
    recherches = relationship("Recherche", back_populates="utilisateur", cascade="all, delete-orphan")


class Session(Base):
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    token: Mapped[str] = mapped_column(String(500), index=True)
    est_actif: Mapped[bool] = mapped_column(Boolean, default=True)
    date_expiration: Mapped[datetime] = mapped_column(DateTime)
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    utilisateur = relationship("Utilisateur", back_populates="sessions")


class Chat(Base):
    __tablename__ = "chats"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    titre: Mapped[str] = mapped_column(String(255), default="Nouvelle conversation")
    mode_pedagogique: Mapped[str] = mapped_column(String(50), default="standard")
    agent_specialise: Mapped[str] = mapped_column(String(50), default="general")
    est_archive: Mapped[bool] = mapped_column(Boolean, default=False)
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    utilisateur = relationship("Utilisateur", back_populates="chats")
    messages = relationship("Message", back_populates="chat", cascade="all, delete-orphan")


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    chat_id: Mapped[int] = mapped_column(ForeignKey("chats.id"))
    role: Mapped[str] = mapped_column(String(20))  # user | assistant
    contenu: Mapped[str] = mapped_column(Text)
    graphe_base64: Mapped[str | None] = mapped_column(Text)
    latence_ms: Mapped[int | None] = mapped_column(Integer)
    modele_utilise: Mapped[str | None] = mapped_column(String(100))
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    chat = relationship("Chat", back_populates="messages")
    fichiers = relationship("Fichier", back_populates="message", cascade="all, delete-orphan")


class Fichier(Base):
    __tablename__ = "fichiers"

    id: Mapped[int] = mapped_column(primary_key=True)
    message_id: Mapped[int | None] = mapped_column(ForeignKey("messages.id"))
    nom_original: Mapped[str] = mapped_column(String(255))
    chemin: Mapped[str] = mapped_column(String(500))
    type_mime: Mapped[str] = mapped_column(String(100))
    taille_octets: Mapped[int] = mapped_column(Integer)
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    message = relationship("Message", back_populates="fichiers")


class Parametre(Base):
    __tablename__ = "parametres"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"), unique=True)
    theme: Mapped[str] = mapped_column(String(20), default="clair")
    langue: Mapped[str] = mapped_column(String(10), default="fr")
    notifications: Mapped[bool] = mapped_column(Boolean, default=True)
    mode_defaut: Mapped[str] = mapped_column(String(50), default="standard")
    agent_defaut: Mapped[str] = mapped_column(String(50), default="general")

    utilisateur = relationship("Utilisateur", back_populates="parametre")


class Admin(Base):
    __tablename__ = "admins"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"), unique=True)
    role: Mapped[str] = mapped_column(String(50), default="moderateur")  # moderateur | superadmin
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class ModuleIA(Base):
    __tablename__ = "modules_ia"

    id: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str] = mapped_column(String(100), unique=True)
    fournisseur: Mapped[str] = mapped_column(String(50))  # google | anthropic
    modele: Mapped[str] = mapped_column(String(100))
    est_actif: Mapped[bool] = mapped_column(Boolean, default=True)
    est_fallback: Mapped[bool] = mapped_column(Boolean, default=False)
    temperature: Mapped[float] = mapped_column(Float, default=0.7)


class Gamification(Base):
    __tablename__ = "gamifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"), unique=True)
    xp_total: Mapped[int] = mapped_column(Integer, default=0)
    niveau: Mapped[int] = mapped_column(Integer, default=1)
    streak_jours: Mapped[int] = mapped_column(Integer, default=0)
    derniere_activite: Mapped[date | None] = mapped_column(Date)
    badges: Mapped[str] = mapped_column(Text, default="[]")  # JSON: liste des 16 badges obtenus

    utilisateur = relationship("Utilisateur", back_populates="gamification")


class Objectif(Base):
    __tablename__ = "objectifs"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    titre: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    cible: Mapped[int] = mapped_column(Integer, default=1)
    progres: Mapped[int] = mapped_column(Integer, default=0)
    est_complete: Mapped[bool] = mapped_column(Boolean, default=False)
    date_echeance: Mapped[date | None] = mapped_column(Date)
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    utilisateur = relationship("Utilisateur", back_populates="objectifs")


class SessionEtude(Base):
    __tablename__ = "sessions_etude"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    sujet: Mapped[str] = mapped_column(String(255))
    duree_minutes: Mapped[int] = mapped_column(Integer, default=0)
    xp_gagne: Mapped[int] = mapped_column(Integer, default=0)
    date_session: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    utilisateur = relationship("Utilisateur", back_populates="sessions_etude")


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    titre: Mapped[str] = mapped_column(String(255))
    nom_fichier: Mapped[str] = mapped_column(String(255))
    chemin: Mapped[str] = mapped_column(String(500))
    nb_chunks: Mapped[int] = mapped_column(Integer, default=0)
    est_indexe: Mapped[bool] = mapped_column(Boolean, default=False)
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    utilisateur = relationship("Utilisateur", back_populates="documents")
    flashcards = relationship("Flashcard", back_populates="document", cascade="all, delete-orphan")
    quiz_questions = relationship("QuizQuestion", back_populates="document", cascade="all, delete-orphan")


class Flashcard(Base):
    __tablename__ = "flashcards"

    id: Mapped[int] = mapped_column(primary_key=True)
    document_id: Mapped[int | None] = mapped_column(ForeignKey("documents.id"))
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    recto: Mapped[str] = mapped_column(Text)
    verso: Mapped[str] = mapped_column(Text)
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="flashcards")


class QuizQuestion(Base):
    __tablename__ = "quiz_questions"

    id: Mapped[int] = mapped_column(primary_key=True)
    document_id: Mapped[int | None] = mapped_column(ForeignKey("documents.id"))
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    question: Mapped[str] = mapped_column(Text)
    options: Mapped[str] = mapped_column(Text)  # JSON: liste de choix
    bonne_reponse: Mapped[str] = mapped_column(Text)
    explication: Mapped[str | None] = mapped_column(Text)
    niveau: Mapped[str] = mapped_column(String(50), default="terminale")
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="quiz_questions")


class ErreurRevision(Base):
    """Carnet d'erreurs intelligent : chaque faute commise (quiz, seance coach)
    est capturee puis re-testee aux intervalles optimaux (SM-2) jusqu'a maitrise."""
    __tablename__ = "erreurs_revision"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    question: Mapped[str] = mapped_column(Text)
    bonne_reponse: Mapped[str] = mapped_column(Text)
    ma_reponse: Mapped[str] = mapped_column(Text)
    explication: Mapped[str | None] = mapped_column(Text)
    diagnostic: Mapped[str | None] = mapped_column(Text)  # misconception identifiee par l'IA
    theme: Mapped[str] = mapped_column(String(100), default="general")
    # Etat de repetition espacee (SM-2)
    facilite: Mapped[float] = mapped_column(Float, default=2.5)
    intervalle_jours: Mapped[int] = mapped_column(Integer, default=0)
    repetitions: Mapped[int] = mapped_column(Integer, default=0)
    prochaine_revision: Mapped[date] = mapped_column(Date, default=date.today)
    maitrisee: Mapped[bool] = mapped_column(Boolean, default=False)
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class Recherche(Base):
    __tablename__ = "recherches"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    requete: Mapped[str] = mapped_column(String(500))
    resultats: Mapped[str | None] = mapped_column(Text)  # JSON
    date_creation: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    utilisateur = relationship("Utilisateur", back_populates="recherches")
