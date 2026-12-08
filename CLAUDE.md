# CPP-Transport — consignes

- Référence fonctionnelle : `docs/SPEC.md` (dont §7 et §10.2 : défauts de l'existant à NE PAS reproduire).
- Interface et messages en français.
- Toute route API filtre par coopérative via `coopScope(req)` / `coopForWrite(req)` (`server/src/auth.ts`). Jamais de données d'une autre coopérative ; champs terminal (`imei`, `wallet`) réservés à `ADMIN`.
- Toute nouvelle route : test d'isolation dans `server/src/api.test.ts`.
- Front : chaque écran utilise `QueryState` (chargement, erreur avec « Réessayer », état vide) ; pagination et recherche côté serveur.
- Ports : API 4000, web 5180, PostgreSQL 5433 (docker compose).
