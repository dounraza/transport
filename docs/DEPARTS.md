# Départs : gestion, manifeste, versement, quitus

## Planning trajet → liste du jour

Pour chaque départ : **personnes ayant réservé / capacité** (véhicule affecté, sinon modèle prévu), barre de **taux de remplissage**, **icône voiture verte** quand le véhicule est affecté. Le bouton **Gérer** remplace la suppression (un départ ayant des réservations ne peut plus être supprimé : il s'annule avec une raison).

## Fenêtre « Gérer »

| Onglet | Contenu |
|---|---|
| Trajet | remplissage, étapes du cycle : départ imminent → versement → clôture / quitus ; annulation avec raison |
| Statistiques | remplissage, places libres, réservations, recette, encaissé, à encaisser, passagers par canal |
| Schéma | sièges occupés / libres / premium ; **clic sur une place libre → réservation sur ce siège** |
| Passagers | siège, **initiale du prénom + nom** (« H. RABE »), téléphone **masqué** (5 premiers + 2 derniers caractères, en clair pour le super admin), **CIN**, arrêt de montée / descente, réservation |
| Arrêts | arrêts intermédiaires du trajet (ligne du réseau), montées et descentes à chaque arrêt |

La réservation saisit désormais pour chaque passager nom, prénom, CIN et téléphone (facultatif), et pour la réservation un **arrêt de montée / descente** intermédiaire.

## Cycle d'un départ

1. **Départ imminent** (véhicule et chauffeur affectés) → **manifeste** = ordre de mission figé : coopérative, trajet, arrêts avec montées/descentes, véhicule, chauffeur (permis), passagers (siège, nom, CIN, téléphone masqué, montée, descente, tarif, payé), recette. Le départ passe « Parti ». Une **demande de versement** est créée selon les règles du véhicule : modèle de versement par défaut des propriétaires, recette répartie par canal (guichet = gare, en ligne/API = en ligne, réseau CPP), entité qui verse (coopérative ou gare).
2. **Versement** : « Marquer versé » avec la référence (menu Départs → Versements ou fenêtre Gérer).
3. **Clôture du véhicule** (après versement) → **demande de quitus** envoyée à l'ATT (service « Quitus de départ ») : papiers contrôlés automatiquement sur la base documentaire (assurance, licence, carte grise, visite technique) ; contrôles visuels **à faire** : état général, hauteur des bagages, carburant ≥ 75 %, pneus, alcoolémie.
4. **ATT** (compte `att.services`) : Mes services → Les demandes → demande « Quitus de départ » → Ouvrir le contrôle (la demande ne se valide pas autrement) → saisie des contrôles (conforme / non conforme / à faire + observation), **validation** (tous les papiers et contrôles conformes) ou **refus motivé**. À la validation : demande de service « Validée », **QR code** de vérification.

Le quitus rejoint les autres services de l'ATT : licence de transport, autorisation de sortie, **déplacement spécial**, **exploitation d'une nouvelle ligne**.

## Impression et partage

Manifeste et quitus validé : bouton **Imprimer** et **Partager sur WhatsApp** (au chauffeur). Le lien partagé ouvre une page publique sans connexion (`/p/manifeste/<jeton>`, `/p/quitus/<jeton>`) où les téléphones sont toujours masqués ; le QR du quitus pointe vers cette page.

## Menu Départs

Manifestes · Versements · Quitus (coopérative, agent, super admin) ; Pour l'ATT : Mes services → Les demandes.

## API

`GET /api/departs/:id`, `POST /api/departs/:id/annuler {motif}`, `POST /api/departs/:id/manifeste`, `POST /api/departs/:id/cloturer`,
`GET /api/manifestes[/:id]`, `GET /api/versements`, `PUT /api/versements/:id/verser {reference}`,
`GET /api/quitus[/:id]`, `PUT /api/quitus/:id/controles`, `POST /api/quitus/:id/decision {VALIDER|REFUSER, motif}`,
public : `GET /api/partage/manifeste/:jeton`, `GET /api/partage/quitus/:jeton`.

Démo : `npx tsx prisma/scripts/add-demo-departs.ts`. Tests : `server/src/departs.test.ts`.
