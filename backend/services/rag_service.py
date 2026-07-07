"""RAG ChromaDB : indexation de documents de cours (PDF/DOCX/image) + recherche semantique."""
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


# Modeles d'embedding essayes dans l'ordre : certaines cles API n'ont pas
# encore acces aux modeles les plus recents, ou l'inverse selon le projet Google Cloud.
_MODELES_EMBEDDING_CANDIDATS = [
    settings.embedding_model,
    "models/text-embedding-004",
    "models/gemini-embedding-001",
    "models/embedding-001",
]

_modele_embedding_valide: str | None = None


TAILLE_LOT_EMBEDDING = 90  # l'API Google limite a 100 textes par requete


def _resoudre_modele_embedding(echantillon: list[str]) -> str:
    """Trouve le premier modele d'embedding accessible avec cette cle API."""
    global _modele_embedding_valide
    if _modele_embedding_valide:
        return _modele_embedding_valide

    derniere_erreur: Exception | None = None
    for modele in dict.fromkeys(_MODELES_EMBEDDING_CANDIDATS):  # dedoublonne en gardant l'ordre
        try:
            genai.embed_content(model=modele, content=echantillon[:1])
            _modele_embedding_valide = modele
            logger.info("Modele d'embedding retenu : %s", modele)
            return modele
        except Exception as exc:
            logger.warning("Modele d'embedding %s indisponible : %s", modele, exc)
            derniere_erreur = exc

    raise RuntimeError(
        "Aucun modele d'embedding Google disponible avec cette cle API "
        f"(essaye : {list(dict.fromkeys(_MODELES_EMBEDDING_CANDIDATS))}). "
        f"Derniere erreur : {derniere_erreur}"
    )


def _embed(textes: list[str]) -> list[list[float]]:
    genai.configure(api_key=settings.google_api_key)
    modele = _resoudre_modele_embedding(textes)

    # Lots de 90 : un gros document (>100 chunks) depasserait la limite API
    embeddings: list[list[float]] = []
    for debut in range(0, len(textes), TAILLE_LOT_EMBEDDING):
        lot = textes[debut:debut + TAILLE_LOT_EMBEDDING]
        resultat = genai.embed_content(model=modele, content=lot)
        brut = resultat["embedding"]
        # content=liste renvoie une liste d'embeddings ; content=1 element peut
        # renvoyer un embedding simple selon la version du SDK
        if brut and isinstance(brut[0], float):
            embeddings.append(brut)  # type: ignore[arg-type]
        else:
            embeddings.extend(brut)
    return embeddings


def _decouper(texte: str, taille: int = 1000, chevauchement: int = 150) -> list[str]:
    chunks = []
    debut = 0
    while debut < len(texte):
        chunks.append(texte[debut:debut + taille])
        debut += taille - chevauchement
    return [c.strip() for c in chunks if c.strip()]


def _extraire_pdf(chemin: str) -> str:
    reader = PdfReader(chemin)
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def _extraire_docx(chemin: str) -> str:
    # Import differe : le backend doit demarrer meme si python-docx n'est pas installe
    try:
        from docx import Document as DocxDocument
    except ImportError:
        raise RuntimeError("python-docx n'est pas installe : pip install python-docx")
    doc = DocxDocument(chemin)
    parties = [p.text for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for ligne in table.rows:
            parties.append(" | ".join(c.text for c in ligne.cells))
    return "\n".join(parties)


def _extraire_image(chemin: str) -> str:
    """Transcrit le contenu (texte + maths) d'une image via Gemini Vision — pas besoin d'API OCR dediee."""
    genai.configure(api_key=settings.google_api_key)
    modele = genai.GenerativeModel(settings.gemini_model)
    with open(chemin, "rb") as f:
        donnees_image = f.read()
    mime = "image/png" if chemin.lower().endswith(".png") else "image/jpeg"
    reponse = modele.generate_content([
        "Transcris integralement le texte et les formules mathematiques visibles sur cette image, "
        "en LaTeX pour les formules (delimiteurs $...$). Ne commente pas, ne resume pas.",
        {"mime_type": mime, "data": donnees_image},
    ])
    return reponse.text or ""


_EXTRACTEURS = {
    ".pdf": _extraire_pdf,
    ".docx": _extraire_docx,
    ".png": _extraire_image,
    ".jpg": _extraire_image,
    ".jpeg": _extraire_image,
}


def indexer_document(chemin: str, document_id: int, utilisateur_id: int) -> int:
    """Extrait le texte (PDF/DOCX/image), le decoupe et l'indexe. Retourne le nombre de chunks."""
    import os
    extension = os.path.splitext(chemin)[1].lower()
    extracteur = _EXTRACTEURS.get(extension)
    if extracteur is None:
        raise ValueError(f"Type de fichier non supporte : {extension}")

    texte = extracteur(chemin)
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
