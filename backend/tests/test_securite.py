"""Securite : hachage bcrypt et cycle de vie des tokens JWT."""
from security import creer_token, decoder_token, hasher_mot_de_passe, verifier_mot_de_passe


def test_hachage_verifie_le_bon_mot_de_passe():
    hache = hasher_mot_de_passe("secret123")
    assert hache != "secret123"
    assert verifier_mot_de_passe("secret123", hache)


def test_hachage_rejette_le_mauvais_mot_de_passe():
    hache = hasher_mot_de_passe("secret123")
    assert not verifier_mot_de_passe("autre", hache)


def test_deux_hachages_du_meme_mot_de_passe_different():
    # Le sel bcrypt doit rendre chaque hachage unique
    assert hasher_mot_de_passe("x") != hasher_mot_de_passe("x")


def test_token_aller_retour():
    token = creer_token(42)
    assert decoder_token(token) == 42


def test_token_corrompu_rejete():
    assert decoder_token("pas-un-jwt") is None
    token = creer_token(1)
    assert decoder_token(token[:-4] + "AAAA") is None
