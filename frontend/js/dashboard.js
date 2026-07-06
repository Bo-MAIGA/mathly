// Dashboard analytique : tuiles + graphes Chart.js + classement
async function initDashboard() {
  exigerConnexion();
  const [donnees, classement] = await Promise.all([
    api("/api/analytics/moi"),
    api("/api/gamification/classement"),
  ]);

  const tuiles = [
    ["XP total", donnees.xp_total],
    ["Niveau", donnees.niveau],
    ["Streak", `${donnees.streak_jours} j 🔥`],
    ["Minutes d'étude", donnees.minutes_etude_total],
  ];
  document.getElementById("tuiles").innerHTML = tuiles.map(([titre, valeur]) => `
    <div class="col-6 col-md-3">
      <div class="card p-3 text-center">
        <div class="fs-3 fw-bold">${valeur}</div>
        <div class="text-muted small">${titre}</div>
      </div>
    </div>`).join("");

  new Chart(document.getElementById("graphe-activite"), {
    type: "line",
    data: {
      labels: donnees.activite_30j.map(a => a.jour),
      datasets: [{ label: "Messages", data: donnees.activite_30j.map(a => a.messages),
                   borderColor: "#2e86ab", tension: 0.3, fill: false }],
    },
  });

  new Chart(document.getElementById("graphe-agents"), {
    type: "doughnut",
    data: { labels: Object.keys(donnees.par_agent),
            datasets: [{ data: Object.values(donnees.par_agent) }] },
  });

  new Chart(document.getElementById("graphe-modes"), {
    type: "doughnut",
    data: { labels: Object.keys(donnees.par_mode),
            datasets: [{ data: Object.values(donnees.par_mode) }] },
  });

  document.getElementById("classement").innerHTML = classement
    .map(e => `<li>${e.nom} — ${e.xp_total} XP (niv. ${e.niveau})</li>`).join("");
}
