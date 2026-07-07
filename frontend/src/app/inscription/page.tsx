"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const NIVEAUX = [
  ["bepc", "BEPC"], ["seconde", "Seconde"], ["premiere", "Première"],
  ["terminale", "Terminale"], ["licence1", "Licence 1"], ["licence2", "Licence 2"],
  ["licence3", "Licence 3"], ["master", "Master"], ["doctorat", "Doctorat"],
  ["recherche", "Recherche"],
];

interface ReponseToken {
  access_token: string;
  utilisateur: import("@/lib/api").Utilisateur;
}

export default function PageInscription() {
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const { connecter } = useAuth();
  const router = useRouter();

  async function soumettre(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setErreur("");
    setEnCours(true);
    const form = evenement.currentTarget;
    const valeur = (nom: string) => (form.elements.namedItem(nom) as HTMLInputElement).value;
    try {
      const donnees = await api<ReponseToken>("/api/auth/inscription", {
        method: "POST",
        body: JSON.stringify({
          nom: valeur("nom"),
          email: valeur("email"),
          mot_de_passe: valeur("mot_de_passe"),
          niveau_scolaire: valeur("niveau_scolaire"),
        }),
      });
      connecter(donnees.access_token, donnees.utilisateur);
      router.push("/chat");
    } catch (err) {
      setErreur((err as Error).message);
      setEnCours(false);
    }
  }

  return (
    <div className="d-flex align-items-center justify-content-center min-vh-100 p-3">
      <div className="carte-auth card border-0">
        <div className="row g-0">
          <div className="col-md-5 d-none d-md-block">
            <div className="panneau-marque h-100">
              <div className="sigma mb-3">∑</div>
              <h4 className="fw-bold mb-3">Rejoignez Mathly</h4>
              <p className="opacity-75 mb-4">
                Progressez en mathématiques avec un tuteur IA disponible 24h/24.
              </p>
              <ul className="list-unstyled">
                <li>🧮 Calcul symbolique et graphes</li>
                <li>🎤 Dictez vos questions</li>
                <li>🏆 Gagnez de l&apos;XP et des badges</li>
                <li>📊 Suivez votre progression</li>
              </ul>
            </div>
          </div>
          <div className="col-md-7 bg-white">
            <div className="p-4 p-lg-5">
              <h4 className="fw-bold mb-1">Créer un compte</h4>
              <p className="text-muted mb-4">Gratuit — commencez en moins d&apos;une minute.</p>
              {erreur && <div className="alert alert-danger py-2">{erreur}</div>}
              <form onSubmit={soumettre}>
                <label className="form-label small fw-semibold">Nom complet</label>
                <input name="nom" className="form-control mb-3" placeholder="Awa Traoré" required />
                <label className="form-label small fw-semibold">Email</label>
                <input name="email" type="email" className="form-control mb-3"
                       placeholder="vous@exemple.com" required />
                <label className="form-label small fw-semibold">Mot de passe</label>
                <input name="mot_de_passe" type="password" className="form-control mb-3"
                       placeholder="6 caractères minimum" minLength={6} required />
                <label className="form-label small fw-semibold">Niveau scolaire</label>
                <select name="niveau_scolaire" className="form-select mb-4" defaultValue="terminale">
                  {NIVEAUX.map(([valeurNiveau, libelle]) => (
                    <option key={valeurNiveau} value={valeurNiveau}>{libelle}</option>
                  ))}
                </select>
                <button className="btn btn-primary w-100 py-2 fw-semibold" type="submit" disabled={enCours}>
                  {enCours ? <span className="spinner-border spinner-border-sm" /> : "S'inscrire"}
                </button>
              </form>
              <p className="text-center mt-4 mb-0 text-muted">
                Déjà un compte ? <Link href="/connexion" className="fw-semibold">Se connecter</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
