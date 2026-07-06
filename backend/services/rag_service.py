"""RAG ChromaDB : indexation de PDF de cours + recherche semantique."""
import logging

import chromadb
import google.generativeai as genai
from pypdf import PdfReader

from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_client = None


def _collection():
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(path=settings.chroma_persist_dir)
    return _client.get_or_create_collection("documents_cours")


def _embed(textes: list[str]) -> list[list[float]]:
    genai.configure(api_key=settings.google_api_key)
    resultat = genai.embed_content(model=settings.embedding_model, content=textes)
    return resultat["embedding"]


def _decouper(texte: str, taille: int = 1000, chevauchement: int = 150) -> list[str]:
    chunks = []
    debut = 0
    while debut < len(texte):
        chunks.append(texte[debut:debut + taille])
        debut += taille - chevauchement
    return [c.strip() for c in chunks if c.strip()]


def indexer_pdf(chemin: str, document_id: int, utilisateur_id: int) -> int:
    """Extrait le texte d'un PDF, le decoupe et l'indexe. Retourne le nombre de chunks."""
    reader = PdfReader(chemin)
    texte = "\n".join(page.extract_text() or "" for page in reader.pages)
    chunks = _decouper(texte)
    if not chunks:
        return 0

    collection = _collection()
    collection.add(
        ids=[f"doc{document_id}_chunk{i}" for i in range(len(chunks))],
        documents=chunks,
        embeddings=_embed(chunks),
        metadatas=[{"document_id": document_id, "utilisateur_id": utilisateur_id}
                   for _ in chunks],
    )
    return len(chunks)


def rechercher_contexte(question: str, utilisateur_id: int, n_resultats: int = 4) -> str | None:
    """Recherche les passages de cours les plus pertinents pour la question."""
    collection = _collection()
    if collection.count() == 0:
        return None
    try:
        resultats = collection.query(
            query_embeddings=_embed([question]),
            n_results=n_resultats,
            where={"utilisateur_id": utilisateur_id},
        )
    except Exception as exc:
        logger.warning("Recherche RAG echouee : %s", exc)
        return None
    documents = resultats.get("documents") or [[]]
    passages = documents[0]
    return "\n---\n".join(passages) if passages else None


def supprimer_document(document_id: int, nb_chunks: int) -> None:
    _collection().delete(ids=[f"doc{document_id}_chunk{i}" for i in range(nb_chunks)])
