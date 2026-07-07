"""Framework d'evaluation : metriques et verificateur symbolique."""
from evals import metrics
from evals.judge import verifier_sympy


def _r(correct, confiance=1.0, hallucination=False):
    return {"correct": correct, "confiance": confiance, "hallucination": hallucination}


def test_accuracy():
    assert metrics.accuracy([_r(True), _r(True), _r(False), _r(False)]) == 0.5
    assert metrics.accuracy([]) == 0.0


def test_brier_score_parfaitement_calibre():
    # Confiance 1.0 sur des reponses justes -> Brier = 0
    assert metrics.brier_score([_r(True, 1.0)] * 5) == 0.0
    # Confiance 1.0 sur des reponses fausses -> Brier = 1 (pire cas)
    assert metrics.brier_score([_r(False, 1.0)] * 5) == 1.0


def test_ece_detecte_la_surconfiance():
    surconfiant = [_r(False, 0.95)] * 10
    calibre = [_r(True, 0.95)] * 10
    assert metrics.ece(surconfiant) > metrics.ece(calibre)


def test_taux_hallucination():
    resultats = [_r(True), _r(True, hallucination=True)]
    assert metrics.taux_hallucination(resultats) == 0.5


def test_verifier_sympy_format_gsm8k():
    assert verifier_sympy("Le total est 72. #### 72", "#### 72") is True
    assert verifier_sympy("Le total est 71. #### 71", "#### 72") is False


def test_verifier_sympy_equivalence_symbolique():
    # 0.5 et 1/2 sont mathematiquement equivalents
    assert verifier_sympy("Resultat : 0.5", "#### 1/2") is True


def test_verifier_sympy_non_concluant():
    assert verifier_sympy("Je ne sais pas.", "#### 42") is None
