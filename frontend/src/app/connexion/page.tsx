"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface ReponseToken {
  access_token: string;
  utilisateur: import("@/lib/api").Utilisateur;
}

export default function PageConnexion() {
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const { connecter } = useAuth();
  const router = useRouter();

  async function soumettre(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setErreur("");
    setEnCours(true);
    const form = evenement.currentTarget;
    try {
      const donnees = await api<ReponseToken>("/api/auth/connexion", {
        method: "POST",
        body: JSON.stringify({
          email: (form.elements.namedItem("email") as HTMLInputElement).value,
          mot_de_passe: (form.elements.namedItem("mot_de_passe") as HTMLInputElement).value,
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
              <h4 className="fw-bold mb-3">Mathly</h4>
              <p className="opacity-75 mb-4">
                Votre assistant IA de mathématiques, du BEPC au doctorat.
              </p>
              <ul className="list-unstyled">
                <li>🎓 6 modes pédagogiques adaptés</li>
                <li>📚 Discutez avec vos cours (PDF, images)</li>
                <li>🗂️ Flashcards, quiz et devoirs générés</li>
                <li>⚡ XP, niveaux et classement</li>
              </ul>
            </div>
          </div>
          <div className="col-md-7 bg-white">
            <div className="p-4 p-lg-5">
              <h4 className="fw-bold mb-1">Bon retour 👋</h4>
              <p className="text-muted mb-4">Connectez-vous pour continuer votre progression.</p>
              {erreur && <div className="alert alert-danger py-2">{erreur}</div>}
              <form onSubmit={soumettre}>
                <label className="form-label small fw-semibold">Email</label>
                <input name="email" type="email" className="form-control mb-3"
                       placeholder="vous@exemple.com" required />
                <label className="form-label small fw-semibold">Mot de passe</label>
                <input name="mot_de_passe" type="password" className="form-control mb-4"
                       placeholder="••••••••" required />
                <button className="btn btn-primary w-100 py-2 fw-semibold" type="submit" disabled={enCours}>
                  {enCours ? <span className="spinner-border spinner-border-sm" /> : "Se connecter"}
                </button>
              </form>
              <p className="text-center mt-4 mb-0 text-muted">
                Pas de compte ? <Link href="/inscription" className="fw-semibold">S&apos;inscrire</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
