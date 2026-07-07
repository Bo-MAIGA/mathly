"""Extraction robuste de JSON depuis une reponse LLM.

Les modeles renvoient souvent du JSON entoure de blocs ```json et truffe de
LaTeX : \\frac, \\neq, \\times... Certaines de ces sequences sont des
echappements JSON *valides* (\\f, \\n, \\t) et corrompent silencieusement les
formules au decodage ; les autres font echouer json.loads. Ce module gere les
deux cas.
"""
import json
import re


# Caracteres de controle qui n'ont aucune raison d'apparaitre dans du texte
# mathematique : leur presence trahit un \f (\frac), \b (\begin)... decode a
# tort comme echappement JSON au lieu d'une commande LaTeX.
_CONTROLES_SUSPECTS = ("\x0c", "\x08")


def _contient_controles(objet) -> bool:
    if isinstance(objet, str):
        return any(c in objet for c in _CONTROLES_SUSPECTS)
    if isinstance(objet, dict):
        return any(_contient_controles(v) for v in objet.values())
    if isinstance(objet, list):
        return any(_contient_controles(v) for v in objet)
    return False


def extraire_tableau_json(texte: str) -> list:
    """Extrait le premier tableau JSON d'une reponse LLM.

    Leve ValueError si aucun tableau n'est present, json.JSONDecodeError si
    le contenu reste indecodable apres reparation.
    """
    texte = re.sub(r"```(?:json)?", "", texte).strip("` \n")
    debut = texte.find("[")
    fin = texte.rfind("]")
    if debut == -1 or fin == -1:
        raise ValueError("Pas de tableau JSON dans la reponse")
    brut = texte[debut:fin + 1]

    try:
        resultat = json.loads(brut)
        # Parse reussi mais suspect : un \frac decode en formfeed+«rac» signifie
        # que le LaTeX n'etait pas echappe — on repare quand meme.
        if not _contient_controles(resultat):
            return resultat
    except json.JSONDecodeError:
        pass

    # On ne peut pas se limiter aux echappements invalides : \frac, \neq,
    # \times passent pour \f, \n, \t (valides) et seraient silencieusement
    # corrompus. On double donc TOUS les antislashs sauf devant une quote.
    repare = re.sub(r'\\(?!")', r"\\\\", brut)
    return json.loads(repare)
