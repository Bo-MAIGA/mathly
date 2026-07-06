"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api, Utilisateur } from "./api";

interface AuthContextValue {
  utilisateur: Utilisateur | null;
  pret: boolean;
  connecter: (token: string, utilisateur: Utilisateur) => void;
  deconnecter: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);
  const [pret, setPret] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const brut = localStorage.getItem("mathly_utilisateur");
    if (brut) setUtilisateur(JSON.parse(brut));
    setPret(true);
  }, []);

  const connecter = (token: string, u: Utilisateur) => {
    localStorage.setItem("mathly_token", token);
    localStorage.setItem("mathly_utilisateur", JSON.stringify(u));
    setUtilisateur(u);
  };

  const deconnecter = () => {
    localStorage.removeItem("mathly_token");
    localStorage.removeItem("mathly_utilisateur");
    setUtilisateur(null);
    router.push("/connexion");
  };

  return (
    <AuthContext.Provider value={{ utilisateur, pret, connecter, deconnecter }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit etre utilise dans un AuthProvider");
  return ctx;
}

export function useExigerConnexion() {
  const { utilisateur, pret } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (pret && !utilisateur && !localStorage.getItem("mathly_token")) {
      router.push("/connexion");
    }
  }, [pret, utilisateur, router]);
}

export { api };
