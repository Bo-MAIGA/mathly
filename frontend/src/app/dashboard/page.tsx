"use client";

import { useEffect, useRef, useState } from "react";
import Chart from "chart.js/auto";
import AppShell from "@/components/AppShell";
import Icone from "@/components/Icone";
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
const ICONES_BADGES: Record<string, string> = {
  premier_pas: "pas", curieux: "loupe", assidu: "tendance", marathonien: "eclair",
  streak_3: "flamme", streak_7: "eclair", streak_30: "etoile", niveau_5: "medaille",
  niveau_10: "couronne", calculateur: "calculatrice", traceur: "crayon", archiviste: "bibliotheque",
  chercheur: "loupe", polyvalent: "cible", pedagogue: "diplome", noctambule: "lune",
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
            borderColor: "#2e86ab", backgroundColor: "rgba(46,134,171,0.10)",
            tension: 0.35, fill: true, pointRadius: 0, pointHitRadius: 12, borderWidth: 2,
          }],
        },
        options: {
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { maxTicksLimit: 8, font: { size: 11 } } },
            y: { border: { display: false }, ticks: { maxTicksLimit: 5, font: { size: 11 } },
                 grid: { color: "rgba(120,140,160,0.12)" } },
          },
        },
      }));
    }
    const optionsDonut = {
      maintainAspectRatio: false,
      plugins: { legend: { position: "right" as const, labels: { boxWidth: 10, font: { size: 11 } } } },
      cutout: "68%",
    };
    if (refAgents.current) {
      graphes.push(new Chart(refAgents.current, {
        type: "doughnut",
        data: {
          labels: Object.keys(donnees.par_agent),
          datasets: [{ data: Object.values(donnees.par_agent),
                       backgroundColor: COULEURS_GRAPHES, borderWidth: 0 }],
        },
        options: optionsDonut,
      }));
    }
    if (refModes.current) {
      graphes.push(new Chart(refModes.current, {
        type: "doughnut",
        data: {
          labels: Object.keys(donnees.par_mode),
          datasets: [{ data: Object.values(donnees.par_mode),
                       backgroundColor: COULEURS_GRAPHES, borderWidth: 0 }],
        },
        options: optionsDonut,
      }));
    }
    return () => graphes.forEach((g) => g.destroy());
  }, [donnees]);

  if (!donnees || !gamification) return null;

  const badgesObtenus = new Set(Array.isArray(gamification.badges) ? gamification.badges : []);
  const messages30j = donnees.activite_30j.reduce((somme, a) => somme + a.messages, 0);
  const heures = Math.floor(donnees.minutes_etude_total / 60);
  const minutes = donnees.minutes_etude_total % 60;

  return (
    <AppShell>
      <div className="p-4 container-fluid" style={{ maxWidth: 1200 }}>
        <div className="entete-page">
          <h3>Statistiques</h3>
          <p className="sous-titre">Votre activité et votre progression sur les 30 derniers jours.</p>
        </div>

        {/* Rangee KPI */}
        <div className="row g-3 mb-4">
          <div className="col-6 col-lg-3">
            <div className="kpi">
              <div className="libelle">Messages · 30 j</div>
              <div className="valeur">{messages30j}</div>
              <div className="contexte">questions posées à l&apos;IA</div>
            </div>
          </div>
          <div className="col-6 col-lg-3">
            <div className="kpi">
              <div className="libelle">XP total</div>
              <div className="valeur">{gamification.xp_total.toLocaleString("fr-FR")}</div>
              <div className="contexte">{gamification.nom_niveau} · niveau {gamification.niveau}</div>
            </div>
          </div>
          <div className="col-6 col-lg-3">
            <div className="kpi">
              <div className="libelle">Série en cours</div>
              <div className="valeur">{gamification.streak_jours} j</div>
              <div className="contexte">jours consécutifs d&apos;activité</div>
            </div>
          </div>
          <div className="col-6 col-lg-3">
            <div className="kpi">
              <div className="libelle">Temps d&apos;étude</div>
              <div className="valeur">{heures > 0 ? `${heures} h ${minutes} m` : `${minutes} m`}</div>
              <div className="contexte">mesuré, onglet actif</div>
            </div>
          </div>
        </div>

        {/* Activite + progression */}
        <div className="row g-3 mb-4">
          <div className="col-lg-8">
            <div className="card p-3 h-100">
              <div className="carte-section-titre">Activité — messages par jour</div>
              <div style={{ height: 260 }}><canvas ref={refActivite} /></div>
            </div>
          </div>
          <div className="col-lg-4">
            <div className="card p-3 h-100 d-flex flex-column">
              <div className="carte-section-titre">Progression</div>
              <div className="d-flex align-items-baseline justify-content-between mb-1">
                <span className="fw-bold fs-5">Niveau {gamification.niveau}</span>
                <span className="text-muted small">{gamification.nom_niveau}</span>
              </div>
              <div className="progress mb-2" style={{ height: 8 }}>
                <div className="progress-bar"
                     style={{ width: `${gamification.progression_pct}%`, background: "var(--couleur-accent)" }} />
              </div>
              <p className="text-muted small mb-4">
                {gamification.seuil_suivant != null
                  ? `${(gamification.seuil_suivant - gamification.xp_total).toLocaleString("fr-FR")} XP avant le niveau ${gamification.niveau + 1}`
                  : "Niveau maximum atteint"}
              </p>
              <div className="mt-auto">
                <div className="d-flex justify-content-between border-top pt-2 small">
                  <span className="text-muted">Badges obtenus</span>
                  <span className="fw-semibold">{badgesObtenus.size} / {Object.keys(catalogueBadges).length || 16}</span>
                </div>
                <div className="d-flex justify-content-between border-top pt-2 mt-2 small">
                  <span className="text-muted">Prochain palier</span>
                  <span className="fw-semibold">
                    {gamification.seuil_suivant != null
                      ? `${gamification.seuil_suivant.toLocaleString("fr-FR")} XP`
                      : "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Repartitions */}
        <div className="row g-3 mb-4">
          <div className="col-md-6">
            <div className="card p-3">
              <div className="carte-section-titre">Répartition par agent</div>
              <div style={{ height: 190 }}><canvas ref={refAgents} /></div>
            </div>
          </div>
          <div className="col-md-6">
            <div className="card p-3">
              <div className="carte-section-titre">Répartition par mode</div>
              <div style={{ height: 190 }}><canvas ref={refModes} /></div>
            </div>
          </div>
        </div>

        {/* Classement + badges */}
        <div className="row g-3">
          <div className="col-lg-7">
            <div className="card p-3 h-100">
              <div className="carte-section-titre">Classement — top 10</div>
              {classement.map((entree, index) => (
                <div key={index} className={`ligne-classement ${entree.est_moi ? "moi" : ""}`}>
                  {index < 3
                    ? <span className={`rang-medaille ${["or", "argent", "bronze"][index]}`}>
                        <Icone nom="medaille" taille={20} />
                      </span>
                    : <span className="rang-numero">{index + 1}</span>}
                  <span className="avatar-initiales"
                        style={{ background: COULEURS_GRAPHES[index % COULEURS_GRAPHES.length] }}>
                    {initiales(entree.nom)}
                  </span>
                  <div className="flex-grow-1">
                    <div className="fw-semibold">
                      {entree.nom} {entree.est_moi && <span className="badge text-bg-info ms-1">vous</span>}
                    </div>
                    <div className="text-muted small">
                      Niveau {entree.niveau}{entree.nom_niveau ? ` · ${entree.nom_niveau}` : ""}
                    </div>
                  </div>
                  <div className="fw-bold">{entree.xp_total.toLocaleString("fr-FR")} XP</div>
                </div>
              ))}
              {classement.length === 0 && <p className="text-muted small mb-0">Pas encore de classement.</p>}
            </div>
          </div>

          <div className="col-lg-5">
            <div className="card p-3 h-100">
              <div className="carte-section-titre">
                Badges — {badgesObtenus.size} / {Object.keys(catalogueBadges).length}
              </div>
              <div className="row g-2">
                {Object.entries(catalogueBadges).map(([cle, description]) => (
                  <div className="col-3" key={cle}>
                    <div className={`badge-carte ${badgesObtenus.has(cle) ? "obtenu" : "verrouille"}`}
                         title={description}>
                      <div className="emoji"><Icone nom={ICONES_BADGES[cle] ?? "medaille"} taille={22} epaisseur={1.8} /></div>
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
  return nom.split(/\s+/).map((mot) => mot[0]).join("").slice(0, 2).toUpperCase();
}
