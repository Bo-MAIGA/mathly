import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import "bootstrap/dist/css/bootstrap.min.css";
import "katex/dist/katex.min.css";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const sora = Sora({ subsets: ["latin"], variable: "--font-sora", weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  title: "Mathly — Assistant IA de Mathématiques",
  description: "Assistant IA de mathématiques : pédagogie adaptative, calcul symbolique, RAG, gamification.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className={`${inter.variable} ${sora.variable}`}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
