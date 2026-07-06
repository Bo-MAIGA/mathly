"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import RenduMaths from "@/components/RenduMaths";
import PanneauDocuments from "@/components/PanneauDocuments";
import { api, apiStream, Chat, EtatGamification, Message } from "@/lib/api";
import { useAuth, useExigerConnexion } from "@/lib/auth";

const MODES: Record<string, string> = {
  standard: "Standard", socratique: "Socratique", indice: "Indice",
  enfant: "Enfant", professeur: "Professeur", verification: "Vérification",
};
const AGENTS: Record<string, string> = {
  general: "Général", algebre: "Algèbre", analyse: "Analyse",
  geometrie: "Géométrie", probabilites: "Probabilités", informatique: "Informatique",
};

interface BulleAffichee {
  role: "user" | "assistant";
  contenu: string;
  enCours?: boolean;
}

export default function PageChat() {
  useExigerConnexion();
  const { utilisateur, deconnecter } = useAuth();

  const [chats, setChats] = useState<Chat[]>([]);
  const [chatActif, setChatActif] = useState<Chat | null>(null);
  const [mode, setMode] = useState("standard");
  const [agent, setAgent] = useState("general");
  const [bulles, setBulles] = useState<BulleAffichee[]>([]);
  const [saisie, setSaisie] = useState("");
  const [gamification, setGamification] = useState<EtatGamification | null>(null);
  const zoneMessages = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<Chat[]>("/api/chats").then(setChats).catch(() => {});
    api<EtatGamification>("/api/gamification/moi").then(setGamification).catch(() => {});
  }, []);

  useEffect(() => {
    if (zoneMessages.current) zoneMessages.current.scrollTop = 1e9;
  }, [bulles]);

  async function nouveauChat(): Promise<Chat> {
    const chat = await api<Chat>("/api/chats", {
      method: "POST",
      body: JSON.stringify({ mode_pedagogique: mode, agent_specialise: agent }),
    });
    setChats((c) => [chat, ...c]);
    setChatActif(chat);
    setBulles([]);
    return chat;
  }

  async function ouvrirChat(chat: Chat) {
    setChatActif(chat);
    setMode(chat.mode_pedagogique);
    setAgent(chat.agent_specialise);
    const messages = await api<Message[]>(`/api/chats/${chat.id}/messages`);
    setBulles(messages.map((m) => ({ role: m.role, contenu: m.contenu })));
  }

  async function envoyer(evenement: FormEvent) {
    evenement.preventDefault();
    const contenu = saisie.trim();
    if (!contenu) return;

    const chat = chatActif ?? (await nouveauChat());
    setSaisie("");
    setBulles((b) => [...b, { role: "user", contenu }, { role: "assistant", contenu: "", enCours: true }]);

    let texteComplet = "";
    await apiStream(
      `/api/chats/${chat.id}/messages/stream`,
      { contenu },
      (chunk) => {
        texteComplet += chunk;
        setBulles((b) => {
          const copie = [...b];
          copie[copie.length - 1] = { role: "assistant", contenu: texteComplet };
          return copie;
        });
      },
      (fin) => setGamification(fin.gamification),
      (erreur) => {
        setBulles((b) => {
          const copie = [...b];
          copie[copie.length - 1] = { role: "assistant", contenu: `⚠️ ${erreur}` };
          return copie;
        });
      },
    );
  }

  return (
    <div className="d-flex">
      <aside className="sidebar p-3 d-flex flex-column">
        <h4 className="mb-3 marque">∑ Mathly</h4>
        <button className="btn btn-light btn-sm mb-3 fw-semibold" onClick={nouveauChat}>+ Nouvelle conversation</button>

        <label className="form-label small mb-1 text-white-50">Mode pédagogique</label>
        <select className="form-select form-select-sm mb-2" value={mode}
                onChange={(e) => setMode(e.target.value)}>
          {Object.entries(MODES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label className="form-label small mb-1 text-white-50">Agent spécialisé</label>
        <select className="form-select form-select-sm mb-3" value={agent}
                onChange={(e) => setAgent(e.target.value)}>
          {Object.entries(AGENTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>

        <hr className="border-white-50 opacity-25 my-1" />
        <PanneauDocuments />
        <hr className="border-white-50 opacity-25 my-1" />

        <div className="list-group list-group-flush flex-grow-1 overflow-auto mb-2">
          {chats.length === 0 && (
            <p className="small text-white-50 mt-2">Aucune conversation. Cliquez sur « + Nouvelle conversation ».</p>
          )}
          {chats.map((chat) => (
            <button key={chat.id}
                    className={`list-group-item list-group-item-action text-truncate ${chatActif?.id === chat.id ? "active" : ""}`}
                    onClick={() => ouvrirChat(chat)}>
              {chat.titre}
            </button>
          ))}
        </div>

        <div className="d-flex gap-2 my-2">
          <span className="badge-gamification">{gamification?.xp_total ?? 0} XP</span>
          <span className="badge-gamification">Niv. {gamification?.niveau ?? 1}</span>
          <span className="badge-gamification">🔥 {gamification?.streak_jours ?? 0}</span>
        </div>
        <Link href="/dashboard" className="btn btn-outline-light btn-sm mb-2">📊 Dashboard</Link>
        <Link href="/parametres" className="btn btn-outline-light btn-sm mb-2">⚙️ Paramètres</Link>
        {utilisateur?.est_admin && (
          <Link href="/admin" className="btn btn-outline-light btn-sm mb-2">🛡️ Administration</Link>
        )}
        <button className="btn btn-outline-light btn-sm" onClick={deconnecter}>Déconnexion</button>
      </aside>

      <main className="zone-chat flex-grow-1">
        <header className="entete-chat px-4 py-3 bg-white border-bottom d-flex align-items-center gap-2">
          <span className="badge rounded-pill text-bg-light border">{MODES[mode]}</span>
          <span className="badge rounded-pill text-bg-light border">{AGENTS[agent]}</span>
        </header>

        <div id="messages" ref={zoneMessages}>
          {bulles.length === 0 && (
            <div className="text-center text-muted mt-5">
              <div className="fs-1 mb-2">∑</div>
              <p>Posez votre première question de mathématiques.<br />Formules LaTeX supportées : <code>$x^2 + 1$</code></p>
            </div>
          )}
          {bulles.map((b, i) => (
            <div key={i} className={`bulle bulle-${b.role} d-flex align-items-start gap-2`}>
              <span className="avatar-icone">{b.role === "user" ? "🧑" : "∑"}</span>
              <div className="flex-grow-1">
                {b.enCours ? <PointsSaisie /> : <RenduMaths texte={b.contenu} />}
              </div>
            </div>
          ))}
        </div>
        <form className="d-flex gap-2 p-3 border-top bg-white" onSubmit={envoyer}>
          <input className="form-control" autoComplete="off"
                 placeholder="Pose ta question de maths… (LaTeX supporté)"
                 value={saisie} onChange={(e) => setSaisie(e.target.value)} />
          <button className="btn btn-primary px-4" type="submit">Envoyer</button>
        </form>
      </main>
    </div>
  );
}

function PointsSaisie() {
  return (
    <span className="points-saisie">
      <span></span><span></span><span></span>
    </span>
  );
}
