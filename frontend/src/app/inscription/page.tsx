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
  const { connecter } = useAuth();
  const router = useRouter();

  async function soumettre(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setErreur("");
    const form = evenement.currentTarget;
    const val = (nom: string) => (form.elements.namedItem(nom) as HTMLInputElement).value;
    try {
      const donnees = await api<ReponseToken>("/api/auth/inscription", {
        method: "POST",
        body: JSON.stringify({
          nom: val("nom"),
          email: val("email"),
          mot_de_passe: val("mot_de_passe"),
          niveau_scolaire: val("niveau_scolaire"),
        }),
      });
      connecter(donnees.access_token, donnees.utilisateur);
      router.push("/chat");
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  return (
    <div className="d-flex align-items-center justify-content-center vh-100">
      <div className="card shadow p-4" style={{ width: 380 }}>
        <h3 className="text-center mb-4">Créer un compte</h3>
        {erreur && <div className="alert alert-danger">{erreur}</div>}
        <form onSubmit={soumettre}>
          <input name="nom" className="form-control mb-3" placeholder="Nom complet" required />
          <input name="email" type="email" className="form-control mb-3" placeholder="Email" required />
          <input name="mot_de_passe" type="password" className="form-control mb-3"
                 placeholder="Mot de passe (6 caractères min.)" minLength={6} required />
          <select name="niveau_scolaire" className="form-select mb-3" defaultValue="terminale">
            {NIVEAUX.map(([valeur, libelle]) => (
              <option key={valeur} value={valeur}>{libelle}</option>
            ))}
          </select>
          <button className="btn btn-primary w-100" type="submit">S&apos;inscrire</button>
        </form>
        <p className="text-center mt-3 mb-0">
          Déjà un compte ? <Link href="/connexion">Se connecter</Link>
        </p>
      </div>
    </div>
  );
}
