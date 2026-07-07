"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { api, Utilisateur } from "@/lib/api";
import { useAuth, useExigerConnexion } from "@/lib/auth";

interface Statistiques {
  utilisateurs: number;
  chats: number;
  messages: number;
  latence_moyenne_ms: number | null;
}

interface ModuleIA {
  id: number;
  nom: string;
  fournisseur: string;
  modele: string;
  est_actif: boolean;
  est_fallback: boolean;
}

export default function PageAdmin() {
  useExigerConnexion();
  const { utilisateur, pret } = useAuth();
  const router = useRouter();

  const [utilisateurs, setUtilisateurs] = useState<Utilisateur[]>([]);
  const [stats, setStats] = useState<Statistiques | null>(null);
  const [modules, setModules] = useState<ModuleIA[]>([]);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    if (!pret) return;
    if (!utilisateur?.est_admin) {
      router.replace("/chat");
      return;
    }
    Promise.all([
      api<Utilisateur[]>("/api/admin/utilisateurs"),
      api<Statistiques>("/api/admin/statistiques"),
      api<ModuleIA[]>("/api/admin/modules-ia"),
    ])
      .then(([u, s, m]) => { setUtilisateurs(u); setStats(s); setModules(m); })
      .catch((err) => setErreur(err.message));
  }, [pret, utilisateur, router]);

  async function basculer(id: number) {
    const maj = await api<Utilisateur>(`/api/admin/utilisateurs/${id}/basculer-actif`, { method: "PATCH" });
    setUtilisateurs((liste) => liste.map((u) => (u.id === id ? maj : u)));
  }

  if (!pret || !utilisateur?.est_admin) return null;

  return (
    <AppShell>
    <div className="p-4 container-fluid" style={{ maxWidth: 1100 }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h3>Administration</h3>
      </div>

      {erreur && <div className="alert alert-danger">{erreur}</div>}

      {stats && (
        <div className="row g-3 mb-4">
          {[
            ["Utilisateurs", stats.utilisateurs],
            ["Conversations", stats.chats],
            ["Messages", stats.messages],
            ["Latence moyenne", stats.latence_moyenne_ms ? `${Math.round(stats.latence_moyenne_ms)} ms` : "—"],
          ].map(([titre, valeur]) => (
            <div className="col-6 col-md-3" key={titre as string}>
              <div className="card p-3 text-center">
                <div className="fs-3 fw-bold">{valeur}</div>
                <div className="text-muted small">{titre}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card p-3 mb-4">
        <h6>Modules IA</h6>
        <table className="table table-sm mb-0">
          <thead><tr><th>Nom</th><th>Fournisseur</th><th>Modèle</th><th>Actif</th><th>Fallback</th></tr></thead>
          <tbody>
            {modules.map((m) => (
              <tr key={m.id}>
                <td>{m.nom}</td>
                <td>{m.fournisseur}</td>
                <td><code>{m.modele}</code></td>
                <td><span className={`badge ${m.est_actif ? "text-bg-success" : "text-bg-secondary"}`}>{m.est_actif ? "Actif" : "Inactif"}</span></td>
                <td>{m.est_fallback ? <span className="badge text-bg-warning">Fallback</span> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card p-3">
        <h6>Utilisateurs ({utilisateurs.length})</h6>
        <table className="table table-sm mb-0">
          <thead><tr><th>Nom</th><th>Email</th><th>Niveau</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {utilisateurs.map((u) => (
              <tr key={u.id}>
                <td>{u.nom} {u.est_admin && <span className="badge bg-primary ms-1">admin</span>}</td>
                <td>{u.email}</td>
                <td>{u.niveau_scolaire}</td>
                <td>
                  <span className={`badge ${u.est_actif ? "bg-success" : "bg-secondary"}`}>
                    {u.est_actif ? "Actif" : "Désactivé"}
                  </span>
                </td>
                <td>
                  {!u.est_admin && (
                    <button className="btn btn-sm btn-outline-secondary" onClick={() => basculer(u.id)}>
                      {u.est_actif ? "Désactiver" : "Activer"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
    </AppShell>
  );
}
