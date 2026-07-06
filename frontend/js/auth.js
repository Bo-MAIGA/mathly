// Connexion / inscription
async function connexion(evenement) {
  evenement.preventDefault();
  const form = evenement.target;
  try {
    const donnees = await api("/api/auth/connexion", {
      method: "POST",
      body: JSON.stringify({
        email: form.email.value,
        mot_de_passe: form.mot_de_passe.value,
      }),
    });
    localStorage.setItem("mathly_token", donnees.access_token);
    localStorage.setItem("mathly_utilisateur", JSON.stringify(donnees.utilisateur));
    window.location.href = "/index.html";
  } catch (err) {
    afficherErreur(err.message);
  }
}

async function inscription(evenement) {
  evenement.preventDefault();
  const form = evenement.target;
  try {
    const donnees = await api("/api/auth/inscription", {
      method: "POST",
      body: JSON.stringify({
        nom: form.nom.value,
        email: form.email.value,
        mot_de_passe: form.mot_de_passe.value,
        niveau_scolaire: form.niveau_scolaire.value,
      }),
    });
    localStorage.setItem("mathly_token", donnees.access_token);
    localStorage.setItem("mathly_utilisateur", JSON.stringify(donnees.utilisateur));
    window.location.href = "/index.html";
  } catch (err) {
    afficherErreur(err.message);
  }
}

function deconnexion() {
  localStorage.removeItem("mathly_token");
  localStorage.removeItem("mathly_utilisateur");
  window.location.href = "/pages/connexion.html";
}

function afficherErreur(message) {
  const zone = document.getElementById("erreur");
  if (zone) { zone.textContent = message; zone.classList.remove("d-none"); }
  else alert(message);
}

function exigerConnexion() {
  if (!localStorage.getItem("mathly_token")) {
    window.location.href = "/pages/connexion.html";
  }
}
