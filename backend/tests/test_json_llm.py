"""Parseur JSON-LLM : le bug LaTeX qui cassait quiz et flashcards."""
import pytest

from utils.json_llm import extraire_tableau_json


def test_json_propre():
    assert extraire_tableau_json('[{"a": 1}]') == [{"a": 1}]


def test_bloc_markdown_json():
    assert extraire_tableau_json('```json\n[{"a": 1}]\n```') == [{"a": 1}]


def test_texte_autour_du_tableau():
    assert extraire_tableau_json('Voici : [{"a": 1}] Voila.') == [{"a": 1}]


def test_latex_echappement_invalide():
    # \sqrt n'est pas un echappement JSON valide -> json.loads strict echoue
    brut = '[{"q": "Calculer $\\sqrt{4}$"}]'
    assert extraire_tableau_json(brut)[0]["q"] == "Calculer $\\sqrt{4}$"


def test_latex_echappement_valide_mais_corrupteur():
    # \frac passe pour \f (formfeed, echappement JSON *valide*) : json strict
    # decoderait sans erreur mais en corrompant la formule. Le parseur doit
    # detecter le caractere de controle suspect et reparer.
    brut = '[{"q": "$\\frac{1}{2}$ et $\\neq$ et $\\times$"}]'
    resultat = extraire_tableau_json(brut)[0]["q"]
    assert resultat == "$\\frac{1}{2}$ et $\\neq$ et $\\times$"
    assert "\x0c" not in resultat


def test_latex_mixte_repare_integralement():
    brut = '[{"q": "$\\sqrt{x}$ puis $\\frac{1}{2}$ puis $\\neq$"}]'
    resultat = extraire_tableau_json(brut)[0]["q"]
    assert resultat == "$\\sqrt{x}$ puis $\\frac{1}{2}$ puis $\\neq$"


def test_sans_tableau_leve_valueerror():
    with pytest.raises(ValueError):
        extraire_tableau_json("Aucun JSON ici.")
