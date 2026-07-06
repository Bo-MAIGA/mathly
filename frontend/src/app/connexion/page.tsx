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
  const { connecter } = useAuth();
  const router = useRouter();

  async function soumettre(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setErreur("");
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
    }
  }

  return (
    <div className="d-flex align-items-center justify-content-center vh-100">
      <div className="card shadow p-4" style={{ width: 380 }}>
        <h3 className="text-center mb-1">∑ Mathly</h3>
        <p className="text-center text-muted mb-4">Assistant IA de mathématiques</p>
        {erreur && <div className="alert alert-danger">{erreur}</div>}
        <form onSubmit={soumettre}>
          <input name="email" type="email" className="form-control mb-3" placeholder="Email" required />
          <input name="mot_de_passe" type="password" className="form-control mb-3" placeholder="Mot de passe" required />
          <button className="btn btn-primary w-100" type="submit">Se connecter</button>
        </form>
        <p className="text-center mt-3 mb-0">
          Pas de compte ? <Link href="/inscription">S&apos;inscrire</Link>
        </p>
      </div>
    </div>
  );
}
