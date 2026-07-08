"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import Icone from "@/components/Icone";
import RenduMaths from "@/components/RenduMaths";
import RevisionDuJour from "@/components/RevisionDuJour";
import { api, EtatGamification } from "@/lib/api";
import { useExigerConnexion } from "@/lib/auth";

interface QuestionCoach {
  theme?: string;
  question: string;
  options: string[];
  bonne_reponse: string;
  explication: string;
}

interface JourPlan {
  jour: number;
  theme: string;
  objectif: string;
  exercices: string;
}

interface EtatCoach {
  objectif: string;
  plan: JourPlan[];
  joursTermines: number[];
  dateDebut: string;
}

const CLE_STOCKAGE = "mathly_coach";

export default function PageCoach() {
  useExigerConnexion();

  const [etat, setEtat] = useState<EtatCoach | null>(null);
  const [charge, setCharge] = useState(false);

  // Diagnostic
  const [objectif, setObjectif] = useState("Concours d'entrée en école d'ingénieur");
  const [joursDisponibles, setJoursDisponibles] = useState(30);
  const [heuresParJour, setHeuresParJour] = useState(3);
  const [questionsDiag, setQuestionsDiag] = useState<QuestionCoach[]>([]);
  const [reponsesDiag, setReponsesDiag] = useState<Record<number, string>>({});

  // Seance du jour
  const [seance, setSeance] = useState<QuestionCoach[]>([]);
  const [reponsesSeance, setReponsesSeance] = useState<Record<number, string>>({});
  const [seanceCorrigee, setSeanceCorrigee] = useState(false);
  const [xpSeance, setXpSeance] = useState<number | null>(null);
  const [jourActif, setJourActif] = useState<JourPlan | null>(null);

  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    const sauvegarde = localStorage.getItem(CLE_STOCKAGE);
    if (sauvegarde) {
      try { setEtat(JSON.parse(sauvegarde)); } catch { /* etat corrompu */ }
    }
    setCharge(true);
  }, []);

  function sauvegarder(nouvelEtat: EtatCoach | null) {
    setEtat(nouvelEtat);
    if (nouvelEtat) localStorage.setItem(CLE_STOCKAGE, JSON.stringify(nouvelEtat));
    else localStorage.removeItem(CLE_STOCKAGE);
  }

  async function lancerDiagnostic() {
    setEnCours(true);
    setErreur("");
    try {
      const r = await api<{ questions: QuestionCoach[] }>("/api/coach/diagnostic", {
        method: "POST", body: JSON.stringify({ objectif }),
      });
      setQuestionsDiag(r.questions);
      setReponsesDiag({});
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  async function construirePlan() {
    setEnCours(true);
    setErreur("");
    // Agrege les scores par theme : theme -> [bonnes, total]
    const scores: Record<string, [number, number]> = {};
    questionsDiag.forEach((q, index) => {
      const theme = q.theme || "general";
      const [bonnes, total] = scores[theme] ?? [0, 0];
      scores[theme] = [bonnes + (reponsesDiag[index] === q.bonne_reponse ? 1 : 0), total + 1];
    });
    try {
      const r = await api<{ plan: JourPlan[]; gamification: EtatGamification }>("/api/coach/plan", {
        method: "POST",
        body: JSON.stringify({
          objectif, jours_disponibles: joursDisponibles,
          heures_par_jour: heuresParJour, scores_par_theme: scores,
        }),
      });
      sauvegarder({ objectif, plan: r.plan, joursTermines: [],
                    dateDebut: new Date().toISOString().slice(0, 10) });
      setQuestionsDiag([]);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  async function lancerSeance(jour: JourPlan) {
    setEnCours(true);
    setErreur("");
    setJourActif(jour);
    setSeance([]);
    setSeanceCorrigee(false);
    setXpSeance(null);
    try {
      const r = await api<{ questions: QuestionCoach[] }>("/api/coach/seance", {
        method: "POST",
        body: JSON.stringify({ theme: jour.theme, objectif_du_jour: jour.objectif }),
      });
      setSeance(r.questions);
      setReponsesSeance({});
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  const scoreSeance = seance.filter((q, i) => reponsesSeance[i] === q.bonne_reponse).length;

  async function corrigerSeance() {
    setSeanceCorrigee(true);
    // Alimente le carnet d'erreurs avec les fautes de la seance
    const fautes = seance
      .filter((q, i) => reponsesSeance[i] !== q.bonne_reponse)
      .map((q, ) => ({
        question: q.question, bonne_reponse: q.bonne_reponse,
        ma_reponse: reponsesSeance[seance.indexOf(q)] ?? "(sans réponse)",
        explication: q.explication ?? "", theme: jourActif?.theme ?? "coach",
      }));
    if (fautes.length) {
      api("/api/revision/erreurs", { method: "POST",
        body: JSON.stringify({ erreurs: fautes }) }).catch(() => {});
    }
    try {
      const r = await api<{ xp_gagne: number; gamification: EtatGamification }>(
        "/api/coach/seance/score",
        { method: "POST", body: JSON.stringify({ score: scoreSeance, total: seance.length }) },
      );
      setXpSeance(r.xp_gagne);
    } catch { /* le score local reste affiche */ }
    if (etat && jourActif && !etat.joursTermines.includes(jourActif.jour)) {
      sauvegarder({ ...etat, joursTermines: [...etat.joursTermines, jourActif.jour] });
    }
  }

  if (!charge) return null;

  const nbRepDiag = Object.keys(reponsesDiag).length;
  const progression = etat ? Math.round((etat.joursTermines.length / etat.plan.length) * 100) : 0;

  return (
    <AppShell>
      <div className="p-4 container" style={{ maxWidth: 980 }}>
        <div className="entete-page d-flex justify-content-between align-items-start flex-wrap gap-2">
          <div>
            <h3>Coach Concours</h3>
            <p className="sous-titre">
              Diagnostic → plan personnalisé → une séance ciblée par jour. Chaque heure compte.
            </p>
          </div>
          {etat && (
            <button className="btn btn-outline-secondary btn-sm"
                    onClick={() => { if (confirm("Abandonner ce plan et recommencer un diagnostic ?")) sauvegarder(null); }}>
              Nouveau diagnostic
            </button>
          )}
        </div>

        {erreur && <div className="alert alert-danger">{erreur}</div>}

        {!jourActif && <RevisionDuJour />}

        {/* ===== Etape 1 : pas de plan -> diagnostic ===== */}
        {!etat && questionsDiag.length === 0 && (
          <div className="accueil-section accueil-section-compact">
            <div className="accueil-section-icone"><Icone nom="cible" taille={26} epaisseur={1.6} /></div>
            <h2 className="accueil-section-titre">Où en êtes-vous<br />vraiment&nbsp;?</h2>
            <p className="accueil-section-texte">
              16 questions couvrant les 8 grands thèmes du concours. Répondez honnêtement,
              sans aide : votre plan sera construit sur vos vraies lacunes, pas sur des suppositions.
            </p>
          </div>
        )}

        {!etat && questionsDiag.length === 0 && (
          <div className="card p-4 mx-auto" style={{ maxWidth: 640 }}>
            <label className="form-label small fw-semibold">Votre objectif</label>
            <input className="form-control mb-3" value={objectif}
                   onChange={(e) => setObjectif(e.target.value)} />
            <div className="row g-3 mb-3">
              <div className="col-6">
                <label className="form-label small fw-semibold">Jours disponibles</label>
                <input type="number" className="form-control" min={7} max={90}
                       value={joursDisponibles}
                       onChange={(e) => setJoursDisponibles(Number(e.target.value))} />
              </div>
              <div className="col-6">
                <label className="form-label small fw-semibold">Heures / jour</label>
                <input type="number" className="form-control" min={1} max={10}
                       value={heuresParJour}
                       onChange={(e) => setHeuresParJour(Number(e.target.value))} />
              </div>
            </div>
            <button className="btn btn-primary" disabled={enCours} onClick={lancerDiagnostic}>
              {enCours ? <><span className="spinner-border spinner-border-sm me-2" />Préparation du diagnostic…</>
                       : "Commencer le diagnostic"}
            </button>
          </div>
        )}

        {/* ===== Diagnostic en cours ===== */}
        {!etat && questionsDiag.length > 0 && (
          <div style={{ maxWidth: 760 }}>
            <div className="d-flex align-items-center gap-3 mb-3">
              <div className="progress flex-grow-1" style={{ height: 6 }}>
                <div className="progress-bar" style={{ width: `${(nbRepDiag / questionsDiag.length) * 100}%` }} />
              </div>
              <span className="text-muted small">{nbRepDiag} / {questionsDiag.length}</span>
            </div>
            {questionsDiag.map((q, index) => (
              <div className="card p-3 mb-3" key={index}>
                <div className="d-flex justify-content-between gap-2 mb-2">
                  <div className="fw-semibold d-flex gap-2">
                    <span className="numero-question">{index + 1}</span>
                    <RenduMaths texte={q.question} />
                  </div>
                  {q.theme && <span className="badge text-bg-light border align-self-start">{q.theme}</span>}
                </div>
                {q.options.map((option) => (
                  <button key={option}
                          className={`option-quiz btn btn-outline-secondary d-block w-100 text-start mb-1 ${reponsesDiag[index] === option ? "active" : ""}`}
                          onClick={() => setReponsesDiag((r) => ({ ...r, [index]: option }))}>
                    <RenduMaths texte={option} />
                  </button>
                ))}
              </div>
            ))}
            <button className="btn btn-primary" disabled={enCours || nbRepDiag < questionsDiag.length}
                    onClick={construirePlan}>
              {enCours ? <><span className="spinner-border spinner-border-sm me-2" />Construction de votre plan…</>
                : nbRepDiag < questionsDiag.length
                  ? `Répondez aux ${questionsDiag.length - nbRepDiag} questions restantes`
                  : "Construire mon plan personnalisé"}
            </button>
          </div>
        )}

        {/* ===== Etape 2 : le plan ===== */}
        {etat && !jourActif && (
          <>
            <div className="card p-3 mb-4">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                <span className="fw-semibold">{etat.objectif}</span>
                <span className="text-muted small">
                  {etat.joursTermines.length} / {etat.plan.length} séances terminées
                </span>
              </div>
              <div className="progress" style={{ height: 8 }}>
                <div className="progress-bar" style={{ width: `${progression}%`, background: "var(--couleur-succes)" }} />
              </div>
            </div>
            <div className="row g-2">
              {etat.plan.map((jour) => {
                const termine = etat.joursTermines.includes(jour.jour);
                return (
                  <div className="col-md-6 col-lg-4" key={jour.jour}>
                    <button className={`jour-plan ${termine ? "termine" : ""}`}
                            onClick={() => lancerSeance(jour)} disabled={enCours}>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <span className="fw-bold">Jour {jour.jour}</span>
                        {termine
                          ? <span className="text-success d-inline-flex"><Icone nom="coche" taille={16} /></span>
                          : <span className="badge text-bg-light border">{jour.theme}</span>}
                      </div>
                      <div className="small text-muted texte-2-lignes">{jour.objectif}</div>
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ===== Etape 3 : seance du jour ===== */}
        {etat && jourActif && (
          <div style={{ maxWidth: 760 }}>
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <div>
                <span className="fw-bold">Jour {jourActif.jour} — {jourActif.theme}</span>
                <div className="text-muted small">{jourActif.objectif}</div>
              </div>
              <button className="btn btn-outline-secondary btn-sm" onClick={() => setJourActif(null)}>
                ← Retour au plan
              </button>
            </div>

            {enCours && (
              <div className="card p-4 text-center text-muted">
                <span className="spinner-border spinner-border-sm me-2" />
                Préparation de votre séance…
              </div>
            )}

            {!enCours && seance.length > 0 && (
              <>
                {seanceCorrigee && (
                  <div className={`alert ${scoreSeance === seance.length ? "alert-success" : "alert-info"} d-flex justify-content-between align-items-center flex-wrap gap-2`}>
                    <strong>Score : {scoreSeance} / {seance.length}
                      {scoreSeance === seance.length && " — Parfait."}</strong>
                    <span>
                      {xpSeance != null && <span className="badge text-bg-warning me-2">+{xpSeance} XP</span>}
                      <button className="btn btn-sm btn-primary" onClick={() => lancerSeance(jourActif)}>
                        Nouvelle série
                      </button>
                    </span>
                  </div>
                )}
                {seance.map((q, index) => (
                  <div className="card p-3 mb-3" key={index}>
                    <div className="fw-semibold mb-2 d-flex gap-2">
                      <span className="numero-question">{index + 1}</span>
                      <RenduMaths texte={q.question} />
                    </div>
                    {q.options.map((option) => {
                      const choisie = reponsesSeance[index] === option;
                      let classe = "option-quiz btn btn-outline-secondary d-block w-100 text-start mb-1";
                      if (seanceCorrigee) {
                        if (option === q.bonne_reponse) classe += " correcte";
                        else if (choisie) classe += " incorrecte";
                      } else if (choisie) classe += " active";
                      return (
                        <button key={option} className={classe} disabled={seanceCorrigee}
                                onClick={() => setReponsesSeance((r) => ({ ...r, [index]: option }))}>
                          <RenduMaths texte={option} />
                        </button>
                      );
                    })}
                    {seanceCorrigee && q.explication && (
                      <div className="explication-quiz mt-2">
                        <span className="fw-semibold">Solution.</span>{" "}
                        <RenduMaths texte={q.explication} />
                      </div>
                    )}
                  </div>
                ))}
                {!seanceCorrigee && (
                  <button className="btn btn-primary"
                          disabled={Object.keys(reponsesSeance).length < seance.length}
                          onClick={corrigerSeance}>
                    {Object.keys(reponsesSeance).length < seance.length
                      ? `Répondez aux ${seance.length - Object.keys(reponsesSeance).length} questions restantes`
                      : "Corriger la séance"}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
