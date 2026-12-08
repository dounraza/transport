# Services partenaires — création et utilisation

Ce document décrit comment créer un service partenaire et le rendre visible aux coopératives.

## 1. Parcours fonctionnel

1. L’administrateur crée un partenaire.
2. L’administrateur ajoute une ou plusieurs opérations à ce partenaire.
3. Les données sont synchronisées vers Parse.
4. La coopérative ouvre le menu **Services**.
5. Elle voit les partenaires compatibles avec ses activités.
6. Elle peut consulter le service, adhérer et utiliser ses opérations.

## 2. Classes Parse utilisées

| Classe Parse | Utilisation | Identifiants |
|---|---|---|
| `Partenaire` | Service proposé par l’administrateur | `objectId`, `prismaId` sont des chaînes |
| `OperationService` | Opération proposée par un partenaire | `partenaireId` est une chaîne |
| `AdhesionService` | Adhésion d’une coopérative | `cooperativeId` et `partenaireId` sont des chaînes |
| `CppCooperative` | Activités de la coopérative | `objectId`, `typesLignes` |

Les relations ne sont pas des pointeurs Parse dans ces classes. Elles sont conservées sous forme de chaînes :

```json
{
  "cooperativeId": "8wDBoiCXLL",
  "partenaireId": "dd9jdHtjtf"
}
```

## 3. Créer un partenaire

Depuis le compte administrateur :

1. Ouvrir **Administration → Services → Partenaires et opérations**.
2. Cliquer sur **Nouveau partenaire**.
3. Renseigner au minimum :
   - code unique ;
   - nom ;
   - catégorie ;
   - conditions générales d’au moins 20 caractères.
4. Laisser **Actif** activé.
5. Renseigner les activités concernées.

Si aucune activité n’est sélectionnée, le partenaire est prévu pour toutes les activités. Une coopérative dont `typesLignes` n’est pas encore renseigné voit également les services pendant la migration.

## 4. Créer une opération

Dans la fiche du partenaire :

1. Ouvrir l’onglet **Paramétrage**.
2. Cliquer sur **Nouvelle opération**.
3. Renseigner :
   - code de l’opération ;
   - libellé ;
   - type (`SOUSCRIPTION`, `DEMANDE`, `DECLARATION`, etc.) ;
   - cible (`COOPERATIVE`, `CHAUFFEUR`, `VEHICULE`, etc.) ;
   - prix, ou cocher **Gratuit** / **Montant variable** ;
   - modes de paiement ;
   - opération active.
4. Enregistrer.

Pour une adhésion de coopérative, utiliser généralement :

```text
type  = SOUSCRIPTION
cible = COOPERATIVE
```

## 5. Synchroniser vers Parse

Après création ou modification depuis l’administration, lancer :

```bash
cd server
npm run migrate:parse
```

La migration est idempotente : elle met à jour les objets existants grâce à `prismaId` et ne doit pas créer de doublons.

Elle synchronise notamment :

- les partenaires vers `Partenaire` ;
- les opérations vers `OperationService` ;
- les adhésions vers `AdhesionService`.

## 6. API du catalogue coopérative

La page `/services` appelle :

```http
GET /api/services/partenaires
```

Cette route lit Parse et renvoie les partenaires, leurs opérations et l’adhésion de la coopérative connectée.

Elle utilise les classes :

```text
Partenaire
OperationService
AdhesionService
CppCooperative
```

La réponse est volontairement désactivée du cache navigateur avec `Cache-Control: no-store`.

## 7. Activités de la coopérative

Les activités sont enregistrées dans Parse dans la classe `CppCooperative` :

```json
{
  "typesLignes": ["TAXI_BROUSSE", "BUS_PERSONNEL"]
}
```

Le partenaire est visible lorsque :

- `Partenaire.actif = true` ;
- ses `typesActivite` sont vides ; ou
- une activité de `typesActivite` correspond à `CppCooperative.typesLignes`.

## 8. Vérification directe dans Parse

Vérifier les classes suivantes dans Parse Dashboard :

```text
Partenaire
OperationService
AdhesionService
CppCooperative
```

Contrôles importants :

```text
Partenaire.actif = true
OperationService.actif = true
OperationService.partenaireId = Partenaire.objectId ou Partenaire.prismaId
AdhesionService.cooperativeId = l’identifiant de la coopérative connectée
AdhesionService.partenaireId = l’identifiant du partenaire
```

Tous ces identifiants doivent être des chaînes (`String`).

## 9. Dépannage

### La page `/services` est vide

Vérifier :

1. La session de la coopérative est active.
2. `Partenaire.actif` vaut `true`.
3. `CppCooperative.typesLignes` n’exclut pas le partenaire.
4. Les données ont été synchronisées avec `npm run migrate:parse`.
5. Faire `Ctrl + F5` pour actualiser l’application.

### La page devient blanche

Ouvrir la console du navigateur et vérifier la réponse de :

```http
GET /api/services/partenaires
```

Les statuts d’adhésion Parse doivent être convertis vers les valeurs utilisées par l’interface :

```text
ACTIVE
BROUILLON
EN_ATTENTE_SIGNATURE
EN_ATTENTE_VALIDATION
REJETEE
SUSPENDUE
RESILIEE
```

## 10. Exemple de service Crédit SMS

```text
Partenaire : CPP — Crédit SMS
Code       : SMS
Opération  : Crédit SMS
Type       : SOUSCRIPTION
Cible      : COOPERATIVE
Gratuit    : oui
Actif      : oui
```

Une fois synchronisé dans Parse, le service apparaît dans `/services` et la coopérative peut demander son adhésion.
