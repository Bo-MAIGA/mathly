// Client API Mathly — appels REST + streaming SSE
// Appel direct au backend (pas de proxy Next.js) pour ne pas retarder/bufferiser le streaming SSE.
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export interface Utilisateur {
  id: number;
  nom: string;
  email: string;
  niveau_scolaire: string;
  avatar_url: string | null;
  date_creation: string;
  est_admin: boolean;
  est_actif: boolean;
}

export interface DocumentCours {
  id: number;
  titre: string;
  nom_fichier: string;
  nb_chunks: number;
  est_indexe: boolean;
  date_creation: string;
}

export interface Chat {
  id: number;
  titre: string;
  mode_pedagogique: string;
  agent_specialise: string;
  est_archive: boolean;
  date_creation: string;
}

export interface Message {
  id: number;
  role: "user" | "assistant";
  contenu: string;
  graphe_base64: string | null;
  modele_utilise: string | null;
  date_creation: string;
}

export interface EtatGamification {
  xp_total: number;
  niveau: number;
  nom_niveau?: string;
  streak_jours: number;
  badges?: string[] | string;
  seuil_actuel?: number;
  seuil_suivant?: number | null;
  progression_pct?: number;
  nouveaux_badges?: string[];
}

export interface EntreeClassement {
  nom: string;
  xp_total: number;
  niveau: number;
  nom_niveau?: string;
  streak_jours?: number;
  est_moi?: boolean;
}

class ApiError extends Error {}

function token(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("mathly_token");
}

function entetes(json = true): HeadersInit {
  const h: Record<string, string> = {};
  const t = token();
  if (t) h["Authorization"] = `Bearer ${t}`;
  if (json) h["Content-Type"] = "application/json";
  return h;
}

const MESSAGE_BACKEND_INJOIGNABLE =
  `Impossible de contacter le serveur (${API_BASE}). ` +
  "Vérifiez que le backend est démarré : uvicorn main:app --reload";

/** true si le navigateur sait avec certitude qu'il est hors ligne. */
function estHorsLigne(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Se resout des que la connexion revient (immediatement si deja en ligne). */
function attendreReconnexion(): Promise<void> {
  if (typeof window === "undefined" || navigator.onLine) return Promise.resolve();
  return new Promise((resoudre) => {
    const surReconnexion = () => {
      window.removeEventListener("online", surReconnexion);
      resoudre();
    };
    window.addEventListener("online", surReconnexion);
  });
}

export async function api<T>(chemin: string, options: RequestInit = {}): Promise<T> {
  const estFormData = options.body instanceof FormData;
  let reponse: Response;
  try {
    reponse = await fetch(`${API_BASE}${chemin}`, {
      ...options,
      headers: { ...entetes(!estFormData), ...(options.headers || {}) },
    });
  } catch {
    // Coupure reseau (pas une erreur HTTP) : on attend la reconnexion et on
    // reessaie automatiquement, plutot que d'echouer definitivement.
    if (estHorsLigne()) {
      await attendreReconnexion();
      return api<T>(chemin, options);
    }
    throw new ApiError(MESSAGE_BACKEND_INJOIGNABLE);
  }

  if (reponse.status === 401) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("mathly_token");
      window.location.href = "/connexion";
    }
    throw new ApiError("Non authentifie");
  }
  if (!reponse.ok) {
    const err = await reponse.json().catch(() => ({}));
    throw new ApiError(err.detail || `Erreur ${reponse.status}`);
  }
  if (reponse.status === 204) return null as T;
  return reponse.json();
}

export interface FinStream {
  modele: string;
  latence_ms: number;
  titre_chat?: string;
  gamification: EtatGamification;
}

export async function apiStream(
  chemin: string,
  corps: unknown,
  surChunk: (texte: string) => void,
  surFin: (donnees: FinStream) => void,
  surErreur: (message: string) => void,
  surStatut?: (message: string) => void,
): Promise<void> {
  let reponse: Response;
  try {
    reponse = await fetch(`${API_BASE}${chemin}`, {
      method: "POST",
      headers: entetes(),
      body: JSON.stringify(corps),
    });
  } catch {
    if (estHorsLigne()) {
      surStatut?.("Connexion perdue — reprise automatique dès le retour du réseau…");
      await attendreReconnexion();
      return apiStream(chemin, corps, surChunk, surFin, surErreur, surStatut);
    }
    surErreur(MESSAGE_BACKEND_INJOIGNABLE);
    return;
  }
  if (!reponse.ok || !reponse.body) {
    surErreur(`Erreur ${reponse.status}`);
    return;
  }

  const lecteur = reponse.body.getReader();
  const decodeur = new TextDecoder();
  let tampon = "";

  // Delai d'inactivite : si aucun octet (chunk ou ping) n'arrive pendant ce
  // laps de temps, le serveur est bloque — on l'affiche au lieu de laisser
  // l'indicateur de saisie tourner indefiniment.
  const DELAI_INACTIVITE_MS = 30_000;

  while (true) {
    let resultat: ReadableStreamReadResult<Uint8Array>;
    try {
      resultat = await Promise.race([
        lecteur.read(),
        new Promise<never>((_, rejeter) =>
          setTimeout(() => rejeter(new Error("delai-depasse")), DELAI_INACTIVITE_MS)),
      ]);
    } catch {
      lecteur.cancel().catch(() => {});
      if (estHorsLigne()) {
        surStatut?.("Connexion perdue — reprise automatique dès le retour du réseau…");
        await attendreReconnexion();
        return apiStream(chemin, corps, surChunk, surFin, surErreur, surStatut);
      }
      surErreur("Le serveur ne répond plus. Vérifiez votre connexion et réessayez.");
      return;
    }
    const { done, value } = resultat;
    if (done) break;
    tampon += decodeur.decode(value, { stream: true });

    const blocs = tampon.split("\n\n");
    tampon = blocs.pop() ?? "";
    for (const bloc of blocs) {
      let evenement = "message";
      let donneesBrutes = "";
      for (const ligne of bloc.split("\n")) {
        if (ligne.startsWith("event:")) evenement = ligne.slice(6).trim();
        if (ligne.startsWith("data:")) donneesBrutes += ligne.slice(5).trim();
      }
      if (!donneesBrutes) continue;
      const obj = JSON.parse(donneesBrutes);
      if (evenement === "chunk") surChunk(obj.texte);
      else if (evenement === "fin") surFin(obj);
      else if (evenement === "erreur") surErreur(obj.detail);
    }
  }
}
