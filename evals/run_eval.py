"""CLI d'evaluation du pipeline Mathly sur les benchmarks.

Usage (depuis la racine du projet, avec le venv backend actif et backend/.env charge) :

  python -m evals.run_eval --benchmark custom_mi --limite 10
  python -m evals.run_eval --benchmark gsm8k --limite 50 --juge
  python -m evals.run_eval --benchmark math --limite 20 --mode professeur

Sortie : JSON versionne dans evals/results/ (timestamp + commit git),
commitable pour prouver la reproductibilite.
"""
from __future__ import annotations

import argparse
import asyncio
import datetime
import json
import os
import subprocess
import sys

# Rend le backend importable (services/llm_service) et charge son .env
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.path.join(RACINE, "backend")
sys.path.insert(0, BACKEND)
sys.path.insert(0, RACINE)

from evals import metrics  # noqa: E402
from evals.benchmarks import BENCHMARKS  # noqa: E402
from evals.judge import JugeLLM, evaluer_reponse  # noqa: E402


def _commit_git() -> str:
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"], cwd=RACINE, text=True
        ).strip()
    except Exception:
        return "inconnu"


async def _evaluer(args: argparse.Namespace) -> dict:
    os.chdir(BACKEND)  # pour que config.py trouve backend/.env
    from services.llm_service import generer_reponse

    items = BENCHMARKS[args.benchmark](args.limite)
    juge = JugeLLM() if args.juge else None

    resultats, details = [], []
    for i, item in enumerate(items, start=1):
        print(f"[{i}/{len(items)}] {item['id']}...", flush=True)
        try:
            modele, reponse = await generer_reponse(
                item["question"], mode=args.mode, agent="general", niveau=args.niveau
            )
        except Exception as exc:
            print(f"  ERREUR generation : {exc}")
            resultats.append({"correct": False, "confiance": 0.0, "hallucination": False})
            details.append({**item, "reponse": None, "erreur": str(exc)})
            continue

        verdict = evaluer_reponse(item["question"], reponse, item["attendu"], juge)
        resultats.append(verdict)
        details.append({**item, "reponse": reponse, "modele": modele, "verdict": verdict})
        print(f"  correct={verdict['correct']} confiance={verdict['confiance']:.2f}")

    return {
        "benchmark": args.benchmark,
        "date": datetime.datetime.now().isoformat(timespec="seconds"),
        "commit": _commit_git(),
        "config": {"mode": args.mode, "niveau": args.niveau, "limite": args.limite,
                   "juge_llm": args.juge},
        "metriques": metrics.rapport(resultats),
        "details": details,
    }


def main() -> None:
    parseur = argparse.ArgumentParser(description="Evaluation du pipeline Mathly")
    parseur.add_argument("--benchmark", choices=sorted(BENCHMARKS), default="custom_mi")
    parseur.add_argument("--limite", type=int, default=10,
                         help="Nombre max de questions (defaut : 10)")
    parseur.add_argument("--mode", default="standard",
                         help="Mode pedagogique du pipeline (defaut : standard)")
    parseur.add_argument("--niveau", default="licence2",
                         help="Niveau academique simule (defaut : licence2)")
    parseur.add_argument("--juge", action="store_true",
                         help="Active le juge LLM Claude (necessite ANTHROPIC_API_KEY)")
    parseur.add_argument("--sortie", default=None,
                         help="Chemin du JSON de sortie (defaut : evals/results/<auto>.json)")
    args = parseur.parse_args()

    rapport = asyncio.run(_evaluer(args))

    horodatage = rapport["date"].replace(":", "-")
    chemin = args.sortie or os.path.join(
        RACINE, "evals", "results",
        f"{args.benchmark}_{horodatage}_{rapport['commit']}.json",
    )
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump(rapport, f, ensure_ascii=False, indent=2)

    print("\n=== METRIQUES ===")
    for cle, valeur in rapport["metriques"].items():
        print(f"  {cle:<20} {valeur}")
    print(f"\nRapport : {chemin}")


if __name__ == "__main__":
    main()
