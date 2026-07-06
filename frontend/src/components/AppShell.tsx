"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";

const LIENS = [
  { href: "/chat", icone: "💬", libelle: "Chat" },
  { href: "/studio", icone: "📚", libelle: "Studio" },
  { href: "/dashboard", icone: "📊", libelle: "Stats" },
  { href: "/parametres", icone: "⚙️", libelle: "Réglages" },
];

/** Coquille commune : rail de navigation vertical + contenu de la section. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { utilisateur, deconnecter } = useAuth();

  return (
    <div className="d-flex">
      <nav className="nav-rail d-flex flex-column align-items-center py-3">
        <Link href="/chat" className="nav-rail-marque mb-3" title="Mathly">∑</Link>
        {LIENS.map((lien) => (
          <Link key={lien.href} href={lien.href} title={lien.libelle}
                className={`nav-rail-lien ${pathname.startsWith(lien.href) ? "actif" : ""}`}>
            <span className="nav-rail-icone">{lien.icone}</span>
            <span className="nav-rail-libelle">{lien.libelle}</span>
          </Link>
        ))}
        {utilisateur?.est_admin && (
          <Link href="/admin" title="Administration"
                className={`nav-rail-lien ${pathname.startsWith("/admin") ? "actif" : ""}`}>
            <span className="nav-rail-icone">🛡️</span>
            <span className="nav-rail-libelle">Admin</span>
          </Link>
        )}
        <button className="nav-rail-lien mt-auto border-0" onClick={deconnecter} title="Déconnexion">
          <span className="nav-rail-icone">⏻</span>
          <span className="nav-rail-libelle">Quitter</span>
        </button>
      </nav>
      <div className="flex-grow-1 contenu-section">{children}</div>
    </div>
  );
}
