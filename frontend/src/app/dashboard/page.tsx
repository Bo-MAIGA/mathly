"use client";

import { useEffect, useRef, useState } from "react";
import Chart from "chart.js/auto";
import AppShell from "@/components/AppShell";
import { api, EntreeClassement, EtatGamification } from "@/lib/api";
import { useExigerConnexion } from "@/lib/auth";

interface DonneesAnalytics {
  activite_30j: { jour: string; messages: number }[];
  par_agent: Record<string, number>;
  par_mode: Record<string, number>;
  minutes_etude_total: number;
  xp_total: number;
  niveau: number;
  streak_jours: number;
}

const COULEURS_GRAPHES = ["#2e86ab", "#f6ae2d", "#33658a", "#86bbd8", "#758e4f", "#f26419"];
const EMOJIS_BADGES: Record<string, string> = {
  premier_pas: "👣", curieux: "🔍", assidu: "📈", marathonien: "🏃",
  streak_3: "🔥", streak_7: "⚡", streak_30: "🌟", niveau_5: "🎖️",
  niveau_10: "👑", calculateur: "🧮", traceur: "📐", archiviste: "📚",
  chercheur: "🔬", polyvalent: "🎯", pedagogue: "🎓", noctambule: "🦉",
};

export default function PageDashboard() {
  useExigerConnexion();
  const [donnees, setDonnees] = useState<DonneesAnalytics | null>(null);
  const [gamification, setGamification] = useState<EtatGamification | null>(null);
  const [classement, setClassement] = useState<EntreeClassement[]>([]);
  const [catalogueBadges, setCatalogueBadges] = useState<Record<string, string>>({});
  const refActivite = useRef<HTMLCanvasElement>(null);
  const refAgents = useRef<HTMLCanvasElement>(null);
  const refModes = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    Promise.all([
      api<DonneesAnalytics>("/api/analytics/moi"),
      api<EtatGamification>("/api/gamification/moi"),
      api<EntreeClassement[]>("/api/gamification/classement"),
      api<Record<string, string>>("/api/gamification/badges"),
    ]).then(([d, g, c, b]) => {
      setDonnees(d);
      setGamification(g);
      setClassement(c);
      setCatalogueBadges(b);
    });
  }, []);

  useEffect(() => {
    if (!donnees) return;
    const graphes: Chart[] = [];

    if (refActivite.current) {
      graphes.push(new Chart(refActivite.current, {
        type: "line",
        data: {
          labels: donnees.activite_30j.map((a) => a.jour.slice(5)),
          datasets: [{
            label: "Messages", data: donnees.activite_30j.map((a) => a.messages),
            borderColor: "#2e86ab", backgroundColor: "rgba(46,134,171,0.12)",
            tension: 0.35, fill: true, pointRadius: 2,
          }],
        },
        options: { plugins: { legend: { display: false } } },
      }));
    }
    const optionsDonut = {
      plugins: { legend: { position: "bottom" as const, labels: { boxWidth: 12, font: { size: 11 } } } },
      cutout: "62%",
    };
    if (refAgents.current) {
      graphes.push(new Chart(refAgents.current, {
        type: "doughnut",
        data: {
          labels: Object.keys(donnees.par_agent),
          datasets: [{ data: Object.values(donnees.par_agent), backgroundColor: COULEURS_GRAPHES }],
        },
        options: optionsDonut,
      }));
    }
    if (refModes.current) {
      graphes.push(new Chart(refModes.current, {
        type: "doughnut",
        data: {
          labels: Object.keys(donnees.par_mode),
          datasets: [{ data: Object.values(donnees.par_mode), backgroundColor: COULEURS_GRAPHES }],
        },
        options: optionsDonut,
      }));
    }
    return () => graphes.forEach((g) => g.destroy());
  }, [donnees]);

  if (!donnees || !gamification) return null;

  const badgesObtenus = new Set(Array.isArray(gamification.badges) ? gamification.badges : []);

  const tuiles: [string, string, string | number][] = [
    ["💬", "Messages (30 j)", donnees.activite_30j.reduce((s, a) => s + a.messages, 0)],
    ["⚡", "XP total", gamification.xp_total],
    ["🔥", "Streak", `${gamification.streak_jours} j`],
    ["🏅", "Badges", `${badgesObtenus.size} / ${Object.keys(catalogueBadges).length || 16}`],
  ];

  return (
    <AppShell>
      <div className="p-4 container" style={{ maxWidth: 1150 }}>
        <h3 className="mb-4 fw-bold">📊 Mon dashboard</h3>

        {/* Carte de niveau + progression */}
        <div className="carte-niveau mb-4">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <div>
              <div className="fs-4 fw-bold">
                Niveau {gamification.niveau} — {gamification.nom_niveau}
              </div>
              <div className="opacity-75 small">
                {gamification.seuil_suivant != null
                  ? `${gamification.xp_total} XP — plus que ${gamification.seuil_suivant - gamification.xp_total} XP pour le niveau ${gamification.niveau + 1}`
                  : `${gamification.xp_total} XP — niveau maximum atteint 👑`}
              </div>
            </div>
            <div className="fs-2 fw-bold">{gamification.progression_pct}%</div>
          </div>
          <div className="progress">
            <div className="progress-bar" style={{ width: `${gamification.progression_pct}%` }} />
          </div>
        </div>

        {/* Tuiles */}
        <div className="row g-3 mb-4">
          {tuiles.map(([icone, titre, valeur]) => (
            <div className="col-6 col-md-3" key={titre}>
              <div className="tuile-stat d-flex align-items-center gap-3">
                <div className="icone">{icone}</div>
                <div>
                  <div className="valeur">{valeur}</div>
                  <div className="text-muted small">{titre}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Graphiques */}
        <div className="row g-4 mb-4">
          <div className="col-lg-6">
            <div className="card p-3 h-100">
              <h6 className="fw-bold mb-3">Activité (30 jours)</h6>
              <canvas ref={refActivite} />
            </div>
          </div>
          <div className="col-lg-3 col-md-6">
            <div className="card p-3 h-100">
              <h6 className="fw-bold mb-3">Par agent</h6>
              <canvas ref={refAgents} />
            </div>
          </div>
          <div className="col-lg-3 col-md-6">
            <div className="card p-3 h-100">
              <h6 className="fw-bold mb-3">Par mode</h6>
              <canvas ref={refModes} />
            </div>
          </div>
        </div>

        <div className="row g-4">
          {/* Classement */}
          <div className="col-lg-6">
            <div className="card p-3 h-100">
              <h6 className="fw-bold mb-3">🏆 Classement TOP 10</h6>
              {classement.map((entree, index) => (
                <div key={index} className={`ligne-classement ${entree.est_moi ? "moi" : ""}`}>
                  {index < 3
                    ? <span className="rang-medaille">{["🥇", "🥈", "🥉"][index]}</span>
                    : <span className="rang-numero">{index + 1}</span>}
                  <span className="avatar-initiales"
                        style={{ background: COULEURS_GRAPHES[index % COULEURS_GRAPHES.length] }}>
                    {initiales(entree.nom)}
                  </span>
                  <div className="flex-grow-1">
                    <div className="fw-semibold">
                      {entree.nom} {entree.est_moi && <span className="badge text-bg-info ms-1">moi</span>}
                    </div>
                    <div className="text-muted small">
                      Niv. {entree.niveau}{entree.nom_niveau ? ` — ${entree.nom_niveau}` : ""}
                    </div>
                  </div>
                  <div className="fw-bold">{entree.xp_total} XP</div>
                </div>
              ))}
              {classement.length === 0 && <p className="text-muted small mb-0">Pas encore de classement.</p>}
            </div>
          </div>

          {/* Badges */}
          <div className="col-lg-6">
            <div className="card p-3 h-100">
              <h6 className="fw-bold mb-3">🏅 Badges ({badgesObtenus.size}/{Object.keys(catalogueBadges).length})</h6>
              <div className="row g-2">
                {Object.entries(catalogueBadges).map(([cle, description]) => (
                  <div className="col-3" key={cle}>
                    <div className={`badge-carte ${badgesObtenus.has(cle) ? "obtenu" : "verrouille"}`}
                         title={description}>
                      <div className="emoji">{EMOJIS_BADGES[cle] ?? "🏅"}</div>
                      <div className="nom text-truncate">{cle.replace(/_/g, " ")}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function initiales(nom: string): string {
  return nom.split(/\s+/).map((m) => m[0]).join("").slice(0, 2).toUpperCase();
}
