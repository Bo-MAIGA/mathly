"use client";

import { useRef, useState } from "react";
import RenduMaths from "@/components/RenduMaths";

/** Bouton du clavier : libelle affiche, extrait LaTeX insere.
    Le caractere § marque la position du curseur apres insertion. */
interface Touche {
  libelle: string;
  extrait: string;
  titre: string;
}

const GROUPES: { nom: string; touches: Touche[] }[] = [
  {
    nom: "Structures",
    touches: [
      { libelle: "a/b", extrait: "\\frac{§}{}", titre: "Fraction" },
      { libelle: "√", extrait: "\\sqrt{§}", titre: "Racine carrée" },
      { libelle: "xⁿ", extrait: "^{§}", titre: "Exposant" },
      { libelle: "xᵢ", extrait: "_{§}", titre: "Indice" },
      { libelle: "( )", extrait: "\\left(§\\right)", titre: "Parenthèses adaptatives" },
      { libelle: "|x|", extrait: "\\left|§\\right|", titre: "Valeur absolue" },
    ],
  },
  {
    nom: "Analyse",
    touches: [
      { libelle: "∫", extrait: "\\int_{§}^{} ", titre: "Intégrale" },
      { libelle: "∑", extrait: "\\sum_{§}^{} ", titre: "Somme" },
      { libelle: "lim", extrait: "\\lim_{x \\to §} ", titre: "Limite" },
      { libelle: "d/dx", extrait: "\\frac{d§}{dx}", titre: "Dérivée" },
      { libelle: "∞", extrait: "\\infty", titre: "Infini" },
      { libelle: "→", extrait: "\\to ", titre: "Tend vers" },
    ],
  },
  {
    nom: "Symboles",
    touches: [
      { libelle: "≤", extrait: "\\leq ", titre: "Inférieur ou égal" },
      { libelle: "≥", extrait: "\\geq ", titre: "Supérieur ou égal" },
      { libelle: "≠", extrait: "\\neq ", titre: "Différent" },
      { libelle: "±", extrait: "\\pm ", titre: "Plus ou moins" },
      { libelle: "×", extrait: "\\times ", titre: "Multiplication" },
      { libelle: "∈", extrait: "\\in ", titre: "Appartient à" },
      { libelle: "ℝ", extrait: "\\R", titre: "Ensemble des réels" },
      { libelle: "π", extrait: "\\pi", titre: "Pi" },
      { libelle: "θ", extrait: "\\theta", titre: "Thêta" },
      { libelle: "α", extrait: "\\alpha", titre: "Alpha" },
      { libelle: "β", extrait: "\\beta", titre: "Bêta" },
      { libelle: "Δ", extrait: "\\Delta", titre: "Delta (discriminant)" },
    ],
  },
];

interface Proprietes {
  valeur: string;
  surChangement: (valeur: string) => void;
  lignes?: number;
  placeholder?: string;
  disabled?: boolean;
}

/** Zone de redaction mathematique : clavier de symboles LaTeX inserés au
    curseur + apercu du rendu en direct. */
export default function ClavierMaths({ valeur, surChangement, lignes = 9,
                                       placeholder, disabled }: Proprietes) {
  const zoneTexte = useRef<HTMLTextAreaElement>(null);
  const [apercuVisible, setApercuVisible] = useState(true);

  function inserer(extrait: string) {
    const zone = zoneTexte.current;
    if (!zone) return;

    const debut = zone.selectionStart ?? valeur.length;
    const fin = zone.selectionEnd ?? valeur.length;

    // Si le curseur n'est pas deja entre deux $, on encadre l'extrait
    const dollarsAvant = (valeur.slice(0, debut).match(/\$/g) || []).length;
    const dansFormule = dollarsAvant % 2 === 1;
    let texteInsere = dansFormule ? extrait : `$${extrait}$`;

    // Position du curseur : marqueur §, sinon fin de l'insertion
    let positionCurseur = texteInsere.indexOf("§");
    if (positionCurseur === -1) positionCurseur = texteInsere.length;
    texteInsere = texteInsere.replace("§", "");

    const nouvelleValeur = valeur.slice(0, debut) + texteInsere + valeur.slice(fin);
    surChangement(nouvelleValeur);

    requestAnimationFrame(() => {
      zone.focus();
      const curseur = debut + positionCurseur;
      zone.setSelectionRange(curseur, curseur);
    });
  }

  return (
    <div className="clavier-maths">
      <div className="clavier-barre">
        {GROUPES.map((groupe) => (
          <div className="clavier-groupe" key={groupe.nom}>
            <span className="clavier-groupe-nom">{groupe.nom}</span>
            <div className="clavier-touches">
              {groupe.touches.map((touche) => (
                <button key={touche.titre} type="button" className="clavier-touche"
                        title={touche.titre} disabled={disabled}
                        onClick={() => inserer(touche.extrait)}>
                  {touche.libelle}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <textarea ref={zoneTexte} className="form-control" rows={lignes}
                placeholder={placeholder} value={valeur} disabled={disabled}
                onChange={(e) => surChangement(e.target.value)} />

      <div className="d-flex justify-content-between align-items-center mt-2 mb-1">
        <span className="text-muted small">Aperçu du rendu</span>
        <button type="button" className="btn btn-sm btn-link p-0 text-decoration-none"
                onClick={() => setApercuVisible((v) => !v)}>
          {apercuVisible ? "Masquer" : "Afficher"}
        </button>
      </div>
      {apercuVisible && (
        <div className="clavier-apercu">
          {valeur.trim()
            ? <RenduMaths texte={valeur} />
            : <span className="text-muted small">Votre copie s&apos;affichera ici, formules rendues.</span>}
        </div>
      )}
    </div>
  );
}
