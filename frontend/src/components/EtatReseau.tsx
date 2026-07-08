"use client";

import { useEffect, useState } from "react";

/** Bandeau discret qui reflete l'etat de connexion : signale la coupure,
    confirme brievement le retour. Le reste de l'app (api.ts) se charge de
    reprendre automatiquement les requetes interrompues. */
export default function EtatReseau() {
  const [horsLigne, setHorsLigne] = useState(false);
  const [venantDeRevenir, setVenantDeRevenir] = useState(false);

  useEffect(() => {
    setHorsLigne(!navigator.onLine);

    function surHorsLigne() { setHorsLigne(true); setVenantDeRevenir(false); }
    function surEnLigne() {
      setHorsLigne(false);
      setVenantDeRevenir(true);
      setTimeout(() => setVenantDeRevenir(false), 3000);
    }

    window.addEventListener("offline", surHorsLigne);
    window.addEventListener("online", surEnLigne);
    return () => {
      window.removeEventListener("offline", surHorsLigne);
      window.removeEventListener("online", surEnLigne);
    };
  }, []);

  if (!horsLigne && !venantDeRevenir) return null;

  return (
    <div className={`bandeau-reseau ${horsLigne ? "hors-ligne" : "reconnecte"}`}>
      {horsLigne
        ? "Connexion perdue — vos actions reprendront automatiquement dès le retour du réseau."
        : "Connexion rétablie."}
    </div>
  );
}
