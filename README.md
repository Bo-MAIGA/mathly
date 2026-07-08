<div align="center">

# ∑ Mathly

**Le tuteur de mathématiques IA — du BEPC au doctorat.**

Chat pédagogique adaptatif · Studio de révision (résumés, flashcards, quiz, devoirs notés) · Calcul symbolique · Gamification

![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)
![CI](https://github.com/Bo-MAIGA/mathly/actions/workflows/ci.yml/badge.svg)
![Tests](https://img.shields.io/badge/tests-62%20passants-brightgreen)
![License](https://img.shields.io/badge/licence-MIT-green)

</div>

---

## Pourquoi Mathly ?

Les étudiants n'ont pas tous accès à un professeur particulier. Mathly met un tuteur exigeant et patient dans chaque navigateur : il explique à votre niveau, interroge vos propres documents de cours, génère des devoirs qu'il corrige et note, et transforme la régularité en progression mesurable.

## Fonctionnalités

| | Fonctionnalité | Détails |
|---|---|---|
| 💬 | **Chat pédagogique** | 6 modes (Standard, Socratique, Indice, Enfant, Professeur, Vérification) × 6 agents spécialisés (Algèbre, Analyse, Géométrie, Probabilités, Informatique, Général), streaming temps réel |
| 📎 | **Vos documents** | Joignez un PDF, DOCX ou une photo de cours dans le chat et posez vos questions dessus (RAG ChromaDB + injection garantie du document joint) |
| 🎙 | **Saisie vocale** | Dictez vos questions en français (Web Speech API) |
| 📚 | **Studio** | Par source : résumé structuré, flashcards 3D, quiz QCM corrigé et noté, devoir complet |
| 📝 | **Devoirs notés** | Énoncé et corrigé générés séparément, composition de copie avec **clavier mathématique KaTeX** (aperçu en direct), correction IA notée /20, export PDF |
| 🧮 | **Calcul symbolique** | 10 opérations SymPy (solve, integrate, diff, limit…) + tracé Matplotlib |
| 🏆 | **Gamification** | XP, 10 niveaux à courbe exponentielle (Novice → Légende), 16 badges, série quotidienne, classement |
| 🍅 | **Pomodoro** | Minuteur intégré (25/5, 50/10), panneau déplaçable, +20 XP par cycle |
| 📊 | **Statistiques** | Activité 30 jours, temps d'étude réel mesuré, répartition par agent/mode, progression |
| 🌙 | **Mode sombre** | Complet, appliqué instantanément |
| 🛡 | **Administration** | Gestion des comptes, statistiques globales, modules IA |

## Architecture

```
┌─────────────────────┐         ┌──────────────────────────┐
│  Frontend Next.js 14 │  HTTP   │     Backend FastAPI       │
│  TypeScript · React  │────────▶│  SQLAlchemy · JWT · SSE   │
│  Bootstrap · KaTeX   │◀────────│                           │
└─────────────────────┘   SSE    └────────────┬─────────────┘
                                              │
                     ┌────────────────────────┼────────────────────────┐
                     ▼                        ▼                        ▼
            ┌──────────────┐        ┌─────────────────┐      ┌──────────────────┐
            │ PostgreSQL 15│        │ ChromaDB (RAG)  │      │  LangChain LLM   │
            │  15 tables   │        │ + embeddings    │      │ Gemini 2.5 Flash │
            └──────────────┘        │   Google        │      │ ↳ Claude (repli) │
                                    └─────────────────┘      └──────────────────┘
```

## Démarrage rapide

**Prérequis** : Python 3.11+, Node.js 18+, PostgreSQL 15, une clé API [Google Gemini](https://aistudio.google.com/apikey) (gratuite).

**1 — Base de données**
```bash
psql -U postgres -c "CREATE USER mathly WITH PASSWORD 'mathly';"
psql -U postgres -c "CREATE DATABASE mathly OWNER mathly;"
```

**2 — Backend** (terminal 1)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows : .venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env        # renseigner GOOGLE_API_KEY et SECRET_KEY
python seed.py              # compte admin + modules IA
uvicorn main:app --reload
```

**3 — Frontend** (terminal 2)
```bash
cd frontend
npm install
npm run build && npm start   # ou `npm run dev` pour développer
```

➜ Application : **http://localhost:3000** · API : http://localhost:8000/docs

## Configuration (`backend/.env`)

| Variable | Requis | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | `postgresql://mathly:mathly@localhost:5432/mathly` |
| `SECRET_KEY` | ✅ | Secret JWT — changez-le en production |
| `GOOGLE_API_KEY` | ✅ | Clé Gemini (chat, Studio, embeddings, vision) |
| `ANTHROPIC_API_KEY` | — | Repli Claude si Gemini est indisponible |
| `GEMINI_MODEL` | — | Défaut : `gemini-2.5-flash` |

## Structure du projet

```
backend/
├── main.py                    Point d'entrée FastAPI
├── models.py                  15 tables SQLAlchemy
├── agents/prompts.py          6 modes × 6 agents = 36 prompts système
├── services/
│   ├── llm_service.py         LangChain : Gemini + repli Claude, streaming
│   ├── rag_service.py         ChromaDB : PDF/DOCX/image → chunks → embeddings
│   ├── sympy_service.py       Calcul symbolique
│   ├── plot_service.py        Matplotlib → base64
│   └── gamification_service.py XP · niveaux · badges · série
└── routes/                    auth · chats · messages (SSE) · studio ·
                               documents · gamification · analytics · admin
frontend/src/
├── app/                       /chat · /studio · /dashboard · /parametres · /admin
├── components/                AppShell · ClavierMaths · Pomodoro · RenduMaths · Icone
└── lib/                       client API (fetch + SSE) · auth · thème
evals/                         Benchmarks (GSM8K, MATH, custom) · juge SymPy + LLM
```

## Tests & intégration continue

```bash
cd backend && python -m pytest tests/ -v     # 62 tests : securite, API, gamification, SymPy, parseur LLM, metriques, revision espacee, timeout LLM
```
Chaque push déclenche la CI GitHub Actions : suite pytest + build TypeScript strict du frontend.

## Évaluation du pipeline

```bash
python -m evals.run_eval --benchmark custom_mi --limite 10
python -m evals.run_eval --benchmark gsm8k --limite 50 --juge
```
Métriques : accuracy, Brier score, ECE, taux d'hallucination. Résultats JSON versionnés (timestamp + commit) dans `evals/results/`.

## Feuille de route

- [ ] Notifications élégantes (toasts) et récupération de mot de passe
- [ ] Annales d'examens (objectif : 500+ questions)
- [ ] Tests automatisés (pytest + Playwright)
- [ ] Groupes d'étude temps réel (WebSockets)
- [ ] Mode hors-ligne (modèle local en repli)

## Licence

MIT — utilisez, modifiez, partagez librement.
