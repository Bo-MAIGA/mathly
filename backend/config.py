from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Base de donnees
    database_url: str = "postgresql://mathly:mathly@localhost:5432/mathly"

    # Securite
    secret_key: str = "change-me-in-production"
    access_token_expire_minutes: int = 1440
    jwt_algorithm: str = "HS256"

    # IA
    google_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    anthropic_api_key: str = ""
    claude_model: str = "claude-haiku-4-5-20251001"

    # RAG
    chroma_persist_dir: str = "./chroma_db"
    embedding_model: str = "models/text-embedding-004"

    # Fichiers
    upload_dir: str = "./uploads"
    max_upload_mb: int = 10

    class Config:
        env_file = ".env"


@lru_cache
def get_settings() -> Settings:
    return Settings()
