# ∑ Mathly — AI Math Chatbot

Assistant IA de mathématiques avec pédagogie adaptative, calcul symbolique, RAG sur documents de cours et gamification. Implémentation du cahier des charges technique v3.0.

## Fonctionnalités

- **6 modes pédagogiques** : Standard, Socratique, Indice, Enfant, Professeur, Vérification
- **6 agents spécialisés** : Général, Algèbre, Analyse, Géométrie, Probabilités, Informatique (36 combinaisons)
- **10 niveaux académiques** : BEPC → Doctorat → Recherche
- **IA double fournisseur** : Google Gemini 2.5 Flash (principal) + Claude Haiku (fallback), orchestrés via LangChain
- **Streaming SSE** : réponses en temps réel, chunk par chunk
- **Calcul symbolique SymPy** : solve, integrate, diff, limit, simplify, expand, factor, series, matrix, evaluate
- **Traçage Matplotlib** : graphes de fonctions côté serveur, export base64
- **RAG ChromaDB** : indexation de PDF de cours + injection de contexte (embeddings Google text-embedding-004)
- **Gamification** : XP, 10 niveaux, 16 badges, streak quotidien, classement TOP 10
- **Dashboard analytique** : activité 30 jours, répartition par agent/mode, progression (Chart.js)
- **Rendu LaTeX** : KaTeX côté frontend
- **Objectifs quotidiens** : CRUD + suivi de progression
- **Administration** : gestion utilisateurs, statistiques globales, modules IA

## Pile technologique

| Couche | Technologie |
|---|---|
| Backend API | FastAPI 0.115+ / Python 3.11+ |
| ORM / BDD | SQLAlchemy 2.0 / PostgreSQL 15 (15 tables) |
| IA | LangChain + Gemini 2.5 Flash + Claude Haiku |
| Math | SymPy 1.12+ / Matplotlib 3.8+ |
| RAG | ChromaDB + text-embedding-004 |
| Frontend | HTML/CSS/JS vanilla + Bootstrap 5 + KaTeX + Chart.js |
| Infra | Docker Compose + Nginx |

## Démarrage rapide

### Avec Docker (recommandé)

```bash
cp backend/.env.example backend/.env   # renseigner GOOGLE_API_KEY (et ANTHROPIC_API_KEY)
docker compose up --build
```

- Frontend : http://localhost:8080
- API + docs Swagger : http://localhost:8000/docs

### En local (développement)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                    # renseigner les clés API + DATABASE_URL
python seed.py                          # admin + modules IA par défaut
uvicorn main:app --reload
```

Puis servir `frontend/` avec n'importe quel serveur statique :

```bash
cd frontend && python -m http.server 8080
```

## Structure du projet

```
backend/
├── main.py                  # Point d'entrée FastAPI
├── models.py                # 15 tables SQLAlchemy (ERD v3.0)
├── schemas.py               # Validation Pydantic
├── security.py              # JWT + bcrypt
├── agents/prompts.py        # 6 modes × 6 agents = 36 prompts système
├── services/
│   ├── llm_service.py       # LangChain : Gemini + fallback Claude, streaming
│   ├── sympy_service.py     # 10 opérations de calcul symbolique
│   ├── plot_service.py      # Matplotlib Agg → base64
│   ├── rag_service.py       # ChromaDB : indexation PDF + recherche sémantique
│   └── gamification_service.py  # XP / niveaux / badges / streak
└── routes/                  # auth, chats, messages (SSE), calcul, documents,
                             # gamification, objectifs, parametres, analytics,
                             # admin, recherche
frontend/
├── index.html               # Interface de chat
├── pages/                   # connexion, inscription, dashboard, paramètres
└── js/                      # api (client + SSE), auth, chat, dashboard
```

## Feuille de route

- [ ] Annales d'examens (objectif : 500+ questions)
- [ ] OCR photo d'exercice (Google Vision API)
- [ ] Flashcards & quiz générés depuis les documents
- [ ] Collaboration temps réel (WebSockets, groupes d'étude)
- [ ] 2FA / OAuth Google
- [ ] Mémoire LangChain persistante (Redis)
