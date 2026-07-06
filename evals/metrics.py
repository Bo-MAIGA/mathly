"""Metriques d'evaluation : Accuracy, Brier Score, ECE, Hallucination Rate.

Chaque resultat individuel est un dict :
  {"correct": bool, "confiance": float in [0,1], "hallucination": bool}
"""
from __future__ import annotations


def accuracy(resultats: list[dict]) -> float:
    """Proportion de reponses correctes."""
    if not resultats:
        return 0.0
    return sum(1 for r in resultats if r["correct"]) / len(resultats)


def brier_score(resultats: list[dict]) -> float:
    """Moyenne de (confiance - correct)^2 — plus bas = mieux calibre (0 = parfait)."""
    if not resultats:
        return 0.0
    return sum((r["confiance"] - (1.0 if r["correct"] else 0.0)) ** 2
               for r in resultats) / len(resultats)


def ece(resultats: list[dict], n_bins: int = 10) -> float:
    """Expected Calibration Error : ecart moyen pondere entre confiance et accuracy par bin."""
    if not resultats:
        return 0.0
    bins: list[list[dict]] = [[] for _ in range(n_bins)]
    for r in resultats:
        index = min(int(r["confiance"] * n_bins), n_bins - 1)
        bins[index].append(r)

    total = len(resultats)
    erreur = 0.0
    for contenu in bins:
        if not contenu:
            continue
        confiance_moyenne = sum(r["confiance"] for r in contenu) / len(contenu)
        accuracy_bin = sum(1 for r in contenu if r["correct"]) / len(contenu)
        erreur += (len(contenu) / total) * abs(confiance_moyenne - accuracy_bin)
    return erreur


def taux_hallucination(resultats: list[dict]) -> float:
    """Proportion de reponses signalees comme contenant une hallucination
    (affirmation mathematique fausse ou inventee) par le juge."""
    if not resultats:
        return 0.0
    return sum(1 for r in resultats if r.get("hallucination")) / len(resultats)


def rapport(resultats: list[dict]) -> dict:
    """Toutes les metriques d'un coup."""
    return {
        "n": len(resultats),
        "accuracy": round(accuracy(resultats), 4),
        "brier_score": round(brier_score(resultats), 4),
        "ece": round(ece(resultats), 4),
        "taux_hallucination": round(taux_hallucination(resultats), 4),
    }
