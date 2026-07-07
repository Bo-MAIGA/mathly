"use client";

import { useEffect, useState } from "react";
import Icone from "@/components/Icone";
import RenduMaths from "@/components/RenduMaths";
import { api, EtatGamification } from "@/lib/api";

interface CarteErreur {
  id: number;
  question: string;
  bonne_reponse: string;
  ma_reponse: string;
  explication: string | null;
  diagnostic: string | null;
  theme: string;
  repetitions: number;
}

interface ReponseRappel {
  intervalle_jours: number;
  maitrisee: boolean;
  xp_gagne: number;
  gamification: EtatGamification | null;
}

/** Pile du jour du carnet d'erreurs : rappel ACTIF (on repond de tete avant
    de reveler), puis auto-evaluation honnete — exactement le protocole qui
    fait progresser. */
export default function RevisionDuJour() {
  const [pile, setPile] = useState<CarteErreur[]>([]);
  const [revele, setRevele] = useState(false);
  const [faites, setFaites] = useState(0);
  const [xpSession, setXpSession] = useState(0);
  const [maitrisees, setMaitrisees] = useState(0);
  const [charge, setCharge] = useState(false);

  useEffect(() => {
    api<{ erreurs: CarteErreur[] }>("/api/revision/dues")
      .then((r) => { setPile(r.erreurs); setCharge(true); })
      .catch(() => setCharge(true));
  }, []);

  async function repondre(succes: boolean) {
    const carte = pile[0];
    setRevele(false);
    setPile((p) => p.slice(1));
    setFaites((f) => f + 1);
    try {
      const r = await api<ReponseRappel>(`/api/revision/${carte.id}/resultat`, {
        method: "POST", body: JSON.stringify({ succes }),
      });
      if (r.xp_gagne) setXpSession((x) => x + r.xp_gagne);
      if (r.maitrisee) setMaitrisees((m) => m + 1);
    } catch { /* la carte reviendra demain */ }
  }

  if (!charge) return null;
  if (pile.length === 0 && faites === 0) return null;

  // Pile terminee
  if (pile.length === 0) {
    return (
      <div className="alert alert-success d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span>
          <strong>Carnet d&apos;erreurs : pile du jour terminée</strong> — {faites} carte{faites > 1 ? "s" : ""} révisée{faites > 1 ? "s" : ""}
          {maitrisees > 0 && `, ${maitrisees} définitivement maîtrisée${maitrisees > 1 ? "s" : ""}`}.
        </span>
        {xpSession > 0 && <span className="badge text-bg-warning">+{xpSession} XP</span>}
      </div>
    );
  }

  const carte = pile[0];

  return (
    <div className="card p-4 mb-4 carte-revision">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div className="carte-section-titre mb-0 d-flex align-items-center gap-2">
          <Icone nom="rotation" taille={14} /> Carnet d&apos;erreurs — révision du jour
        </div>
        <span className="text-muted small">{pile.length} restante{pile.length > 1 ? "s" : ""}</span>
      </div>

      <div className="mb-1 text-muted small">
        Vous vous étiez trompé sur cette question ({carte.theme}). Répondez de tête, puis vérifiez :
      </div>
      <div className="fs-6 fw-semibold mb-3">
        <RenduMaths texte={carte.question} />
      </div>

      {!revele ? (
        <button className="btn btn-primary align-self-start" onClick={() => setRevele(true)}>
          Révéler la réponse
        </button>
      ) : (
        <>
          <div className="explication-quiz mb-2">
            <span className="fw-semibold">Bonne réponse.</span>{" "}
            <RenduMaths texte={carte.bonne_reponse} />
          </div>
          {carte.diagnostic && (
            <div className="diagnostic-erreur mb-2">
              <span className="fw-semibold">Votre piège habituel.</span>{" "}
              <RenduMaths texte={carte.diagnostic} />
            </div>
          )}
          {carte.explication && (
            <div className="text-muted small mb-3">
              <RenduMaths texte={carte.explication} />
            </div>
          )}
          <div className="d-flex gap-2">
            <button className="btn btn-success" onClick={() => repondre(true)}>
              Je l&apos;avais
            </button>
            <button className="btn btn-outline-danger" onClick={() => repondre(false)}>
              Encore raté — à revoir demain
            </button>
          </div>
          <p className="text-muted small mt-2 mb-0">
            Soyez honnête : c&apos;est votre auto-évaluation qui calibre les prochains rappels.
          </p>
        </>
      )}
    </div>
  );
}
