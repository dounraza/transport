# Migration `CppCooperative`

Le script `server/prisma/scripts/migrate-cpp-cooperative-to-parse.ts` aligne la classe Parse `CppCooperative` sur les colonnes de la table Prisma `Cooperative`.

## Sécurité contre les doublons

- Les champs déjà présents dans Parse sont conservés.
- Les noms sont comparés sans tenir compte de la casse, des espaces ou des `_`.
- Les champs Parse réservés `objectId`, `createdAt` et `updatedAt` ne sont pas recréés ; une colonne Prisma homonyme est ajoutée sous `prisma_<nom>`.
- Le script est en mode aperçu par défaut et n’écrit rien dans Parse.

## Aperçu

```powershell
$env:DATABASE_URL="postgresql://postgres:<mot_de_passe>@localhost:5432/cpp"
npx tsx server/prisma/scripts/migrate-cpp-cooperative-to-parse.ts
```

## Application

Après vérification de la liste `duplicatesIgnored` et des champs à ajouter :

```powershell
npx tsx server/prisma/scripts/migrate-cpp-cooperative-to-parse.ts --apply
```

Cette migration modifie uniquement le schéma Parse `CppCooperative`. Elle ne copie pas encore les lignes de `Cooperative` ; la copie des données doit être une étape séparée et validée.
