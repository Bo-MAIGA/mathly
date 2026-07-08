"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import ClavierMaths from "@/components/ClavierMaths";
import Icone from "@/components/Icone";
import RenduMaths from "@/components/RenduMaths";
import { api, DocumentCours, EtatGamification } from "@/lib/api";
import { useExigerConnexion } from "@/lib/auth";

type Onglet = "resume" | "flashcards" | "quiz" | "devoir";

interface Carte { id: number; recto: string; verso: string }
interface QuestionQuiz {
  id: number;
  question: string;
  options: string[];
  bonne_reponse: string;
  explication: string | null;
}

const ONGLETS: [Onglet, string][] = [
  ["resume", "Résumé"],
  ["flashcards", "Flashcards"],
  ["quiz", "Quiz"],
  ["devoir", "Devoir complet"],
];

export default function PageStudio() {
  useExigerConnexion();

  const [documents, setDocuments] = useState<DocumentCours[]>([]);
  const [docActif, setDocActif] = useState<DocumentCours | null>(null);
  const [onglet, setOnglet] = useState<Onglet>("resume");
  const [gamification, setGamification] = useState<EtatGamification | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const inputFichier = useRef<HTMLInputElement>(null);

  const [resume, setResume] = useState("");
  const [enonceDevoir, setEnonceDevoir] = useState("");
  const [corrigeDevoir, setCorrigeDevoir] = useState("");
  const [cartes, setCartes] = useState<Carte[]>([]);
  const [retournees, setRetournees] = useState<Set<number>>(new Set());
  const [quiz, setQuiz] = useState<QuestionQuiz[]>([]);
  const [reponses, setReponses] = useState<Record<number, string>>({});
  const [corrige, setCorrige] = useState(false);
  const [xpQuiz, setXpQuiz] = useState<number | null>(null);
  const [voirCorrige, setVoirCorrige] = useState(false);
  const [reponsesDevoir, setReponsesDevoir] = useState("");
  const [evaluationDevoir, setEvaluationDevoir] = useState("");
  const [noteDevoir, setNoteDevoir] = useState<number | null>(null);
  const [xpDevoir, setXpDevoir] = useState<number | null>(null);
  const [evaluationEnCours, setEvaluationEnCours] = useState(false);

  useEffect(() => {
    chargerDocuments();
    api<EtatGamification>("/api/gamification/moi").then(setGamification).catch(() => {});
  }, []);

  function chargerDocuments() {
    api<DocumentCours[]>("/api/documents").then(setDocuments).catch(() => {});
  }

  function reinitialiserContenu() {
    setResume(""); setEnonceDevoir(""); setCorrigeDevoir(""); setCartes([]); setQuiz([]);
    setReponses({}); setCorrige(false); setRetournees(new Set()); setErreur("");
    setXpQuiz(null); setVoirCorrige(false);
    setReponsesDevoir(""); setEvaluationDevoir(""); setNoteDevoir(null); setXpDevoir(null);
  }

  async function selectionner(doc: DocumentCours) {
    setDocActif(doc);
    reinitialiserContenu();
    // Recharge flashcards/quiz deja generes pour ce document
    try {
      const [f, q] = await Promise.all([
        api<{ flashcards: Carte[] }>(`/api/studio/${doc.id}/flashcards`),
        api<{ quiz: QuestionQuiz[] }>(`/api/studio/${doc.id}/quiz`),
      ]);
      setCartes(f.flashcards);
      setQuiz(q.quiz);
    } catch { /* pas bloquant */ }
  }

  async function uploader(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0];
    if (!fichier) return;
    setEnCours(true);
    setErreur("");
    try {
      const formData = new FormData();
      formData.append("fichier", fichier);
      const doc = await api<DocumentCours>("/api/documents", { method: "POST", body: formData });
      chargerDocuments();
      selectionner(doc);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
      if (inputFichier.current) inputFichier.current.value = "";
    }
  }

  async function supprimerDocument(doc: DocumentCours) {
    if (!confirm(`Supprimer « ${doc.titre} » ?`)) return;
    await api(`/api/documents/${doc.id}`, { method: "DELETE" });
    if (docActif?.id === doc.id) { setDocActif(null); reinitialiserContenu(); }
    chargerDocuments();
  }

  async function generer(cible: Onglet) {
    if (!docActif) return;
    setEnCours(true);
    setErreur("");
    try {
      if (cible === "resume") {
        const r = await api<{ contenu: string; gamification: EtatGamification }>(
          `/api/studio/${docActif.id}/resume`, { method: "POST" });
        setResume(r.contenu);
        setGamification(r.gamification);
      } else if (cible === "devoir") {
        const r = await api<{ enonce: string; corrige: string; gamification: EtatGamification }>(
          `/api/studio/${docActif.id}/devoir`, { method: "POST" });
        setEnonceDevoir(r.enonce);
        setCorrigeDevoir(r.corrige);
        setVoirCorrige(false);
        setReponsesDevoir("");
        setEvaluationDevoir("");
        setNoteDevoir(null);
        setXpDevoir(null);
        setGamification(r.gamification);
      } else if (cible === "flashcards") {
        const r = await api<{ flashcards: Carte[]; gamification: EtatGamification }>(
          `/api/studio/${docActif.id}/flashcards`, { method: "POST" });
        setCartes(r.flashcards);
        setRetournees(new Set());
        setGamification(r.gamification);
      } else {
        const r = await api<{ quiz: QuestionQuiz[]; gamification: EtatGamification }>(
          `/api/studio/${docActif.id}/quiz`, { method: "POST" });
        setQuiz(r.quiz);
        setReponses({});
        setCorrige(false);
        setGamification(r.gamification);
      }
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  function basculerCarte(id: number) {
    setRetournees((s) => {
      const copie = new Set(s);
      if (copie.has(id)) copie.delete(id); else copie.add(id);
      return copie;
    });
  }

  const score = quiz.filter((q) => reponses[q.id] === q.bonne_reponse).length;
  const nbRepondues = Object.keys(reponses).length;

  /** Correction du quiz : affiche les resultats et credite l'XP au score. */
  async function corrigerQuiz() {
    setCorrige(true);
    if (!docActif) return;
    // Alimente le carnet d'erreurs avec les fautes du quiz
    const fautes = quiz
      .filter((q) => reponses[q.id] !== q.bonne_reponse)
      .map((q) => ({
        question: q.question, bonne_reponse: q.bonne_reponse,
        ma_reponse: reponses[q.id] ?? "(sans réponse)",
        explication: q.explication ?? "", theme: docActif.titre.slice(0, 100),
      }));
    if (fautes.length) {
      api("/api/revision/erreurs", { method: "POST",
        body: JSON.stringify({ erreurs: fautes }) }).catch(() => {});
    }
    try {
      const resultat = await api<{ xp_gagne: number; gamification: EtatGamification }>(
        `/api/studio/${docActif.id}/quiz/score`,
        { method: "POST", body: JSON.stringify({ score, total: quiz.length }) },
      );
      setXpQuiz(resultat.xp_gagne);
      setGamification(resultat.gamification);
    } catch { /* le score reste affiche meme si l'XP echoue */ }
  }

  function refaireQuiz() {
    setReponses({});
    setCorrige(false);
    setXpQuiz(null);
  }

  /** Soumet la copie de l'etudiant : l'IA corrige contre le corrige de
      reference et note sur 20 (XP = note x 2). */
  async function soumettreDevoir() {
    if (!docActif || reponsesDevoir.trim().length < 3) return;
    setEvaluationEnCours(true);
    setErreur("");
    try {
      const resultat = await api<{ evaluation: string; note: number | null;
                                   xp_gagne: number; gamification: EtatGamification }>(
        `/api/studio/${docActif.id}/devoir/evaluer`,
        { method: "POST",
          body: JSON.stringify({ enonce: enonceDevoir, corrige: corrigeDevoir,
                                 reponses: reponsesDevoir }) },
      );
      setEvaluationDevoir(resultat.evaluation);
      setNoteDevoir(resultat.note);
      setXpDevoir(resultat.xp_gagne);
      setGamification(resultat.gamification);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEvaluationEnCours(false);
    }
  }



  return (
    <AppShell>
      <div className="d-flex h-100">
        {/* Colonne sources */}
        <aside className="border-end bg-white p-3 d-flex flex-column" style={{ width: 300, flexShrink: 0 }}>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="mb-0 fw-bold">Sources</h6>
            <button className="btn btn-sm btn-primary" disabled={enCours}
                    onClick={() => inputFichier.current?.click()}>
              + Ajouter
            </button>
            <input ref={inputFichier} type="file" accept=".pdf,.docx,.png,.jpg,.jpeg" hidden onChange={uploader} />
          </div>

          {documents.length === 0 && (
            <p className="small text-muted">
              Ajoutez un PDF, DOCX ou une image de cours pour générer résumés, flashcards, quiz et devoirs.
            </p>
          )}
          <div className="overflow-auto flex-grow-1">
            {documents.map((doc) => (
              <div key={doc.id}
                   className={`d-flex align-items-center rounded p-2 mb-1 ${docActif?.id === doc.id ? "bg-primary-subtle" : "bg-light"}`}
                   style={{ cursor: "pointer" }}
                   onClick={() => selectionner(doc)}>
                <span className="me-2 text-muted d-inline-flex"><Icone nom={doc.est_indexe ? "document" : "horloge"} taille={15} /></span>
                <span className="text-truncate small flex-grow-1" title={doc.nom_fichier}>{doc.titre}</span>
                <button className="btn btn-sm text-muted p-0 ms-1"
                        onClick={(e) => { e.stopPropagation(); supprimerDocument(doc); }}>×</button>
              </div>
            ))}
          </div>

          <div className="d-flex gap-2 mt-3 small">
            <span className="badge text-bg-primary">{gamification?.xp_total ?? 0} XP</span>
            <span className="badge text-bg-secondary">Niv. {gamification?.niveau ?? 1}</span>
          </div>
        </aside>

        {/* Zone de travail */}
        <main className="flex-grow-1 p-4 overflow-auto">
          {!docActif ? (
            <div className="accueil-section">
              <div className="accueil-section-icone"><Icone nom="livre" taille={26} epaisseur={1.6} /></div>
              <h2 className="accueil-section-titre">Travaillez vos<br />propres sources</h2>
              <p className="accueil-section-texte">
                Ajoutez un PDF, un DOCX ou une photo de cours : Mathly en tire un résumé,
                des flashcards, un quiz noté et un devoir complet avec correction.
              </p>
              {documents.length === 0 && (
                <button className="btn btn-primary" disabled={enCours}
                        onClick={() => inputFichier.current?.click()}>
                  Ajouter votre première source
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
                <h5 className="mb-0 text-truncate">{docActif.titre}</h5>
                <ul className="nav nav-pills">
                  {ONGLETS.map(([valeur, libelle]) => (
                    <li className="nav-item" key={valeur}>
                      <button className={`nav-link py-1 px-3 ${onglet === valeur ? "active" : ""}`}
                              onClick={() => setOnglet(valeur)}>
                        {libelle}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {erreur && <div className="alert alert-danger">{erreur}</div>}

              <button className="btn btn-primary mb-3" disabled={enCours} onClick={() => generer(onglet)}>
                {enCours ? (
                  <><span className="spinner-border spinner-border-sm me-2" />Génération en cours…</>
                ) : (
                  <>Générer {ONGLETS.find(([v]) => v === onglet)?.[1]}
                    <span className="badge text-bg-light ms-2">
                      +{{ resume: 10, flashcards: 15, quiz: 15, devoir: 25 }[onglet]} XP
                    </span></>
                )}
              </button>
              {enCours && (
                <p className="text-muted small">
                  L&apos;IA lit le document et rédige — cela peut prendre 30 à 60 secondes.
                </p>
              )}

              {onglet === "resume" && resume && (
                <div className="card p-4"><RenduMaths texte={resume} /></div>
              )}

              {onglet === "devoir" && enonceDevoir && (
                <div className="zone-impression">
                  <div className="d-flex gap-2 mb-3 flex-wrap">
                    {corrigeDevoir && (
                      <button className="btn btn-outline-secondary btn-sm"
                              onClick={() => setVoirCorrige((v) => !v)}>
                        {voirCorrige ? "Masquer le corrigé (mode examen)" : "Afficher le corrigé"}
                      </button>
                    )}
                    <button className="btn btn-outline-secondary btn-sm"
                            onClick={() => window.print()}>
                      Imprimer / Exporter en PDF
                    </button>
                  </div>
                  <div className="card p-4 mb-3">
                    <div className="carte-section-titre">Énoncé</div>
                    <RenduMaths texte={enonceDevoir} />
                  </div>

                  {/* Zone de composition : l'etudiant teste le devoir */}
                  {!evaluationDevoir && (
                    <div className="card p-4 mb-3">
                      <div className="carte-section-titre">Composez votre copie</div>
                      <ClavierMaths valeur={reponsesDevoir}
                                    surChangement={setReponsesDevoir}
                                    disabled={evaluationEnCours}
                                    placeholder={"Exercice 1 :\nVotre raisonnement et vos résultats — utilisez le clavier ci-dessus pour les formules.\n\nExercice 2 :\n…"} />
                      <div className="mb-3" />
                      <div className="d-flex align-items-center gap-3 flex-wrap">
                        <button className="btn btn-primary"
                                disabled={evaluationEnCours || reponsesDevoir.trim().length < 3}
                                onClick={soumettreDevoir}>
                          {evaluationEnCours
                            ? <><span className="spinner-border spinner-border-sm me-2" />Correction de votre copie…</>
                            : "Soumettre pour correction"}
                        </button>
                        <span className="text-muted small">
                          Notée sur 20 par l&apos;IA · XP = note × 2
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Copie corrigee */}
                  {evaluationDevoir && (
                    <div className="card p-4 mb-3 bordure-corrige">
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                        <div className="carte-section-titre mb-0">Correction de votre copie</div>
                        <div className="d-flex align-items-center gap-2">
                          {noteDevoir != null && (
                            <span className={`badge fs-6 ${noteDevoir >= 10 ? "text-bg-success" : "text-bg-danger"}`}>
                              {noteDevoir} / 20
                            </span>
                          )}
                          {xpDevoir != null && <span className="badge text-bg-warning">+{xpDevoir} XP</span>}
                        </div>
                      </div>
                      <RenduMaths texte={evaluationDevoir} />
                      <div className="mt-3">
                        <button className="btn btn-outline-secondary btn-sm"
                                onClick={() => { setEvaluationDevoir(""); setNoteDevoir(null); setXpDevoir(null); }}>
                          Recomposer une copie
                        </button>
                      </div>
                    </div>
                  )}

                  {corrigeDevoir && voirCorrige && (
                    <div className="card p-4 bordure-corrige">
                      <div className="carte-section-titre">Corrigé</div>
                      <RenduMaths texte={corrigeDevoir} />
                    </div>
                  )}
                  {corrigeDevoir && !voirCorrige && (
                    <p className="text-muted small">
                      Le corrigé de référence est masqué : composez d&apos;abord votre copie,
                      soumettez-la, puis comparez avec le corrigé.
                    </p>
                  )}
                </div>
              )}

              {onglet === "flashcards" && cartes.length > 0 && (
                <div className="row g-3">
                  {cartes.map((carte) => (
                    <div className="col-md-6 col-lg-4" key={carte.id}>
                      <div className={`flashcard3d ${retournees.has(carte.id) ? "retournee" : ""}`}
                           onClick={() => basculerCarte(carte.id)}>
                        <div className="flashcard3d-interieur">
                          <div className="flashcard3d-face avant">
                            <RenduMaths texte={carte.recto} />
                          </div>
                          <div className="flashcard3d-face arriere">
                            <RenduMaths texte={carte.verso} />
                          </div>
                        </div>
                      </div>
                      <p className="text-center text-muted small mt-1 mb-0">
                        {retournees.has(carte.id) ? "Réponse — cliquer pour revenir" : "Cliquer pour révéler"}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {onglet === "quiz" && quiz.length > 0 && (
                <div style={{ maxWidth: 760 }}>
                  {/* Barre de progression du quiz */}
                  {!corrige && (
                    <div className="d-flex align-items-center gap-3 mb-3">
                      <div className="progress flex-grow-1" style={{ height: 6 }}>
                        <div className="progress-bar"
                             style={{ width: `${(nbRepondues / quiz.length) * 100}%`,
                                      background: "var(--couleur-accent)" }} />
                      </div>
                      <span className="text-muted small text-nowrap">
                        {nbRepondues} / {quiz.length} répondues
                      </span>
                    </div>
                  )}

                  {corrige && (
                    <div className={`alert ${score === quiz.length ? "alert-success" : "alert-info"} d-flex justify-content-between align-items-center flex-wrap gap-2`}>
                      <div>
                        <strong>Score : {score} / {quiz.length}</strong>
                        {score === quiz.length && " — Sans faute, félicitations."}
                        {xpQuiz != null && <span className="ms-2 badge text-bg-warning">+{xpQuiz} XP</span>}
                      </div>
                      <div className="d-flex gap-2">
                        <button className="btn btn-sm btn-outline-secondary" onClick={refaireQuiz}>
                          Refaire ce quiz
                        </button>
                        <button className="btn btn-sm btn-primary" disabled={enCours}
                                onClick={() => generer("quiz")}>
                          Nouvelles questions
                        </button>
                      </div>
                    </div>
                  )}

                  {quiz.map((q, index) => (
                    <div className="card p-3 mb-3" key={q.id}>
                      <div className="fw-semibold mb-2 d-flex gap-2">
                        <span className="numero-question">{index + 1}</span>
                        <RenduMaths texte={q.question} />
                      </div>
                      {q.options.map((option) => {
                        const choisie = reponses[q.id] === option;
                        let classe = "option-quiz btn btn-outline-secondary d-block w-100 text-start mb-1";
                        if (corrige) {
                          if (option === q.bonne_reponse) classe += " correcte";
                          else if (choisie) classe += " incorrecte";
                        } else if (choisie) {
                          classe += " active";
                        }
                        return (
                          <button key={option} className={classe} disabled={corrige}
                                  onClick={() => setReponses((r) => ({ ...r, [q.id]: option }))}>
                            <RenduMaths texte={option} />
                          </button>
                        );
                      })}
                      {corrige && q.explication && (
                        <div className="explication-quiz mt-2">
                          <span className="fw-semibold">Explication.</span>{" "}
                          <RenduMaths texte={q.explication} />
                        </div>
                      )}
                    </div>
                  ))}

                  {!corrige && (
                    <button className="btn btn-primary"
                            disabled={nbRepondues < quiz.length}
                            onClick={corrigerQuiz}>
                      {nbRepondues < quiz.length
                        ? `Répondez aux ${quiz.length - nbRepondues} questions restantes`
                        : "Corriger le quiz"}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </AppShell>
  );
}
