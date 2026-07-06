// Interface de chat : conversations, streaming SSE, rendu KaTeX + Markdown
let chatActif = null;

const MODES = {
  standard: "Standard", socratique: "Socratique", indice: "Indice",
  enfant: "Enfant", professeur: "Professeur", verification: "Vérification",
};
const AGENTS = {
  general: "Général", algebre: "Algèbre", analyse: "Analyse",
  geometrie: "Géométrie", probabilites: "Probabilités", informatique: "Informatique",
};

async function initChat() {
  exigerConnexion();
  remplirSelect("select-mode", MODES);
  remplirSelect("select-agent", AGENTS);
  await chargerChats();
  await chargerGamification();
  document.getElementById("form-message").addEventListener("submit", envoyerMessage);
}

function remplirSelect(id, options) {
  const select = document.getElementById(id);
  for (const [valeur, libelle] of Object.entries(options)) {
    select.add(new Option(libelle, valeur));
  }
}

async function chargerChats() {
  const chats = await api("/api/chats");
  const liste = document.getElementById("liste-chats");
  liste.innerHTML = "";
  for (const chat of chats) {
    const item = document.createElement("button");
    item.className = "list-group-item list-group-item-action text-truncate";
    item.textContent = chat.titre;
    item.onclick = () => ouvrirChat(chat);
    liste.appendChild(item);
  }
}

async function nouveauChat() {
  const chat = await api("/api/chats", {
    method: "POST",
    body: JSON.stringify({
      mode_pedagogique: document.getElementById("select-mode").value,
      agent_specialise: document.getElementById("select-agent").value,
    }),
  });
  await chargerChats();
  ouvrirChat(chat);
}

async function ouvrirChat(chat) {
  chatActif = chat;
  document.getElementById("select-mode").value = chat.mode_pedagogique;
  document.getElementById("select-agent").value = chat.agent_specialise;
  const zone = document.getElementById("messages");
  zone.innerHTML = "";
  const messages = await api(`/api/chats/${chat.id}/messages`);
  for (const m of messages) ajouterBulle(m.role, m.contenu);
  zone.scrollTop = zone.scrollHeight;
}

function ajouterBulle(role, contenu) {
  const zone = document.getElementById("messages");
  const bulle = document.createElement("div");
  bulle.className = `bulle bulle-${role}`;
  bulle.innerHTML = rendreContenu(contenu);
  zone.appendChild(bulle);
  rendreMaths(bulle);
  zone.scrollTop = zone.scrollHeight;
  return bulle;
}

function rendreContenu(texte) {
  // Markdown minimal : gras, italique, code, sauts de ligne
  return texte
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\n/g, "<br>");
}

function rendreMaths(element) {
  if (window.renderMathInElement) {
    renderMathInElement(element, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
      ],
      throwOnError: false,
    });
  }
}

async function envoyerMessage(evenement) {
  evenement.preventDefault();
  const champ = document.getElementById("champ-message");
  const contenu = champ.value.trim();
  if (!contenu) return;
  if (!chatActif) await nouveauChat();

  champ.value = "";
  ajouterBulle("user", contenu);
  const bulleIA = ajouterBulle("assistant", "…");
  let texteComplet = "";

  await apiStream(
    `/api/chats/${chatActif.id}/messages/stream`,
    { contenu },
    (chunk) => {
      texteComplet += chunk;
      bulleIA.innerHTML = rendreContenu(texteComplet);
      document.getElementById("messages").scrollTop = 1e9;
    },
    (fin) => {
      bulleIA.innerHTML = rendreContenu(texteComplet);
      rendreMaths(bulleIA);
      majGamification(fin.gamification);
    },
    (erreur) => { bulleIA.innerHTML = `<em class="text-danger">${erreur}</em>`; },
  );
}

async function chargerGamification() {
  const gam = await api("/api/gamification/moi");
  majGamification(gam);
}

function majGamification(gam) {
  if (!gam) return;
  document.getElementById("xp").textContent = `${gam.xp_total} XP`;
  document.getElementById("niveau").textContent = `Niv. ${gam.niveau}`;
  document.getElementById("streak").textContent = `🔥 ${gam.streak_jours}`;
  if (gam.nouveaux_badges && gam.nouveaux_badges.length) {
    alert(`Nouveau badge : ${gam.nouveaux_badges.join(", ")} 🎉`);
  }
}
