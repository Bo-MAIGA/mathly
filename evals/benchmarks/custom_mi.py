"""Benchmark maison — Licence Mathematiques-Informatique (enrichissable).

Questions embarquees ci-dessous + fusion avec evals/data/custom_mi.json si present
(format : [{"question": "...", "attendu": "...", "sujet": "..."}]).
Ajoutez vos propres questions d'annales dans ce fichier JSON au fil de l'annee.

Format retourne : [{"id", "question", "attendu", "sujet"}]
"""
from __future__ import annotations

import json
import os

DATA_LOCAL = os.path.join(os.path.dirname(__file__), "..", "data", "custom_mi.json")

QUESTIONS = [
    {"question": "Calculer l'integrale de 0 a 1 de x^2 dx.",
     "attendu": "1/3. #### 1/3", "sujet": "analyse"},
    {"question": "Resoudre dans R : ln(x) + ln(x-1) = ln(6). Donner x.",
     "attendu": "x(x-1)=6, x^2-x-6=0, x=3 (x=-2 exclu). #### 3", "sujet": "analyse"},
    {"question": "Soit la matrice A = [[1,2],[3,4]]. Calculer det(A).",
     "attendu": "1*4 - 2*3 = -2. #### -2", "sujet": "algebre lineaire"},
    {"question": "Quelle est la dimension du noyau d'une application lineaire de R^5 dans R^3 "
                 "de rang 3 ?",
     "attendu": "dim(ker) = 5 - 3 = 2. #### 2", "sujet": "algebre lineaire"},
    {"question": "Combien de mots binaires de longueur 8 contiennent exactement trois 1 ?",
     "attendu": "C(8,3) = 56. #### 56", "sujet": "denombrement"},
    {"question": "Une variable X suit une loi binomiale B(10, 0.5). Calculer E(X).",
     "attendu": "E(X) = np = 5. #### 5", "sujet": "probabilites"},
    {"question": "Quel est le pgcd de 252 et 105 ?",
     "attendu": "252 = 2*105 + 42 ; 105 = 2*42 + 21 ; 42 = 2*21. pgcd = 21. #### 21",
     "sujet": "arithmetique"},
    {"question": "Complexite temporelle du tri fusion sur n elements (donner l'exposant "
                 "de n si O(n^a log n), c'est-a-dire a) ?",
     "attendu": "O(n log n), donc a = 1. #### 1", "sujet": "algorithmique"},
    {"question": "Calculer la somme des entiers de 1 a 100.",
     "attendu": "100*101/2 = 5050. #### 5050", "sujet": "arithmetique"},
    {"question": "Soit f(x) = e^(2x). Calculer f'(0).",
     "attendu": "f'(x) = 2e^(2x), f'(0) = 2. #### 2", "sujet": "analyse"},
]


def charger(limite: int | None = None) -> list[dict]:
    items = list(QUESTIONS)

    if os.path.exists(DATA_LOCAL):
        with open(DATA_LOCAL, encoding="utf-8") as f:
            items.extend(json.load(f))

    if limite:
        items = items[:limite]
    return [{"id": f"mi-{i}", "question": it["question"], "attendu": it["attendu"],
             "sujet": it.get("sujet", "")}
            for i, it in enumerate(items)]
