"use client";

import { useEffect, useRef } from "react";
import katex from "katex";

/** Rendu Markdown + LaTeX (KaTeX) pour les reponses de l'assistant.
 *  Delimiteurs supportes : $$...$$, \[...\], $...$, \(...\)
 *  Markdown : titres #/##/###, gras, italique, code, listes -/1., separateurs. */
export default function RenduMaths({ texte }: { texte: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    ref.current.innerHTML = rendreHtml(texte);
  }, [texte]);

  return <div ref={ref} className="rendu-maths" />;
}

const OPTIONS_KATEX = {
  throwOnError: false,
  strict: false as const,
  macros: {
    "\\R": "\\mathbb{R}",
    "\\N": "\\mathbb{N}",
    "\\Z": "\\mathbb{Z}",
    "\\Q": "\\mathbb{Q}",
    "\\C": "\\mathbb{C}",
  },
};

function rendreHtml(texte: string): string {
  // Normalise les delimiteurs LaTeX alternatifs vers $ / $$
  const normalise = texte
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, f) => `$$${f}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, f) => `$${f}$`);

  const echappe = normalise
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Decoupe le texte en segments : formules KaTeX / prose Markdown
  const segments: string[] = [];
  const regex = /\$\$([\s\S]+?)\$\$|\$((?:\\\$|[^$\n])+?)\$/g;
  let dernierIndex = 0;
  let correspondance: RegExpExecArray | null;

  while ((correspondance = regex.exec(echappe)) !== null) {
    segments.push(markdown(echappe.slice(dernierIndex, correspondance.index)));
    const bloc = correspondance[1] !== undefined;
    const formule = desechapper(correspondance[1] ?? correspondance[2] ?? "");
    try {
      segments.push(katex.renderToString(formule, { ...OPTIONS_KATEX, displayMode: bloc }));
    } catch {
      segments.push(correspondance[0]);
    }
    dernierIndex = regex.lastIndex;
  }
  segments.push(markdown(echappe.slice(dernierIndex)));
  return segments.join("");
}

/** Les formules ont ete echappees HTML avec le reste : on retablit pour KaTeX. */
function desechapper(formule: string): string {
  return formule.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

/** Markdown leger, applique ligne par ligne (hors formules). */
function markdown(texte: string): string {
  const lignes = texte.split("\n");
  const sortie: string[] = [];
  let dansListe = false;
  let dansListeNum = false;

  const fermerListes = () => {
    if (dansListe) { sortie.push("</ul>"); dansListe = false; }
    if (dansListeNum) { sortie.push("</ol>"); dansListeNum = false; }
  };

  for (const ligne of lignes) {
    const nettoyee = ligne.trimEnd();

    const titre = nettoyee.match(/^(#{1,4})\s+(.*)$/);
    if (titre) {
      fermerListes();
      const niveau = Math.min(titre[1].length + 3, 6); // # → h4, ## → h5, ### → h6
      sortie.push(`<h${niveau}>${enLigne(titre[2])}</h${niveau}>`);
      continue;
    }

    if (/^[-*]\s+/.test(nettoyee)) {
      if (!dansListe) { fermerListes(); sortie.push("<ul>"); dansListe = true; }
      sortie.push(`<li>${enLigne(nettoyee.replace(/^[-*]\s+/, ""))}</li>`);
      continue;
    }

    if (/^\d+[.)]\s+/.test(nettoyee)) {
      if (!dansListeNum) { fermerListes(); sortie.push("<ol>"); dansListeNum = true; }
      sortie.push(`<li>${enLigne(nettoyee.replace(/^\d+[.)]\s+/, ""))}</li>`);
      continue;
    }

    if (/^(---|\*\*\*)$/.test(nettoyee)) {
      fermerListes();
      sortie.push("<hr>");
      continue;
    }

    fermerListes();
    if (nettoyee === "") {
      sortie.push("<br>");
    } else {
      sortie.push(`${enLigne(nettoyee)}<br>`);
    }
  }
  fermerListes();

  // Evite les <br> en rafale en fin/debut de segment
  return sortie.join("").replace(/(<br>){3,}/g, "<br><br>");
}

function enLigne(texte: string): string {
  return texte
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(?<![\w*])\*([^*\n]+?)\*(?![\w*])/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}
