"""Orchestration LLM via LangChain : Gemini (principal) + Claude Haiku (fallback)."""
import logging
from collections.abc import AsyncIterator

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from agents import construire_prompt_systeme
from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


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
    """Streame la reponse en chunks (modele_utilise, texte). Fallback Claude si Gemini echoue."""
    messages = _construire_messages(historique, question, mode, agent, niveau, contexte_rag)

    try:
        llm = _gemini()
        async for chunk in llm.astream(messages):
            if chunk.content:
                yield settings.gemini_model, chunk.content
        return
    except Exception as exc:
        logger.warning("Gemini indisponible (%s), bascule vers Claude", exc)

    llm = _claude()
    async for chunk in llm.astream(messages):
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
