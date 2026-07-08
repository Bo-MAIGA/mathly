"""Orchestration LLM via LangChain : Gemini (principal) + Claude Haiku (fallback)."""
import asyncio
import logging
from collections.abc import AsyncIterator

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from agents import construire_prompt_systeme
from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# Delai maximal tolere pour chaque chunk (premier compris). Sans ce garde-fou,
# un reseau lent ou une API qui ne repond plus bloque le chat indefiniment —
# c'etait la cause du "ca charge et ne repond jamais".
DELAI_MAX_PAR_CHUNK = 25.0


async def _streamer_avec_timeout(llm, messages):
    """Consomme le flux LLM en imposant un timeout a CHAQUE chunk (pas
    seulement au premier) : un modele qui se met a trainer en cours de
    reponse doit egalement declencher le repli, pas seulement un blocage
    au demarrage."""
    iterateur = llm.astream(messages).__aiter__()
    while True:
        try:
            chunk = await asyncio.wait_for(iterateur.__anext__(), timeout=DELAI_MAX_PAR_CHUNK)
        except StopAsyncIteration:
            return
        yield chunk


def _gemini():
    from langchain_google_genai import ChatGoogleGenerativeAI
    return ChatGoogleGenerativeAI(
        model=settings.gemini_model,
        google_api_key=settings.google_api_key,
        temperature=0.7,
    )


def _claude():
    from langchain_anthropic import ChatAnthropic
    return ChatAnthropic(
        model=settings.claude_model,
        api_key=settings.anthropic_api_key,
        temperature=0.7,
        max_tokens=4096,
    )


def _construire_messages(historique: list[dict], question: str, mode: str, agent: str,
                         niveau: str, contexte_rag: str | None):
    messages = [SystemMessage(content=construire_prompt_systeme(mode, agent, niveau, contexte_rag))]
    for m in historique:
        cls = HumanMessage if m["role"] == "user" else AIMessage
        messages.append(cls(content=m["contenu"]))
    messages.append(HumanMessage(content=question))
    return messages


async def generer_reponse_stream(
    question: str,
    historique: list[dict],
    mode: str = "standard",
    agent: str = "general",
    niveau: str = "terminale",
    contexte_rag: str | None = None,
) -> AsyncIterator[tuple[str, str]]:
    """Streame la reponse en chunks (modele_utilise, texte).

    Fallback vers Claude UNIQUEMENT si Gemini echoue avant d'avoir emis le
    moindre chunk (sinon on melangerait deux debuts de reponse differents).
    Chaque chunk est borne par un timeout : plus de blocage indefini.
    """
    messages = _construire_messages(historique, question, mode, agent, niveau, contexte_rag)
    dejarecu = False

    try:
        llm = _gemini()
        async for chunk in _streamer_avec_timeout(llm, messages):
            if chunk.content:
                dejarecu = True
                yield settings.gemini_model, chunk.content
        return
    except Exception as exc:
        if dejarecu:
            logger.error("Gemini interrompu en cours de reponse : %s", exc)
            raise
        logger.warning("Gemini indisponible (%s), bascule vers Claude", exc)

    llm = _claude()
    async for chunk in _streamer_avec_timeout(llm, messages):
        if chunk.content:
            texte = chunk.content if isinstance(chunk.content, str) else "".join(
                p.get("text", "") for p in chunk.content if isinstance(p, dict)
            )
            if texte:
                yield settings.claude_model, texte


async def generer_reponse(question: str, historique: list[dict] | None = None,
                          mode: str = "standard", agent: str = "general",
                          niveau: str = "terminale", contexte_rag: str | None = None) -> tuple[str, str]:
    """Version non-streamee : retourne (modele_utilise, reponse complete)."""
    modele, morceaux = "", []
    async for m, texte in generer_reponse_stream(question, historique or [], mode, agent, niveau, contexte_rag):
        modele = m
        morceaux.append(texte)
    return modele, "".join(morceaux)
