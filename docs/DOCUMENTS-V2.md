# Gestion des documents V2

Menu « Documents V2 » (`/documents-v2`), à côté de la V1 inchangée. Routes : `server/src/routes/documentsV2.ts` (`/api/documents-v2/*`).
Démo : `npx tsx prisma/scripts/add-demo-documents-v2.ts` (après `add-demo-equipes.ts`).

## Référentiel unique, règles par profil

Chaque type de document (`TypeDocument`) précise :

| Règle | Effet |
|---|---|
| Détenu par | véhicule, chauffeur, propriétaire, membre de bureau, coopérative, **partenaire**, **organisation** |
| Obligatoire / facultatif | un document obligatoire absent est « manquant » ; un facultatif n'apparaît que s'il a été déposé |
| Validité (mois) | la date de fin est demandée au dépôt |
| Alerte (jours) | passage en « expire bientôt » (ex. assurance : 15 j, autorisation de gare : 45 j) |
| Exigé au départ | papier contrôlé par la gare avant le départ d'un véhicule |
| Types d'organisation | ex. « Autorisation d'exploitation » pour les gares seulement, « Statuts du collectif » pour les collectifs |
| Catégories de partenaire | ex. « Agrément assureur » pour les assureurs, « Agrément du centre de contrôle » pour les centres de contrôle technique |

États : valide, expire bientôt, expiré, manquant. Le super admin édite les règles (onglet « Référentiel et règles »).

## Vue par profil

| Profil | Onglets | Ce qu'il voit |
|---|---|---|
| Coopérative | Tableau de bord, Conformité, Échéancier (90 j), Documents de la coopérative, Référentiel | taux de conformité par titulaire, priorités, dépôt d'une nouvelle version depuis la liste (véhicule, membre ou coopérative), lien « Renouveler chez… » vers le service du partenaire qui délivre le document |
| Partenaire | Échéances chez vos adhérents, Mes documents, Référentiel | documents qu'il délivre (ex. visite technique pour le centre de contrôle), chez les coopératives adhérentes : renouvellements à proposer ; ses propres documents selon sa catégorie |
| Gare | Conformité, Mes documents, Référentiel | papiers **exigés au départ** des véhicules des coopératives rattachées, nombre de véhicules à bloquer par coopérative |
| Régulateur | idem | documents obligatoires des véhicules et chauffeurs des coopératives rattachées |
| Collectif | idem | documents obligatoires des coopératives membres et de leur flotte |
| Super admin | Synthèse, Conformité d'une coopérative, Référentiel et règles | taux de chaque coopérative, de chaque partenaire et organisation, règles |

## Confidentialité

- Les partenaires et organisations voient l'**état** et la date de validité, jamais les fichiers ni les numéros des documents des coopératives.
- Les documents propres (`DocumentEntite`) ne sont téléchargeables que par leur titulaire et le super admin (`/api/documents-v2/fichiers/:nom`).
- Les documents des véhicules et des membres restent dans leurs tables V1/V2 : la V2 les lit et y dépose les nouvelles versions par les routes existantes.
