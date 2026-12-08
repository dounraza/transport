# Alignement Parse / Prisma

Ce fichier décrit le contrôle préalable avant toute synchronisation. Le script `server/prisma/scripts/audit-parse-prisma.ts` est **en lecture seule** et écrit son résultat dans `docs/parse-prisma-audit.json`.

## Source de connexion

- Parse : classe `_User`, application et URL définies par `PARSE_*`.
- Prisma : PostgreSQL défini par `DATABASE_URL`.
- Le mot de passe reste dans Parse ; il ne doit pas être copié dans Prisma.

## Correspondance obligatoire

| Parse `_User` | Prisma | Règle |
|---|---|---|
| `username` | `User.username` | doit correspondre, sans différence de casse |
| `fullName` | `User.displayName` | nom affiché |
| `role` | `User.role` | rôle CPP-Transport valide |
| `cooperativeId` | `User.cooperativeId` et `Cooperative.id` | obligatoire pour `COOPERATIVE` |

Le champ `cooperativeId` doit être l’identifiant de la coopérative dans Prisma. Le script signale les utilisateurs Parse sans utilisateur Prisma correspondant, les rôles différents et les coopératives inexistantes.

## Validation

```powershell
npm exec --workspace server -- tsx prisma/scripts/audit-parse-prisma.ts
```

Le rapport doit être vérifié avant toute commande d’écriture ou de migration de comptes.
