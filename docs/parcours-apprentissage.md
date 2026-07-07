# Parcours d'apprentissage — maîtriser SON projet en 4 semaines

> Règle d'or : chaque jour, 2-3 h. D'abord comprendre un morceau de VOTRE code,
> ensuite le modifier pour prouver que vous avez compris. Si vous ne pouvez pas
> le modifier, vous ne l'avez pas encore compris.

## Méthode quotidienne (la boucle)

1. **Lire** le fichier du jour (ils sont courts : 30-150 lignes)
2. **Interroger** : demandez à une IA « explique-moi ce fichier ligne par ligne
   comme à un débutant » — puis reposez des questions jusqu'à zéro zone d'ombre
3. **Modifier** : faites le mini-défi du jour (casser, réparer, ajouter)
4. **Raconter** : écrivez 5 lignes dans un carnet — « aujourd'hui j'ai compris
   que… ». C'est ce carnet qui vous préparera à l'oral.

---

## Semaine 1 — Le squelette : comment une app web fonctionne

**Concepts** : client/serveur, HTTP (GET/POST, codes 200/401/404), JSON, API.

| Jour | Fichier à décortiquer | Mini-défi |
|---|---|---|
| 1 | `backend/main.py` | Ajoutez une route `GET /api/bonjour` qui renvoie votre nom. Testez sur http://localhost:8000/docs |
| 2 | `backend/routes/auth.py` (inscription) | Changez le message d'erreur « Email deja utilise ». Comprenez le code 409 |
| 3 | `backend/security.py` | Expliquez à voix haute : pourquoi hacher un mot de passe ? Pourquoi un sel ? Qu'y a-t-il DANS un token JWT ? (collez-en un sur jwt.io) |
| 4 | `backend/models.py` (3 premières tables) | Ajoutez un champ `ville` à Utilisateur. Pourquoi faut-il une ForeignKey sur Chat ? |
| 5 | `backend/routes/chats.py` | Suivez une requête de bout en bout : bouton « + Nouvelle conversation » → route → base. Dessinez le trajet sur papier |
| 6 | `backend/tests/test_api.py` | Lancez `pytest`. Cassez volontairement une route, regardez le test échouer, réparez |
| 7 | **Révision** | Sans regarder : redessinez l'architecture (frontend → API → base). Expliquez-la à quelqu'un |

**Ressource d'appoint** : n'importe quel cours « Python pour débutants » (variables,
fonctions, dictionnaires, classes) en parallèle, 30 min/jour.

## Semaine 2 — Le cerveau : l'IA et les données

**Concepts** : appel d'API externe, prompt système, streaming, embeddings, RAG.

| Jour | Fichier | Mini-défi |
|---|---|---|
| 8 | `backend/agents/prompts.py` | Ajoutez un 7ᵉ mode pédagogique « rappeur » (explications en rimes). Testez-le dans le chat ! |
| 9 | `backend/services/llm_service.py` | Expliquez le mécanisme de repli Gemini→Claude. Que se passe-t-il si les deux échouent ? |
| 10 | `backend/routes/messages.py` | C'est le fichier le plus riche. Pourquoi le streaming (SSE) plutôt qu'attendre la réponse complète ? |
| 11 | `backend/services/rag_service.py` | Expliquez avec vos mots : c'est quoi un embedding ? Pourquoi découper en chunks ? Pourquoi la limite de 100 par lot ? |
| 12 | `backend/services/gamification_service.py` | Modifiez la courbe de niveaux. Pourquoi une courbe exponentielle plutôt que linéaire ? (psychologie + rétention) |
| 13 | `backend/utils/json_llm.py` + son test | **L'histoire du bug LaTeX** : racontez-la par écrit en 10 lignes. C'est votre meilleure anecdote d'entretien |
| 14 | **Révision** | Expliquez le trajet complet d'une question avec document joint : upload → extraction → contexte → prompt → streaming → XP |

## Semaine 3 — Le visage : le frontend + déploiement

**Concepts** : composant React, état (useState), effet (useEffect), TypeScript.

| Jour | Fichier | Mini-défi |
|---|---|---|
| 15 | `frontend/src/lib/api.ts` | Où le token est-il stocké ? Ajouté aux requêtes ? Que se passe-t-il sur un 401 ? |
| 16 | `frontend/src/app/connexion/page.tsx` | Changez un texte, une couleur. Comprenez useState(erreur) |
| 17 | `frontend/src/app/chat/page.tsx` (moitié 1) | Suivez `envoyerContenu` : pourquoi la bulle assistant se remplit-elle progressivement ? |
| 18 | `frontend/src/components/Pomodoro.tsx` | Changez les presets (ex. 45/15). Comprenez le setInterval et le nettoyage |
| 19-20 | **Déploiement** (suivez `docs/feuille-de-route-1-mois.md` sem. 3) | Mettez le site EN LIGNE (Vercel+Render+Neon). Rien ne vaut « voici l'URL » devant un jury |
| 21 | **Révision** | Faites tester l'app par 2 amis, notez leurs retours par écrit |

## Semaine 4 — La preuve : évaluations + dossier

| Jour | Tâche |
|---|---|
| 22-23 | Lancez les évals (`python -m evals.run_eval --benchmark gsm8k --limite 100`), committez les résultats, ajoutez le tableau au README. Comprenez chaque métrique : accuracy (justesse), Brier/ECE (l'IA sait-elle quand elle doute ?), hallucinations |
| 24-26 | Rédigez le rapport (8-12 p.) : problème → architecture → choix justifiés → résultats mesurés → limites → suite. Votre carnet des 3 semaines EST le brouillon |
| 27 | Vidéo démo 3 min : inscription → question de maths → document joint → devoir composé au clavier KaTeX → note /20 |
| 28-30 | **Simulation d'oral** : faites-vous interroger (par une IA ou un proche) sur les 20 questions ci-dessous, en boucle, jusqu'à fluidité |

## Les 20 questions que le jury posera

Architecture : 1. Que se passe-t-il quand j'appuie sur Envoyer ? 2. Pourquoi
séparer frontend et backend ? 3. Pourquoi PostgreSQL et pas un fichier ?
4. C'est quoi une API REST ?

Sécurité : 5. Où sont stockés les mots de passe ? 6. C'est quoi un JWT ?
7. Comment empêchez-vous un utilisateur de lire les conversations d'un autre ?
8. C'est quoi CORS (et le bug que vous avez eu) ?

IA : 9. Comment l'IA connaît-elle le contenu de mon PDF ? 10. C'est quoi un
embedding ? 11. Que faites-vous contre les hallucinations ? 12. Pourquoi deux
modèles (Gemini + Claude) ? 13. Combien ça coûte pour 100 utilisateurs ?

Qualité : 14. À quoi servent vos 48 tests ? 15. C'est quoi la CI ? 16. Racontez
un bug difficile (→ LaTeX/JSON). 17. Comment mesurez-vous que l'IA répond juste ?

Recul : 18. Qu'avez-vous fait vous-même vs avec l'IA ? (répondez avec fierté et
précision) 19. Quelles limites du projet ? 20. Que feriez-vous avec 6 mois de plus ?

## Utilisez Mathly pour préparer les maths du concours

Le projet est aussi votre outil de révision : importez vos annales dans le
Studio, générez des devoirs, composez au clavier KaTeX, faites-vous noter.
Un candidat qui révise son concours AVEC l'outil qu'il a construit — c'est
une histoire que le jury retient.
