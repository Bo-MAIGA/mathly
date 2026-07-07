"""Repetition espacee — algorithme SM-2 (celui d'Anki), adapte au binaire
reussi/rate. C'est la mecanique la plus validee scientifiquement pour ancrer
durablement une notion : re-tester juste avant l'oubli, a intervalles croissants.
"""
from __future__ import annotations

FACILITE_MIN = 1.3
FACILITE_DEFAUT = 2.5
# Maitrise : au moins 4 rappels reussis d'affilee ET un intervalle >= 21 jours
REPETITIONS_MAITRISE = 4
INTERVALLE_MAITRISE = 21


def planifier(facilite: float, intervalle_jours: int, repetitions: int,
              succes: bool) -> tuple[float, int, int, bool]:
    """Calcule le prochain etat (facilite, intervalle, repetitions, maitrisee).

    - Echec : on repart de zero (revision demain), la carte devient un peu
      plus « difficile » (facilite reduite -> intervalles futurs plus serres).
    - Succes : intervalles 1 j, 3 j, puis intervalle x facilite.
    """
    if not succes:
        return max(FACILITE_MIN, round(facilite - 0.2, 2)), 1, 0, False

    repetitions += 1
    if repetitions == 1:
        intervalle = 1
    elif repetitions == 2:
        intervalle = 3
    else:
        intervalle = max(1, round(intervalle_jours * facilite))

    facilite = round(facilite + 0.05, 2)
    maitrisee = repetitions >= REPETITIONS_MAITRISE and intervalle >= INTERVALLE_MAITRISE
    return facilite, intervalle, repetitions, maitrisee
