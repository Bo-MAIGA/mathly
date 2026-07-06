"""GSM8K — standard de l'industrie (8 500 problemes d'arithmetique raisonnee).

Chargement dans l'ordre :
1. `datasets` (HuggingFace) si installe : pip install datasets
2. Fichier local evals/data/gsm8k.jsonl (format {"question", "answer"})
3. Echantillon embarque (5 items) pour les tests de fumee sans reseau.

Format retourne : [{"id", "question", "attendu"}]
"""
from __future__ import annotations

import json
import os

DATA_LOCAL = os.path.join(os.path.dirname(__file__), "..", "data", "gsm8k.jsonl")

ECHANTILLON = [
    {"question": "Natalia a vendu des pinces a 48 amis en avril, puis moitie moins en mai. "
                 "Combien de pinces a-t-elle vendues en tout ?",
     "answer": "En mai : 48/2 = 24. Total : 48+24 = 72. #### 72"},
    {"question": "Weng gagne 12 dollars de l'heure pour du baby-sitting. Hier, elle a garde "
                 "50 minutes. Combien a-t-elle gagne ?",
     "answer": "12/60 = 0.2 par minute. 0.2 x 50 = 10. #### 10"},
    {"question": "Betty economise pour un portefeuille a 100 dollars. Elle a la moitie de la somme. "
                 "Ses parents lui donnent 15 dollars et ses grands-parents deux fois plus que ses "
                 "parents. Combien lui manque-t-il ?",
     "answer": "Betty a 50. Grands-parents : 30. 50+15+30 = 95. 100-95 = 5. #### 5"},
    {"question": "Un train parcourt 240 km en 3 heures. A cette vitesse, quelle distance "
                 "parcourt-il en 5 heures ?",
     "answer": "Vitesse : 240/3 = 80 km/h. 80 x 5 = 400. #### 400"},
    {"question": "James ecrit une lettre de 3 pages a 2 amis differents, 2 fois par semaine. "
                 "Combien de pages ecrit-il par an ?",
     "answer": "3 x 2 x 2 = 12 pages/semaine. 12 x 52 = 624. #### 624"},
]


def charger(limite: int | None = None) -> list[dict]:
    items: list[dict] = []

    try:
        from datasets import load_dataset  # type: ignore
        ds = load_dataset("openai/gsm8k", "main", split="test")
        items = [{"question": ex["question"], "answer": ex["answer"]} for ex in ds]
    except Exception:
        if os.path.exists(DATA_LOCAL):
            with open(DATA_LOCAL, encoding="utf-8") as f:
                items = [json.loads(ligne) for ligne in f if ligne.strip()]
        else:
            items = list(ECHANTILLON)

    if limite:
        items = items[:limite]
    return [{"id": f"gsm8k-{i}", "question": it["question"], "attendu": it["answer"]}
            for i, it in enumerate(items)]
