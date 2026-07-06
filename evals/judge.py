"""Verification des reponses : verificateur symbolique SymPy (rapide, exact)
+ LLM-as-a-Judge Claude (jugement semantique, calibration, hallucinations)."""
from __future__ import annotations

import json
import os
import re


# ---------- Verificateur SymPy ----------

def _extraire_nombre_final(texte: str) -> str | None:
    """Extrait la derniere valeur numerique d'une reponse (convention GSM8K : '#### 42')."""
    marqueur = re.search(r"####\s*([-\d.,/]+)", texte)
    if marqueur:
        return marqueur.group(1).replace(",", "")
    nombres = re.findall(r"-?\d+(?:[.,/]\d+)?", texte.replace(" ", ""))
    return nombres[-1].replace(",", ".") if nombres else None


def verifier_sympy(reponse: str, attendu: str) -> bool | None:
    """Compare la reponse du modele a la reponse attendue via SymPy.
    Retourne True/False si verifiable, None si non concluant (laisser au juge LLM)."""
    import sympy as sp

    valeur_reponse = _extraire_nombre_final(reponse)
    valeur_attendue = _extraire_nombre_final(attendu) or attendu.strip()
    if valeur_reponse is None:
        return None
    try:
        difference = sp.simplify(sp.sympify(valeur_reponse) - sp.sympify(valeur_attendue))
        return difference == 0
    except (sp.SympifyError, TypeError, ValueError):
        return None


# ---------- LLM-as-a-Judge (Claude) ----------

PROMPT_JUGE = """Tu es un correcteur expert de mathematiques. Evalue la reponse d'un assistant.

QUESTION :
{question}

REPONSE ATTENDUE (reference) :
{attendu}

REPONSE DE L'ASSISTANT :
{reponse}

Reponds UNIQUEMENT avec un objet JSON :
{{"correct": true/false, "confiance": 0.0-1.0, "hallucination": true/false, "justification": "une phrase"}}

- "correct" : la reponse finale est-elle mathematiquement equivalente a la reference ?
- "confiance" : ta certitude dans ce verdict.
- "hallucination" : l'assistant affirme-t-il un fait/theoreme/calcul faux quelque part (meme si la reponse finale est bonne) ?"""


class JugeLLM:
    """Juge Claude — necessite ANTHROPIC_API_KEY. Utilisable en complement de SymPy."""

    def __init__(self, modele: str | None = None):
        from langchain_anthropic import ChatAnthropic
        self.llm = ChatAnthropic(
            model=modele or os.environ.get("CLAUDE_MODEL", "claude-haiku-4-5-20251001"),
            api_key=os.environ.get("ANTHROPIC_API_KEY", ""),
            temperature=0.0,
            max_tokens=500,
        )

    def juger(self, question: str, reponse: str, attendu: str) -> dict:
        brut = self.llm.invoke(
            PROMPT_JUGE.format(question=question, attendu=attendu, reponse=reponse)
        ).content
        if not isinstance(brut, str):
            brut = json.dumps(brut)
        texte = re.sub(r"```(?:json)?", "", brut).strip("` \n")
        debut, fin = texte.find("{"), texte.rfind("}")
        verdict = json.loads(texte[debut:fin + 1])
        return {
            "correct": bool(verdict.get("correct")),
            "confiance": float(verdict.get("confiance", 0.5)),
            "hallucination": bool(verdict.get("hallucination")),
            "justification": str(verdict.get("justification", "")),
        }


def evaluer_reponse(question: str, reponse: str, attendu: str,
                    juge: "JugeLLM | None" = None) -> dict:
    """Pipeline : SymPy d'abord (exact et gratuit), juge LLM en complement/repli.

    - SymPy concluant + pas de juge → confiance 1.0/0.0, hallucination inconnue (False).
    - Juge disponible → verdict complet (calibration + hallucination),
      mais SymPy garde le dernier mot sur "correct" quand il est concluant.
    """
    verdict_sympy = verifier_sympy(reponse, attendu)

    if juge is None:
        correct = bool(verdict_sympy)
        return {"correct": correct, "confiance": 1.0 if verdict_sympy is not None else 0.5,
                "hallucination": False, "justification": "verificateur SymPy seul",
                "verdict_sympy": verdict_sympy}

    verdict = juge.juger(question, reponse, attendu)
    if verdict_sympy is not None:
        verdict["correct"] = verdict_sympy
    verdict["verdict_sympy"] = verdict_sympy
    return verdict
