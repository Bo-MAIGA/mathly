"""MATH — niveau competition (12 500 problemes, 5 niveaux de difficulte,
7 sujets : algebre, geometrie, theorie des nombres, denombrement, etc.).

Chargement dans l'ordre :
1. `datasets` (HuggingFace) si installe
2. Fichier local evals/data/math.jsonl (format {"problem", "solution", "level", "type"})
3. Echantillon embarque (5 items, niveaux varies) pour tests sans reseau.

Format retourne : [{"id", "question", "attendu", "niveau", "sujet"}]
"""
from __future__ import annotations

import json
import os

DATA_LOCAL = os.path.join(os.path.dirname(__file__), "..", "data", "math.jsonl")

ECHANTILLON = [
    {"problem": "Resoudre x^2 - 5x + 6 = 0. Donner la plus grande racine.",
     "solution": "(x-2)(x-3)=0 donc x=2 ou x=3. La plus grande est 3. #### 3",
     "level": "Level 1", "type": "Algebra"},
    {"problem": "Quelle est la derivee de f(x) = x^3 - 3x en x = 2 ?",
     "solution": "f'(x) = 3x^2 - 3. f'(2) = 12 - 3 = 9. #### 9",
     "level": "Level 2", "type": "Calculus"},
    {"problem": "Combien y a-t-il de facons de choisir 3 elements parmi 7 ?",
     "solution": "C(7,3) = 35. #### 35",
     "level": "Level 2", "type": "Counting & Probability"},
    {"problem": "Calculer la limite de (sin x)/x quand x tend vers 0.",
     "solution": "Limite classique : 1. #### 1",
     "level": "Level 3", "type": "Calculus"},
    {"problem": "Quel est le reste de la division de 2^100 par 7 ?",
     "solution": "2^3 = 8 = 1 mod 7. 100 = 3*33+1, donc 2^100 = 2 mod 7. #### 2",
     "level": "Level 4", "type": "Number Theory"},
]


def charger(limite: int | None = None) -> list[dict]:
    items: list[dict] = []

    try:
        from datasets import load_dataset  # type: ignore
        ds = load_dataset("hendrycks/competition_math", split="test", trust_remote_code=True)
        items = [{"problem": ex["problem"], "solution": ex["solution"],
                  "level": ex.get("level", ""), "type": ex.get("type", "")} for ex in ds]
    except Exception:
        if os.path.exists(DATA_LOCAL):
            with open(DATA_LOCAL, encoding="utf-8") as f:
                items = [json.loads(ligne) for ligne in f if ligne.strip()]
        else:
            items = list(ECHANTILLON)

    if limite:
        items = items[:limite]
    return [{"id": f"math-{i}", "question": it["problem"], "attendu": it["solution"],
             "niveau": it.get("level", ""), "sujet": it.get("type", "")}
            for i, it in enumerate(items)]
