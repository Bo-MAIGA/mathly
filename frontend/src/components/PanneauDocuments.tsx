"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { api, DocumentCours } from "@/lib/api";

/** Panneau lateral : upload de PDF de cours pour indexation RAG (ChromaDB). */
export default function PanneauDocuments() {
  const [documents, setDocuments] = useState<DocumentCours[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const inputFichier = useRef<HTMLInputElement>(null);

  const charger = () => api<DocumentCours[]>("/api/documents").then(setDocuments).catch(() => {});

  useEffect(() => { charger(); }, []);

  async function uploader(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0];
    if (!fichier) return;
    setErreur("");
    setEnCours(true);
    try {
      const formData = new FormData();
      formData.append("fichier", fichier);
      await api("/api/documents", { method: "POST", body: formData });
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
      if (inputFichier.current) inputFichier.current.value = "";
    }
  }

  async function supprimer(id: number) {
    await api(`/api/documents/${id}`, { method: "DELETE" });
    setDocuments((docs) => docs.filter((d) => d.id !== id));
  }

  return (
    <div className="mb-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <span className="small text-white-50 text-uppercase fw-semibold">Mes documents</span>
        <button
          className="btn btn-sm btn-outline-light"
          disabled={enCours}
          onClick={() => inputFichier.current?.click()}
          title="Importer un PDF, DOCX ou une image de cours"
        >
          {enCours ? "…" : "+ Document"}
        </button>
        <input ref={inputFichier} type="file"
               accept=".pdf,.docx,.png,.jpg,.jpeg"
               hidden onChange={uploader} />
      </div>

      {erreur && <div className="alert alert-danger py-1 px-2 small">{erreur}</div>}

      {documents.length === 0 ? (
        <p className="small text-white-50 mb-0">Aucun document importé. Ajoutez un PDF, DOCX ou une image de cours pour activer la recherche dedans.</p>
      ) : (
        <ul className="list-unstyled small mb-0">
          {documents.map((doc) => (
            <li key={doc.id} className="d-flex justify-content-between align-items-center mb-1 doc-item">
              <span className="text-truncate" title={doc.nom_fichier}>
                {doc.est_indexe ? "📄" : "⏳"} {doc.titre}
              </span>
              <button className="btn btn-sm btn-link text-white-50 p-0" onClick={() => supprimer(doc.id)}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
