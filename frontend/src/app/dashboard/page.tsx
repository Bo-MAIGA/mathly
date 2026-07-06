"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Chart from "chart.js/auto";
import { api } from "@/lib/api";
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

interface EntreeClassement {
  nom: string;
  xp_total: number;
  niveau: number;
}

export default function PageDashboard() {
  useExigerConnexion();
  const [donnees, setDonnees] = useState<DonneesAnalytics | null>(null);
  const [classement, setClassement] = useState<EntreeClassement[]>([]);
  const refActivite = useRef<HTMLCanvasElement>(null);
  const refAgents = useRef<HTMLCanvasElement>(null);
  const refModes = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    Promise.all([
      api<DonneesAnalytics>("/api/analytics/moi"),
      api<EntreeClassement[]>("/api/gamification/classement"),
    ]).then(([d, c]) => {
      setDonnees(d);
      setClassement(c);
    });
  }, []);

  useEffect(() => {
    if (!donnees) return;
    const graphes: Chart[] = [];

    if (refActivite.current) {
      graphes.push(new Chart(refActivite.current, {
        type: "line",
        data: {
          labels: donnees.activite_30j.map((a) => a.jour),
          datasets: [{ label: "Messages", data: donnees.activite_30j.map((a) => a.messages),
                       borderColor: "#2e86ab", tension: 0.3, fill: false }],
        },
      }));
    }
    if (refAgents.current) {
      graphes.push(new Chart(refAgents.current, {
        type: "doughnut",
        data: { labels: Object.keys(donnees.par_agent), datasets: [{ data: Object.values(donnees.par_agent) }] },
      }));
    }
    if (refModes.current) {
      graphes.push(new Chart(refModes.current, {
        type: "doughnut",
        data: { labels: Object.keys(donnees.par_mode), datasets: [{ data: Object.values(donnees.par_mode) }] },
      }));
    }
    return () => graphes.forEach((g) => g.destroy());
  }, [donnees]);

  if (!donnees) return null;

  const tuiles: [string, string | number][] = [
    ["XP total", donnees.xp_total],
    ["Niveau", donnees.niveau],
    ["Streak", `${donnees.streak_jours} j 🔥`],
    ["Minutes d'étude", donnees.minutes_etude_total],
  ];

  return (
    <div className="p-4 container">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h3>📊 Mon dashboard</h3>
        <Link href="/chat" className="btn btn-outline-primary btn-sm">← Retour au chat</Link>
      </div>

      <div className="row g-3 mb-4">
        {tuiles.map(([titre, valeur]) => (
          <div className="col-6 col-md-3" key={titre}>
            <div className="card p-3 text-center">
              <div className="fs-3 fw-bold">{valeur}</div>
              <div className="text-muted small">{titre}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-4">
        <div className="col-lg-6"><div className="card p-3"><h6>Activité (30 jours)</h6><canvas ref={refActivite} /></div></div>
        <div className="col-lg-3"><div className="card p-3"><h6>Par agent</h6><canvas ref={refAgents} /></div></div>
        <div className="col-lg-3"><div className="card p-3"><h6>Par mode</h6><canvas ref={refModes} /></div></div>
      </div>

      <div className="card p-3 mt-4">
        <h6>🏆 Classement TOP 10</h6>
        <ol className="mb-0">
          {classement.map((e, i) => (
            <li key={i}>{e.nom} — {e.xp_total} XP (niv. {e.niveau})</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
