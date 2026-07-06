"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Accueil() {
  const router = useRouter();
  useEffect(() => {
    router.replace(localStorage.getItem("mathly_token") ? "/chat" : "/connexion");
  }, [router]);
  return null;
}
