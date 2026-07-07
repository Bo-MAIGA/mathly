"""Calcul symbolique : les 10 operations du service SymPy."""
import pytest

from services.sympy_service import calculer


def test_solve():
    assert set(eval(calculer("solve", "x^2 - 5x + 6")["resultat"])) == {2, 3}


def test_integrate_indefinie():
    assert calculer("integrate", "2x")["resultat"] == "x**2"


def test_integrate_definie():
    resultat = calculer("integrate", "x^2", bornes=[0, 1])["resultat"]
    assert resultat == "1/3"


def test_diff():
    assert calculer("diff", "x^3")["resultat"] == "3*x**2"


def test_limit():
    assert calculer("limit", "sin(x)/x", bornes=[0])["resultat"] == "1"


def test_simplify():
    assert calculer("simplify", "(x^2 - 1)/(x - 1)")["resultat"] == "x + 1"


def test_factor():
    assert calculer("factor", "x^2 - 4")["resultat"] == "(x - 2)*(x + 2)"


def test_latex_fourni():
    assert "\\" in calculer("integrate", "1/x")["latex"] or "log" in calculer("integrate", "1/x")["latex"]


def test_operation_inconnue():
    with pytest.raises(ValueError):
        calculer("teleporter", "x")
