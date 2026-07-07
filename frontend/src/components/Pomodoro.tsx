"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

const PRESETS: { travail: number; pause: number; libelle: string }[] = [
  { travail: 25, pause: 5, libelle: "25 / 5" },
  { travail: 50, pause: 10, libelle: "50 / 10" },
];

type Phase = "travail" | "pause";

/** Minuteur Pomodoro flottant, accessible depuis toutes les sections.
    Un cycle de travail termine rapporte un bonus d'XP. */
export default function Pomodoro() {
  const [ouvert, setOuvert] = useState(false);
  const [preset, setPreset] = useState(0);
  const [phase, setPhase] = useState<Phase>("travail");
  const [secondes, setSecondes] = useState(PRESETS[0].travail * 60);
  const [actif, setActif] = useState(false);
  const [cyclesTermines, setCyclesTermines] = useState(0);
  const titreInitial = useRef<string>("");

  const total = (phase === "travail" ? PRESETS[preset].travail : PRESETS[preset].pause) * 60;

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
        // Fin de phase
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

  // Compte a rebours dans le titre de l'onglet
  useEffect(() => {
    if (!titreInitial.current) titreInitial.current = document.title;
    if (actif) {
      const mm = String(Math.floor(secondes / 60)).padStart(2, "0");
      const ss = String(secondes % 60).padStart(2, "0");
      document.title = `${phase === "travail" ? "🍅" : "☕"} ${mm}:${ss} — Mathly`;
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

  const mm = String(Math.floor(secondes / 60)).padStart(2, "0");
  const ss = String(secondes % 60).padStart(2, "0");
  const progression = 1 - secondes / total;
  const RAYON = 52;
  const circonference = 2 * Math.PI * RAYON;

  return (
    <div className="pomodoro-conteneur">
      {ouvert && (
        <div className="pomodoro-carte card p-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="fw-bold">
              {phase === "travail" ? "🍅 Concentration" : "☕ Pause"}
            </span>
            <div className="btn-group btn-group-sm">
              {PRESETS.map((p, index) => (
                <button key={p.libelle}
                        className={`btn ${preset === index ? "btn-primary" : "btn-outline-secondary"}`}
                        onClick={() => changerPreset(index)}>
                  {p.libelle}
                </button>
              ))}
            </div>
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
              {actif ? "⏸ Pause" : "▶ Démarrer"}
            </button>
            <button className="btn btn-outline-secondary" title="Réinitialiser"
                    onClick={reinitialiser}>↺</button>
          </div>

          <div className="text-muted small text-center mt-2">
            {cyclesTermines} cycle{cyclesTermines > 1 ? "s" : ""} terminé{cyclesTermines > 1 ? "s" : ""} aujourd&apos;hui
            · +20 XP / cycle
          </div>
        </div>
      )}

      <button className={`pomodoro-bouton ${actif ? "actif" : ""}`}
              title="Minuteur Pomodoro"
              onClick={() => setOuvert((o) => !o)}>
        {actif ? `${mm}:${ss}` : "🍅"}
      </button>
    </div>
  );
}
