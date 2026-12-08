export type Categorie = "TPE" | "TABLETTE" | "ECRAN" | "IMPRIMANTE" | "BORNE" | "ROUTEUR" | "LECTEUR_CARTE" | "ACCESSOIRE" | "AUTRE";
export type Statut = "EN_STOCK" | "INSTALLE" | "EN_REPARATION" | "HORS_SERVICE" | "PERDU";
export type Emplacement = "STOCK" | "ORGANISATION" | "VEHICULE" | "POINT_VENTE_COOP" | "POINT_VENTE_PARTENAIRE";
export type StatutCommande = "DEMANDEE" | "VALIDEE" | "LIVREE" | "REFUSEE" | "ANNULEE";
export type ModeCommande = "VENTE" | "LOCATION" | "MISE_A_DISPOSITION";
export type TypeMouvement = "ENTREE" | "SORTIE" | "INSTALLATION" | "TRANSFERT" | "RETOUR" | "REPARATION" | "REBUT" | "PERTE";

export const CATEGORIE: Record<Categorie, string> = { TPE: "TPE", TABLETTE: "Tablette", ECRAN: "Écran", IMPRIMANTE: "Imprimante", BORNE: "Borne", ROUTEUR: "Routeur", LECTEUR_CARTE: "Lecteur de carte", ACCESSOIRE: "Accessoire / consommable", AUTRE: "Autre" };
export const STATUT: Record<Statut, [string, string]> = {
  EN_STOCK: ["En stock", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  INSTALLE: ["Installé", "bg-green-50 text-green-700 ring-green-600/20"],
  EN_REPARATION: ["En réparation", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  HORS_SERVICE: ["Hors service", "bg-red-50 text-red-700 ring-red-600/20"],
  PERDU: ["Perdu", "bg-neutral-100 text-neutral-500 ring-neutral-300"],
};
export const EMPLACEMENT: Record<Emplacement, string> = { STOCK: "Stock CPP", ORGANISATION: "Organisation (gare…)", VEHICULE: "Véhicule (bus)", POINT_VENTE_COOP: "Point de vente coopérative", POINT_VENTE_PARTENAIRE: "Point de vente partenaire" };
export const STATUT_CMD: Record<StatutCommande, [string, string]> = {
  DEMANDEE: ["En attente", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  VALIDEE: ["Validée — à livrer", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  LIVREE: ["Livrée", "bg-green-50 text-green-700 ring-green-600/20"],
  REFUSEE: ["Refusée", "bg-red-50 text-red-700 ring-red-600/20"],
  ANNULEE: ["Annulée", "bg-neutral-100 text-neutral-500 ring-neutral-300"],
};
export const MODE: Record<ModeCommande, string> = { VENTE: "Vente", LOCATION: "Location", MISE_A_DISPOSITION: "Mise à disposition" };
export const MOUVEMENT: Record<TypeMouvement, string> = { ENTREE: "Entrée", SORTIE: "Sortie", INSTALLATION: "Installation", TRANSFERT: "Transfert", RETOUR: "Retour au stock", REPARATION: "Réparation", REBUT: "Mise au rebut", PERTE: "Perte" };
export const PROPRIETE: Record<string, string> = { CPP: "CPP", ORGANISATION: "Organisation", COOPERATIVE: "Coopérative", PARTENAIRE: "Partenaire" };
export const DEMANDEUR: Record<string, string> = { COOPERATIVE: "Coopérative", PARTENAIRE: "Partenaire", ORGANISATION: "Organisation", CPP: "CPP" };

export interface Article {
  id: string; reference: string; libelle: string; categorie: Categorie; marque: string | null; modele: string | null; description: string | null;
  suiviSerie: boolean; prixAchat?: number | null; prixVente: number | null; prixLocationMois: number | null; seuilAlerte?: number; vendeurId: string | null; vendeur: { id: string; nom: string; sigle: string | null } | null; actif: boolean;
  stock?: { stockCpp: number; stockVendeur: number; installes: number; reparation: number; horsService: number; quantite: number }; disponible?: number; alerte?: boolean;
}
export interface Materiel {
  id: string; numeroSerie: string; statut: Statut; emplacement: Emplacement; position: string; propriete: string; lieu: string | null; installeLe: string | null; garantieJusquA: string | null; notes?: string | null; updatedAt: string;
  article: { id: string; reference: string; libelle: string; categorie: Categorie; marque: string | null; modele: string | null };
  mouvements?: Mouvement[];
}
export interface Mouvement { id: string; type: TypeMouvement; quantite: number; depuis: string | null; vers: string | null; reference: string | null; motif: string | null; auteur: string | null; date: string; article?: { reference: string; libelle: string }; materiel?: { id: string; numeroSerie: string } | null; commande?: { id: string; numero: string } | null }
export interface Commande {
  id: string; numero: string; statut: StatutCommande; mode: ModeCommande; demandeur: string; destination: string; montant: number; commentaire: string | null; motifRefus: string | null; creePar: string | null; createdAt: string; livreeLe: string | null;
  cooperative: { id: string; name: string } | null; partenaire: { id: string; nom: string } | null; organisation: { id: string; nom: string; sigle: string | null } | null; vendeur: { id: string; nom: string; sigle: string | null } | null;
  demandeService: { id: string; numero: string; statut: string } | null;
  lignes: { id: string; articleId: string; quantite: number; prixUnitaire: number; livree: number; article: { id: string; reference: string; libelle: string; categorie: Categorie; suiviSerie: boolean } }[];
  mouvements: (Mouvement & { materiel: { numeroSerie: string } | null })[];
}
export interface Paged<T> { total: number; page: number; taille: number; items: T[] }
export interface Destination { emplacement: Emplacement; organisationId?: string | null; cooperativeId?: string | null; vehiculeId?: string | null; arretId?: string | null; pointVenteId?: string | null; lieu?: string | null }

export const ar = (n: number | null | undefined) => (n == null ? "—" : `${n.toLocaleString("fr-FR")} Ar`);
export const nomDemandeur = (c: Commande) => c.cooperative?.name ?? c.partenaire?.nom ?? (c.organisation ? (c.organisation.sigle ?? c.organisation.nom) : "CPP");
