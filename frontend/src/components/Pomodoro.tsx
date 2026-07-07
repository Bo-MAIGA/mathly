"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Icone from "@/components/Icone";
import { api } from "@/lib/api";

const PRESETS: { travail: number; pause: number; libelle: string }[] = [
  { travail: 25, pause: 5, libelle: "25 / 5" },
  { travail: 50, pause: 10, libelle: "50 / 10" },
];

type Phase = "travail" | "pause";
type Position = { x: number; y: number };

/** Minuteur Pomodoro : bouton integre au rail de navigation, panneau
    flottant deplaçable (position memorisee). Un cycle termine = +20 XP. */
export default function Pomodoro() {
  const [ouvert, setOuvert] = useState(false);
  const [preset, setPreset] = useState(0);
  const [phase, setPhase] = useState<Phase>("travail");
  const [secondes, setSecondes] = useState(PRESETS[0].travail * 60);
  const [actif, setActif] = useState(false);
  const [cyclesTermines, setCyclesTermines] = useState(0);
  const [position, setPosition] = useState<Position | null>(null);
  const glisser = useRef<{ dx: number; dy: number } | null>(null);
  const panneauRef = useRef<HTMLDivElement>(null);
  const titreInitial = useRef<string>("");

  const total = (phase === "travail" ? PRESETS[preset].travail : PRESETS[preset].pause) * 60;

  useEffect(() => {
    const sauvegarde = localStorage.getItem("mathly_pomodoro_pos");
    if (sauvegarde) {
      try { setPosition(JSON.parse(sauvegarde)); } catch { /* position corrompue */ }
    }
  }, []);

  const bip = useCallback((frequence: number) => {
    try {
      const contexte = new (window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const oscillateur = contexte.createOscillator();
      const gain = contexte.createGain();
      oscillateur.connect(gain);
      gain.connect(contexte.destination);
      oscillateur.frequency.value = frequence;
      gain.gain.setValueAtTime(0.25, contexte.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, contexte.currentTime + 0.6);
      oscillateur.start();
      oscillateur.stop(contexte.currentTime + 0.6);
    } catch { /* audio non disponible */ }
  }, []);

  useEffect(() => {
    if (!actif) return;
    const minuteur = setInterval(() => {
      setSecondes((s) => {
        if (s > 1) return s - 1;
        if (phase === "travail") {
          bip(880);
          api("/api/analytics/pomodoro", {
            method: "POST",
            body: JSON.stringify({ minutes: PRESETS[preset].travail }),
          }).catch(() => {});
          setCyclesTermines((c) => c + 1);
          setPhase("pause");
          return PRESETS[preset].pause * 60;
        }
        bip(660);
        setPhase("travail");
        setActif(false);
        return PRESETS[preset].travail * 60;
      });
    }, 1000);
    return () => clearInterval(minuteur);
  }, [actif, phase, preset, bip]);

  useEffect(() => {
    if (!titreInitial.current) titreInitial.current = document.title;
    if (actif) {
      const mm = String(Math.floor(secondes / 60)).padStart(2, "0");
      const ss = String(secondes % 60).padStart(2, "0");
      document.title = `${phase === "travail" ? "[Focus]" : "[Pause]"} ${mm}:${ss} — Mathly`;
    } else {
      document.title = titreInitial.current;
    }
  }, [actif, secondes, phase]);

  function reinitialiser() {
    setActif(false);
    setPhase("travail");
    setSecondes(PRESETS[preset].travail * 60);
  }

  function changerPreset(index: number) {
    setPreset(index);
    setActif(false);
    setPhase("travail");
    setSecondes(PRESETS[index].travail * 60);
  }

  // --- Deplacement du panneau (pointer events + capture) ---
  function debutGlisser(evenement: React.PointerEvent) {
    const rect = panneauRef.current?.getBoundingClientRect();
    if (!rect) return;
    glisser.current = { dx: evenement.clientX - rect.left, dy: evenement.clientY - rect.top };
    (evenement.target as Element).setPointerCapture(evenement.pointerId);
  }

  function pendantGlisser(evenement: React.PointerEvent) {
    if (!glisser.current) return;
    const largeur = panneauRef.current?.offsetWidth ?? 280;
    const hauteur = panneauRef.current?.offsetHeight ?? 320;
    setPosition({
      x: Math.min(Math.max(8, evenement.clientX - glisser.current.dx), window.innerWidth - largeur - 8),
      y: Math.min(Math.max(8, evenement.clientY - glisser.current.dy), window.innerHeight - hauteur - 8),
    });
  }

  function finGlisser() {
    if (glisser.current && position) {
      localStorage.setItem("mathly_pomodoro_pos", JSON.stringify(position));
    }
    glisser.current = null;
  }

  const mm = String(Math.floor(secondes / 60)).padStart(2, "0");
  const ss = String(secondes % 60).padStart(2, "0");
  const progression = 1 - secondes / total;
  const RAYON = 52;
  const circonference = 2 * Math.PI * RAYON;

  const stylePanneau: React.CSSProperties = position
    ? { left: position.x, top: position.y }
    : { left: 90, bottom: 20 };

  return (
    <>
      <button
        className={`nav-rail-lien pomodoro-rail border-0 ${actif ? "encours" : ""} ${ouvert ? "actif" : ""}`}
        title="Minuteur Pomodoro"
        onClick={() => setOuvert((o) => !o)}>
        <Icone nom="minuteur" taille={19} className="nav-rail-icone" />
        <span className="nav-rail-libelle">{actif ? `${mm}:${ss}` : "Focus"}</span>
      </button>

      {ouvert && (
        <div ref={panneauRef} className="pomodoro-panneau card" style={stylePanneau}>
          <div className="pomodoro-poignee"
               onPointerDown={debutGlisser}
               onPointerMove={pendantGlisser}
               onPointerUp={finGlisser}>
            <span>{phase === "travail" ? "Concentration" : "Pause"}</span>
            <span className="indice-glisser" title="Glisser pour déplacer">
              <Icone nom="poignee" taille={16} />
            </span>
            <button className="btn-close" style={{ fontSize: "0.65rem" }}
                    onClick={() => setOuvert(false)} />
          </div>

          <div className="p-3">
            <div className="btn-group btn-group-sm w-100 mb-2">
              {PRESETS.map((p, index) => (
                <button key={p.libelle}
                        className={`btn ${preset === index ? "btn-primary" : "btn-outline-secondary"}`}
                        onClick={() => changerPreset(index)}>
                  {p.libelle}
                </button>
              ))}
            </div>

            <div className="text-center my-2 position-relative">
              <svg width="130" height="130" viewBox="0 0 130 130">
                <circle cx="65" cy="65" r={RAYON} fill="none" strokeWidth="8"
                        className="pomodoro-anneau-fond" />
                <circle cx="65" cy="65" r={RAYON} fill="none" strokeWidth="8"
                        strokeLinecap="round"
                        className={`pomodoro-anneau ${phase}`}
                        strokeDasharray={circonference}
                        strokeDashoffset={circonference * (1 - progression)}
                        transform="rotate(-90 65 65)" />
              </svg>
              <div className="pomodoro-temps">{mm}:{ss}</div>
            </div>

            <div className="d-flex gap-2">
              <button className="btn btn-primary flex-grow-1"
                      onClick={() => setActif((a) => !a)}>
                {actif ? "Pause" : "Démarrer"}
              </button>
              <button className="btn btn-outline-secondary" title="Réinitialiser"
                      onClick={reinitialiser}><Icone nom="rotation" taille={16} /></button>
            </div>

            <div className="text-muted small text-center mt-2">
              {cyclesTermines} cycle{cyclesTermines > 1 ? "s" : ""} · +20 XP / cycle
            </div>
          </div>
        </div>
      )}
    </>
  );
}
