// Client API Mathly
const API_BASE = localStorage.getItem("mathly_api") || "http://localhost:8000";

function token() { return localStorage.getItem("mathly_token"); }

function entetes(json = true) {
  const h = { Authorization: `Bearer ${token()}` };
  if (json) h["Content-Type"] = "application/json";
  return h;
}

async function api(chemin, options = {}) {
  const reponse = await fetch(`${API_BASE}${chemin}`, {
    ...options,
    headers: { ...entetes(!(options.body instanceof FormData)), ...(options.headers || {}) },
  });
  if (reponse.status === 401) {
    localStorage.removeItem("mathly_token");
    window.location.href = "/pages/connexion.html";
    throw new Error("Non authentifie");
  }
  if (!reponse.ok) {
    const err = await reponse.json().catch(() => ({}));
    throw new Error(err.detail || `Erreur ${reponse.status}`);
  }
  if (reponse.status === 204) return null;
  return reponse.json();
}

// Streaming SSE via fetch (EventSource ne supporte pas les en-tetes Authorization)
async function apiStream(chemin, corps, surChunk, surFin, surErreur) {
  const reponse = await fetch(`${API_BASE}${chemin}`, {
    method: "POST",
    headers: entetes(),
    body: JSON.stringify(corps),
  });
  if (!reponse.ok) { surErreur(`Erreur ${reponse.status}`); return; }

  const lecteur = reponse.body.getReader();
  const decodeur = new TextDecoder();
  let tampon = "";

  while (true) {
    const { done, value } = await lecteur.read();
    if (done) break;
    tampon += decodeur.decode(value, { stream: true });

    const blocs = tampon.split("\n\n");
    tampon = blocs.pop();
    for (const bloc of blocs) {
      let evenement = "message", donnees = "";
      for (const ligne of bloc.split("\n")) {
        if (ligne.startsWith("event:")) evenement = ligne.slice(6).trim();
        if (ligne.startsWith("data:")) donnees += ligne.slice(5).trim();
      }
      if (!donnees) continue;
      const obj = JSON.parse(donnees);
      if (evenement === "chunk") surChunk(obj.texte);
      else if (evenement === "fin") surFin(obj);
      else if (evenement === "erreur") surErreur(obj.detail);
    }
  }
}
