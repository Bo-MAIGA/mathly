"use client";

import { useEffect, useRef } from "react";
import katex from "katex";

/** Rend un texte contenant du Markdown minimal + LaTeX ($...$ et $$...$$) via KaTeX. */
export default function RenduMaths({ texte }: { texte: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    ref.current.innerHTML = rendreHtml(texte);
  }, [texte]);

  return <div ref={ref} />;
}

function rendreHtml(texte: string): string {
  const echappe = texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Extrait les segments LaTeX ($$...$$ puis $...$) et les rend avec KaTeX,
  // le reste passe par un Markdown minimal (gras, code, sauts de ligne).
  const segments: string[] = [];
  let reste = echappe;
  const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let dernierIndex = 0;
  let correspondance: RegExpExecArray | null;

  while ((correspondance = regex.exec(echappe)) !== null) {
    segments.push(markdownMinimal(echappe.slice(dernierIndex, correspondance.index)));
    const bloc = correspondance[1] !== undefined;
    const formule = correspondance[1] ?? correspondance[2] ?? "";
    try {
      segments.push(katex.renderToString(formule, { throwOnError: false, displayMode: bloc }));
    } catch {
      segments.push(correspondance[0]);
    }
    dernierIndex = regex.lastIndex;
  }
  segments.push(markdownMinimal(echappe.slice(dernierIndex)));
  reste = segments.join("");
  return reste;
}

function markdownMinimal(texte: string): string {
  return texte
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\n/g, "<br>");
}
