# Feuille de route — 1 mois pour un dossier d'admission

Objectif : transformer Mathly en projet de niveau « dossier d'école d'ingénieur » :
démontrable en ligne, mesuré, testé, documenté.

## Semaine 1 — Fiabilité prouvée ✅ (faite)

- [x] Suite de tests backend : 48 tests (sécurité, gamification, API, calcul
      symbolique, parseur JSON-LLM, métriques d'évaluation)
- [x] Intégration continue GitHub Actions : tests + build à chaque push
- [x] Refactor testabilité (`utils/json_llm.py`, SQLite de test)
- [ ] Pousser sur GitHub public → badge CI vert visible sur le README

## Semaine 2 — Résultats mesurés (le cœur du dossier)

- [ ] Lancer les évaluations réelles : `python -m evals.run_eval --benchmark
      gsm8k --limite 100 --juge` puis MATH et custom_mi
- [ ] Committer les JSON de résultats dans `evals/results/`
- [ ] Tableau de résultats dans le README : accuracy, calibration (Brier/ECE),
      taux d'hallucination — par benchmark et par mode pédagogique
- [ ] Comparer 2 configurations (Flash vs Flash-Lite, avec/sans RAG) : c'est
      une vraie démarche expérimentale, exactement ce qu'un jury attend

## Semaine 3 — Démo publique

- [ ] Déployer : Vercel (frontend) + Render (backend) + Neon (PostgreSQL)
- [ ] CORS configurable par variable d'environnement
- [ ] 5-10 vrais utilisateurs testeurs (camarades de classe) + retours écrits
- [ ] Captures d'écran dans le README + URL de démo

## Semaine 4 — Dossier et soutenance

- [ ] Rapport technique (8-12 pages) : problème, architecture (réutiliser le
      schéma du README), choix techniques justifiés, résultats d'évaluation,
      limites, perspectives
- [ ] Vidéo de démonstration de 3 minutes (parcours complet : question →
      document → devoir noté)
- [ ] Préparer les questions type jury : « pourquoi FastAPI ? », « comment
      gérez-vous les hallucinations ? » (→ evals), « coût à l'échelle ? »
      (→ analyse Gemini documentée)

## Arguments différenciants pour le jury

1. **Mesure de la qualité IA** : peu de candidats évaluent leur LLM
   (accuracy, calibration, hallucinations) — vous, si, avec code reproductible.
2. **Rigueur d'ingénierie** : 48 tests, CI, architecture en couches documentée.
3. **Bug non trivial résolu et testé** : la corruption silencieuse du LaTeX
   dans le JSON des LLM (`\frac` → formfeed) — excellent sujet de discussion.
4. **Impact social** : accès au tutorat de qualité au Burkina Faso, analyse
   de coût réaliste (~0,2-0,6 $/utilisateur actif/mois).
