"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import Icone from "@/components/Icone";
import RenduMaths from "@/components/RenduMaths";
import { api, apiStream, Chat, DocumentCours, EtatGamification, Message } from "@/lib/api";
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
  piece?: string; // nom du document joint a ce message
}

const SUGGESTIONS: { icone: string; titre: string; texte: string }[] = [
  { icone: "calculatrice", titre: "Résoudre",
    texte: "Résous l'équation $x^2 - 5x + 6 = 0$ en détaillant chaque étape." },
  { icone: "livre", titre: "Comprendre",
    texte: "Explique la notion de dérivée avec un exemple concret de la vie courante." },
  { icone: "coche", titre: "Vérifier",
    texte: "Vérifie ma solution et indique mes erreurs : " },
  { icone: "crayon", titre: "Analyser",
    texte: "Étudie les variations de la fonction $f(x) = x^3 - 3x + 1$." },
];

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
  const [docJoint, setDocJoint] = useState<{ id: number; titre: string } | null>(null);
  const zoneMessages = useRef<HTMLDivElement>(null);
  const inputFichier = useRef<HTMLInputElement>(null);
  const chatActifRef = useRef<Chat | null>(null);

  useEffect(() => {
    api<Chat[]>("/api/chats").then(setChats).catch(() => {});
    api<EtatGamification>("/api/gamification/moi").then(setGamification).catch(() => {});
  }, []);

  useEffect(() => {
    if (zoneMessages.current) zoneMessages.current.scrollTop = 1e9;
  }, [bulles]);

  useEffect(() => { chatActifRef.current = chatActif; }, [chatActif]);

  async function nouveauChat(): Promise<Chat> {
    const chat = await api<Chat>("/api/chats", {
      method: "POST",
      body: JSON.stringify({ mode_pedagogique: mode, agent_specialise: agent }),
    });
    setChats((c) => [chat, ...c]);
    setChatActif(chat);
    chatActifRef.current = chat;
    setBulles([]);
    setDocJoint(null);
    return chat;
  }

  async function ouvrirChat(chat: Chat) {
    setChatActif(chat);
    setMode(chat.mode_pedagogique);
    setAgent(chat.agent_specialise);
    setDocJoint(null);
    const messages = await api<Message[]>(`/api/chats/${chat.id}/messages`);
    setBulles(messages.map((m) => ({ role: m.role, contenu: m.contenu })));
  }

  async function supprimerChat(chat: Chat) {
    if (!confirm(`Supprimer « ${chat.titre} » ?`)) return;
    await api(`/api/chats/${chat.id}`, { method: "DELETE" });
    setChats((c) => c.filter((x) => x.id !== chat.id));
    if (chatActifRef.current?.id === chat.id) { setChatActif(null); setBulles([]); }
  }

  /** Coeur de l'envoi : streame la reponse, met a jour titre + gamification. */
  async function envoyerContenu(contenu: string, documentId?: number, pieceNom?: string) {
    const chat = chatActifRef.current ?? (await nouveauChat());
    setBulles((b) => [...b, { role: "user", contenu, piece: pieceNom },
                      { role: "assistant", contenu: "", enCours: true }]);

    let texteComplet = "";
    await apiStream(
      `/api/chats/${chat.id}/messages/stream`,
      { contenu, document_id: documentId ?? null },
      (chunk) => {
        texteComplet += chunk;
        setBulles((b) => {
          const copie = [...b];
          copie[copie.length - 1] = { role: "assistant", contenu: texteComplet };
          return copie;
        });
      },
      (fin) => {
        setGamification(fin.gamification);
        if (fin.titre_chat) {
          setChats((liste) => liste.map((c) => (c.id === chat.id ? { ...c, titre: fin.titre_chat! } : c)));
          setChatActif((c) => (c && c.id === chat.id ? { ...c, titre: fin.titre_chat! } : c));
        }
      },
      (erreur) => {
        setBulles((b) => {
          const copie = [...b];
          copie[copie.length - 1] = { role: "assistant", contenu: `**Erreur :** ${erreur}` };
          return copie;
        });
      },
      (statut) => {
        // Coupure reseau : la requete est en attente de reconnexion, pas
        // une erreur definitive — le prochain surChunk remplacera ce texte.
        setBulles((b) => {
          const copie = [...b];
          copie[copie.length - 1] = { role: "assistant", contenu: `_${statut}_`, enCours: true };
          return copie;
        });
      },
    );
  }

  async function envoyer(evenement: FormEvent) {
    evenement.preventDefault();
    const contenu = saisie.trim();
    if (!contenu) return;
    setSaisie("");
    await envoyerContenu(contenu, docJoint?.id, docJoint?.titre);
  }

  /** Upload depuis le chat : le document s'attache a la saisie, comme une
      piece jointe — c'est l'etudiant qui pose ensuite SA question. */
  async function uploaderDepuisChat(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0];
    if (!fichier) return;
    setUploadEnCours(true);
    try {
      const formData = new FormData();
      formData.append("fichier", fichier);
      const doc = await api<DocumentCours>("/api/documents", { method: "POST", body: formData });
      setDocJoint({ id: doc.id, titre: doc.titre });
    } catch (err) {
      setBulles((b) => [...b,
        { role: "assistant", contenu: `**Import échoué :** ${(err as Error).message}` }]);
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
                        onClick={() => supprimerChat(chat)}>×</button>
              </div>
            ))}
          </div>

          <div className="d-flex gap-2 my-2">
            <span className="badge-gamification">{gamification?.xp_total ?? 0} XP</span>
            <span className="badge-gamification">Niv. {gamification?.niveau ?? 1}</span>
            <span className="badge-gamification d-inline-flex align-items-center gap-1"><Icone nom="flamme" taille={13} /> {gamification?.streak_jours ?? 0}</span>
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
              <div className="accueil-chat">
                <h1 className="accueil-titre">Que puis-je résoudre<br />pour vous&nbsp;?</h1>

                <div className="rangee-suggestions">
                  {SUGGESTIONS.map((suggestion, index) => (
                    <button key={suggestion.titre}
                            className={`carte-suggestion carte-suggestion-${index % 3}`}
                            style={{ "--decalage": index } as React.CSSProperties}
                            onClick={() => setSaisie(suggestion.texte)}>
                      <div className="d-flex justify-content-between align-items-start">
                        <span className="carte-suggestion-titre">{suggestion.titre}</span>
                        <span className="carte-suggestion-envoyer">
                          <Icone nom="envoyer" taille={13} />
                        </span>
                      </div>
                      <span className="carte-suggestion-texte">{suggestion.texte}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {bulles.map((b, i) => (
              <div key={i} className={`bulle bulle-${b.role} d-flex align-items-start gap-2`}>
                <span className="avatar-icone">{b.role === "user" ? <Icone nom="utilisateur" taille={15} /> : "∑"}</span>
                <div className="flex-grow-1">
                  {b.piece && (
                    <span className="piece-jointe">
                      <Icone nom="trombone" taille={12} /> {b.piece}
                    </span>
                  )}
                  {b.enCours ? <PointsSaisie /> : <RenduMaths texte={b.contenu} />}
                </div>
              </div>
            ))}
          </div>

          {docJoint && (
            <div className="px-3 pt-2 bg-white border-top">
              <span className="badge text-bg-info d-inline-flex align-items-center gap-2">
                <Icone nom="trombone" taille={13} /> {docJoint.titre}
                <button className="btn-close btn-close-white btn-sm" style={{ fontSize: "0.55rem" }}
                        title="Détacher ce document"
                        onClick={() => setDocJoint(null)} />
              </span>
              <span className="text-muted small ms-2">Document prêt — posez votre question dessus.</span>
              <button className="btn btn-link btn-sm text-decoration-none p-0 ms-3 align-baseline"
                      onClick={() => envoyerContenu(
                        `Présente le contenu du document « ${docJoint.titre} ».`,
                        docJoint.id, docJoint.titre)}>
                Ou demander une présentation
              </button>
            </div>
          )}

          <form className={`d-flex gap-2 p-3 bg-white align-items-center ${docJoint ? "" : "border-top"}`}
                onSubmit={envoyer}>
            <button type="button" className="btn btn-outline-secondary"
                    title="Joindre un document (PDF, DOCX, image)"
                    disabled={uploadEnCours} onClick={() => inputFichier.current?.click()}>
              {uploadEnCours ? <span className="spinner-border spinner-border-sm" /> : <Icone nom="trombone" taille={18} />}
            </button>
            <input ref={inputFichier} type="file" accept=".pdf,.docx,.png,.jpg,.jpeg" hidden
                   onChange={uploaderDepuisChat} />
            <button type="button" title="Dicter la question (fr)"
                    className={`btn btn-outline-secondary btn-micro ${ecoute ? "ecoute" : ""}`}
                    onClick={basculerVocal}>
              <Icone nom="micro" taille={18} />
            </button>
            <input className="form-control" autoComplete="off"
                   placeholder={ecoute ? "Parlez, je vous écoute…"
                     : docJoint ? `Question sur « ${docJoint.titre} »…`
                     : "Pose ta question de maths… (LaTeX supporté)"}
                   value={saisie} onChange={(e) => setSaisie(e.target.value)} />
            <button className="btn btn-primary px-4 d-inline-flex align-items-center gap-2" type="submit"><Icone nom="envoyer" taille={16} /> Envoyer</button>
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
