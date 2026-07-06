"""Upload et indexation RAG des documents de cours (PDF, DOCX, images)."""
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy.orm import Session as DbSession

from config import get_settings
from database import get_db
from dependencies import utilisateur_courant
from models import Document, Utilisateur
from schemas import DocumentOut
from services import rag_service
from services.gamification_service import attribuer_badge

router = APIRouter(prefix="/api/documents", tags=["documents"])
settings = get_settings()

EXTENSIONS_ACCEPTEES = {".pdf", ".docx", ".png", ".jpg", ".jpeg"}


@router.get("", response_model=list[DocumentOut])
def lister(db: DbSession = Depends(get_db),
           utilisateur: Utilisateur = Depends(utilisateur_courant)):
    return (db.query(Document).filter(Document.utilisateur_id == utilisateur.id)
            .order_by(Document.date_creation.desc()).all())


@router.post("", response_model=DocumentOut, status_code=201)
async def uploader(fichier: UploadFile, db: DbSession = Depends(get_db),
                   utilisateur: Utilisateur = Depends(utilisateur_courant)):
    nom = fichier.filename or ""
    extension = os.path.splitext(nom)[1].lower()
    if extension not in EXTENSIONS_ACCEPTEES:
        raise HTTPException(
            status_code=422,
            detail=f"Format non supporte ({extension or 'inconnu'}). "
                   f"Formats acceptes : {', '.join(sorted(EXTENSIONS_ACCEPTEES))}",
        )

    contenu = await fichier.read()
    if len(contenu) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"Fichier > {settings.max_upload_mb} Mo")

    os.makedirs(settings.upload_dir, exist_ok=True)
    chemin = os.path.join(settings.upload_dir, f"{uuid.uuid4().hex}{extension}")
    with open(chemin, "wb") as f:
        f.write(contenu)

    document = Document(utilisateur_id=utilisateur.id, titre=nom, nom_fichier=nom, chemin=chemin)
    db.add(document)
    db.commit()
    db.refresh(document)

    try:
        document.nb_chunks = rag_service.indexer_document(chemin, document.id, utilisateur.id)
        document.est_indexe = document.nb_chunks > 0
        db.commit()
        attribuer_badge(db, utilisateur.id, "archiviste")
    except Exception as exc:
        db.delete(document)
        db.commit()
        if os.path.exists(chemin):
            os.remove(chemin)
        raise HTTPException(status_code=502, detail=f"Indexation echouee : {exc}")

    db.refresh(document)
    return document


@router.delete("/{document_id}", status_code=204)
def supprimer(document_id: int, db: DbSession = Depends(get_db),
              utilisateur: Utilisateur = Depends(utilisateur_courant)):
    document = db.get(Document, document_id)
    if document is None or document.utilisateur_id != utilisateur.id:
        raise HTTPException(status_code=404, detail="Document introuvable")
    try:
        rag_service.supprimer_document(document.id, document.nb_chunks)
    except Exception:
        pass
    if os.path.exists(document.chemin):
        os.remove(document.chemin)
    db.delete(document)
    db.commit()
