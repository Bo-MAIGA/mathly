"use client";

import { FormEvent, useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { api } from "@/lib/api";
import { useExigerConnexion } from "@/lib/auth";
import { appliquerTheme, Theme } from "@/lib/theme";

interface Parametre {
  theme: string;
  langue: string;
  notifications: boolean;
  mode_defaut: string;
  agent_defaut: string;
}

export default function PageParametres() {
  useExigerConnexion();
  const [parametre, setParametre] = useState<Parametre | null>(null);

  useEffect(() => {
    api<Parametre>("/api/parametres").then(setParametre);
  }, []);

  async function enregistrer(evenement: FormEvent) {
    evenement.preventDefault();
    if (!parametre) return;
    await api("/api/parametres", { method: "PATCH", body: JSON.stringify(parametre) });
    alert("Paramètres enregistrés ✔");
  }

  if (!parametre) return null;

  return (
    <AppShell>
    <div className="p-4 container" style={{ maxWidth: 560 }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h3>⚙️ Paramètres</h3>
      </div>
      <div className="card p-4">
        <form onSubmit={enregistrer}>
          <label className="form-label">Thème</label>
          <select className="form-select mb-3" value={parametre.theme}
                  onChange={(e) => {
                    setParametre({ ...parametre, theme: e.target.value });
                    appliquerTheme(e.target.value as Theme); // applique immediatement
                  }}>
            <option value="clair">Clair</option>
            <option value="sombre">Sombre</option>
          </select>

          <label className="form-label">Mode pédagogique par défaut</label>
          <select className="form-select mb-3" value={parametre.mode_defaut}
                  onChange={(e) => setParametre({ ...parametre, mode_defaut: e.target.value })}>
            <option value="standard">Standard</option>
            <option value="socratique">Socratique</option>
            <option value="indice">Indice</option>
            <option value="enfant">Enfant</option>
            <option value="professeur">Professeur</option>
            <option value="verification">Vérification</option>
          </select>

          <label className="form-label">Agent par défaut</label>
          <select className="form-select mb-3" value={parametre.agent_defaut}
                  onChange={(e) => setParametre({ ...parametre, agent_defaut: e.target.value })}>
            <option value="general">Général</option>
            <option value="algebre">Algèbre</option>
            <option value="analyse">Analyse</option>
            <option value="geometrie">Géométrie</option>
            <option value="probabilites">Probabilités</option>
            <option value="informatique">Informatique</option>
          </select>

          <div className="form-check form-switch mb-3">
            <input className="form-check-input" type="checkbox" id="notif"
                   checked={parametre.notifications}
                   onChange={(e) => setParametre({ ...parametre, notifications: e.target.checked })} />
            <label className="form-check-label" htmlFor="notif">Notifications</label>
          </div>

          <button className="btn btn-primary w-100" type="submit">Enregistrer</button>
        </form>
      </div>
    </div>
    </AppShell>
  );
}
