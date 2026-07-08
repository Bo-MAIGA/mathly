"""Preuve du correctif anti-blocage : simule des LLM lents/bloques sans
depenser le moindre appel reseau ni cle API reelle."""
import asyncio

import pytest

from services import llm_service


class _FauxChunk:
    def __init__(self, content):
        self.content = content


class _FauxLLMRapide:
    """Simule un LLM qui repond normalement, chunk par chunk."""

    def __init__(self, morceaux):
        self._morceaux = morceaux

    async def astream(self, messages):
        for morceau in self._morceaux:
            yield _FauxChunk(morceau)


class _FauxLLMMuet:
    """Simule un LLM qui ne repond jamais (reseau mort, API en panne)."""

    async def astream(self, messages):
        await asyncio.sleep(10)  # largement au-dela du timeout de test
        yield _FauxChunk("jamais atteint")


class _FauxLLMBloqueEnCours:
    """Emet un premier chunk credible, puis se bloque a son tour."""

    async def astream(self, messages):
        yield _FauxChunk("Début de réponse")
        await asyncio.sleep(10)
        yield _FauxChunk("jamais atteint")


# --- Le garde-fou de bas niveau : _streamer_avec_timeout ---

def test_llm_muet_declenche_bien_le_timeout(monkeypatch):
    monkeypatch.setattr(llm_service, "DELAI_MAX_PAR_CHUNK", 0.05)

    async def executer():
        with pytest.raises(asyncio.TimeoutError):
            async for _ in llm_service._streamer_avec_timeout(_FauxLLMMuet(), []):
                pass

    asyncio.run(executer())


def test_llm_normal_n_est_jamais_interrompu(monkeypatch):
    monkeypatch.setattr(llm_service, "DELAI_MAX_PAR_CHUNK", 2.0)

    async def executer():
        llm = _FauxLLMRapide(["Bon", "jour"])
        morceaux = [c.content async for c in llm_service._streamer_avec_timeout(llm, [])]
        assert morceaux == ["Bon", "jour"]

    asyncio.run(executer())


# --- Le comportement de bout en bout : generer_reponse_stream ---

def test_gemini_muet_bascule_automatiquement_vers_claude(monkeypatch):
    monkeypatch.setattr(llm_service, "DELAI_MAX_PAR_CHUNK", 0.05)
    monkeypatch.setattr(llm_service, "_gemini", lambda: _FauxLLMMuet())
    monkeypatch.setattr(llm_service, "_claude",
                        lambda: _FauxLLMRapide(["Réponse ", "de secours"]))

    async def executer():
        return await llm_service.generer_reponse("Question test")

    modele, texte = asyncio.run(executer())
    assert texte == "Réponse de secours"
    assert modele == llm_service.settings.claude_model


def test_gemini_interrompu_en_cours_ne_bascule_pas_et_signale_l_erreur(monkeypatch):
    """Cas subtil verifie explicitement : si Gemini a deja commence a
    repondre puis se bloque, on NE bascule PAS silencieusement vers Claude
    (ce qui melangerait deux debuts de reponse) — on remonte l'erreur."""
    monkeypatch.setattr(llm_service, "DELAI_MAX_PAR_CHUNK", 0.05)
    monkeypatch.setattr(llm_service, "_gemini", lambda: _FauxLLMBloqueEnCours())
    monkeypatch.setattr(llm_service, "_claude",
                        lambda: _FauxLLMRapide(["ne doit jamais servir"]))

    async def executer():
        morceaux = []
        async for _, texte in llm_service.generer_reponse_stream("Question", []):
            morceaux.append(texte)
        return morceaux

    with pytest.raises(asyncio.TimeoutError):
        asyncio.run(executer())


def test_delai_par_defaut_est_raisonnable():
    # Garde-fou de non-regression : si quelqu'un modifie la constante par
    # inadvertance, ce test attire l'attention (ni instantane, ni trop long).
    assert 5.0 <= llm_service.DELAI_MAX_PAR_CHUNK <= 60.0
