"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import RenduMaths from "@/components/RenduMaths";
import { api, apiStream, Chat, EtatGamification, Message } from "@/lib/api";
import { useExigerConnexion } from "@/lib/auth";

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

  const [chats, setChats] = useState<Chat[]>([]);
  const [chatActif, setChatActif] = useState<Chat | null>(null);
  const [mode, setMode] = useState("standard");
  const [agent, setAgent] = useState("general");
  const [bulles, setBulles] = useState<BulleAffichee[]>([]);
  const [saisie, setSaisie] = useState("");
  const [gamification, setGamification] = useState<EtatGamification | null>(null);
  const [ecoute, setEcoute] = useState(false);
  const [uploadEnCours, setUploadEnCours] = useState(false);
  const zoneMessages = useRef<HTMLDivElement>(null);
  const inputFichier = useRef<HTMLInputElement>(null);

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

  async function supprimerChat(chat: Chat) {
    if (!confirm(`Supprimer « ${chat.titre} » ?`)) return;
    await api(`/api/chats/${chat.id}`, { method: "DELETE" });
    setChats((c) => c.filter((x) => x.id !== chat.id));
    if (chatActif?.id === chat.id) { setChatActif(null); setBulles([]); }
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

  /** Upload d'un document directement depuis le chat : indexe pour le RAG,
      puis la question suivante peut porter dessus. */
  async function uploaderDepuisChat(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0];
    if (!fichier) return;
    setUploadEnCours(true);
    try {
      const formData = new FormData();
      formData.append("fichier", fichier);
      await api("/api/documents", { method: "POST", body: formData });
      setBulles((b) => [...b, {
        role: "assistant",
        contenu: `📎 **${fichier.name}** importé et indexé. Vous pouvez maintenant poser des questions dessus.`,
      }]);
    } catch (err) {
      setBulles((b) => [...b, { role: "assistant", contenu: `⚠️ Import échoué : ${(err as Error).message}` }]);
    } finally {
      setUploadEnCours(false);
      if (inputFichier.current) inputFichier.current.value = "";
    }
  }

  /** Saisie vocale via l'API Web Speech du navigateur (fr-FR). */
  function basculerVocal() {
    const Reconnaissance =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!Reconnaissance) {
      alert("La reconnaissance vocale n'est pas supportée par ce navigateur (utilisez Chrome ou Edge).");
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (Reconnaissance as any)();
    rec.lang = "fr-FR";
    rec.interimResults = false;
    rec.onresult = (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => {
      const transcript = e.results[0][0].transcript;
      setSaisie((s) => (s ? `${s} ${transcript}` : transcript));
    };
    rec.onend = () => setEcoute(false);
    rec.onerror = () => setEcoute(false);
    setEcoute(true);
    rec.start();
  }

  return (
    <AppShell>
      <div className="d-flex h-100">
        <aside className="sidebar p-3 d-flex flex-column">
          <button className="btn btn-light btn-sm mb-3 fw-semibold" onClick={nouveauChat}>
            + Nouvelle conversation
          </button>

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

          <div className="list-group list-group-flush flex-grow-1 overflow-auto mb-2">
            {chats.length === 0 && (
              <p className="small text-white-50 mt-2">
                Aucune conversation. Cliquez sur « + Nouvelle conversation ».
              </p>
            )}
            {chats.map((chat) => (
              <div key={chat.id} className="d-flex align-items-center">
                <button
                  className={`list-group-item list-group-item-action text-truncate flex-grow-1 ${chatActif?.id === chat.id ? "active" : ""}`}
                  onClick={() => ouvrirChat(chat)}>
                  {chat.titre}
                </button>
                <button className="btn btn-sm text-white-50 p-0 ms-1" title="Supprimer"
                        onClick={() => supprimerChat(chat)}>✕</button>
              </div>
            ))}
          </div>

          <div className="d-flex gap-2 my-2">
            <span className="badge-gamification">{gamification?.xp_total ?? 0} XP</span>
            <span className="badge-gamification">Niv. {gamification?.niveau ?? 1}</span>
            <span className="badge-gamification">🔥 {gamification?.streak_jours ?? 0}</span>
          </div>
        </aside>

        <main className="zone-chat flex-grow-1">
          <header className="entete-chat px-4 py-3 bg-white border-bottom d-flex align-items-center gap-2">
            <span className="badge rounded-pill text-bg-light border">{MODES[mode]}</span>
            <span className="badge rounded-pill text-bg-light border">{AGENTS[agent]}</span>
            {chatActif && <span className="text-muted small ms-2 text-truncate">{chatActif.titre}</span>}
          </header>

          <div id="messages" ref={zoneMessages}>
            {bulles.length === 0 && (
              <div className="text-center text-muted mt-5">
                <div className="fs-1 mb-2">∑</div>
                <p>
                  Posez votre première question de mathématiques.<br />
                  Formules LaTeX supportées : <code>$x^2 + 1$</code> — 📎 pour joindre un document, 🎤 pour dicter.
                </p>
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

          <form className="d-flex gap-2 p-3 border-top bg-white align-items-center" onSubmit={envoyer}>
            <button type="button" className="btn btn-outline-secondary" title="Joindre un document (PDF, DOCX, image)"
                    disabled={uploadEnCours} onClick={() => inputFichier.current?.click()}>
              {uploadEnCours ? "…" : "📎"}
            </button>
            <input ref={inputFichier} type="file" accept=".pdf,.docx,.png,.jpg,.jpeg" hidden
                   onChange={uploaderDepuisChat} />
            <button type="button" title="Dicter la question (fr)"
                    className={`btn btn-outline-secondary btn-micro ${ecoute ? "ecoute" : ""}`}
                    onClick={basculerVocal}>
              🎤
            </button>
            <input className="form-control" autoComplete="off"
                   placeholder={ecoute ? "🎙️ Parlez…" : "Pose ta question de maths… (LaTeX supporté)"}
                   value={saisie} onChange={(e) => setSaisie(e.target.value)} />
            <button className="btn btn-primary px-4" type="submit">Envoyer</button>
          </form>
        </main>
      </div>
    </AppShell>
  );
}

function PointsSaisie() {
  return (
    <span className="points-saisie">
      <span></span><span></span><span></span>
    </span>
  );
}
