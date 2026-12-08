export type ModeReglement = "PAIEMENT_DIFFERE" | "ESPECES" | "MOBILE_MONEY" | "VIREMENT" | "BON_ACHAT";
export type Etat = "PAYE" | "EN_ATTENTE" | "EN_RETARD" | "ANNULEE" | "A_REMBOURSER";
export type Classe = "ECONOMIQUE" | "STANDARD" | "VIP";

export interface Tarif {
  ligneReseauId: string | null;
  enfant: number;
  standard: number;
  hauteSaison: number;
  supplementPremium: number;
  source: "MATRICE" | "CATALOGUE";
}

export interface VehiculeOptions {
  numero: string;
  clim: boolean;
  classe: Classe;
  confortPlus: boolean;
  modele: string | null;
}

export interface Dispo {
  departureId: string;
  cooperative: { id: string; name: string; sigle: string | null; logoUrl: string | null };
  date: string;
  heure: string | null;
  trajet: { origine: { id: string; name: string; code: string }; destination: { id: string; name: string; code: string } };
  vehicule: VehiculeOptions | null;
  modele: string | null;
  places: { total: number; reservees: number; libres: number };
  tarif: Tarif;
  hauteSaison: string | null;
  prixAdulte: number;
}

export interface OptionVoyage {
  id: string;
  code: string;
  libelle: string;
  type: "BAGAGE" | "DEPOT_ARRIVEE" | "RAMASSAGE" | "REPAS" | "AUTRE" | "ASSURANCE";
  operationId?: string | null; // assurance voyageur publiée par un partenaire
  prix: number;
  description: string | null;
  actif: boolean;
  cooperative?: { name: string };
}

export interface Plan {
  departureId: string;
  cooperative: { id: string; name: string };
  date: string;
  heure: string | null;
  trajet: { origine: { name: string }; destination: { name: string } };
  vehicule: VehiculeOptions | null;
  modele: string | null;
  schema: { avant: string | null; rangees: number[]; capacite: number; premium: number[] };
  occupes: number[];
  tarif: Tarif;
  hauteSaison: string | null;
  options: OptionVoyage[];
  modesPaiement: ModeReglement[];
  delaiPaiementHeures: number;
  arrets: { arretId: string; nom: string; ville: string; ordre: number }[];
}

export interface Reservation {
  id: string;
  numero: string;
  cooperative: { id: string; name: string; sigle: string | null };
  date: string;
  heure: string | null;
  villeDepart: { name: string; code: string };
  villeArrivee: { name: string; code: string };
  canal: "GUICHET" | "EN_LIGNE" | "RESEAU_CPP" | "API";
  source: string | null;
  clientNom: string;
  clientTelephone: string;
  clientEmail: string | null;
  statut: "CONFIRMEE" | "ANNULEE";
  modeReglement: ModeReglement;
  reglementStatut: "EN_ATTENTE" | "PAYE" | "REMBOURSE";
  etat: Etat;
  echeance: string | null;
  payeLe: string | null;
  reference: string | null;
  relances: number;
  derniereRelance: string | null;
  hauteSaison: boolean;
  montantBillets: number;
  montantOptions: number;
  montantTotal: number;
  creePar: string | null;
  annuleLe: string | null;
  annulePar: string | null;
  motifAnnulation: string | null;
  createdAt: string;
  nbPassagers?: number;
  passagers?: { id: string; siege: number; nom: string; tarif: "ENFANT" | "STANDARD" | "HAUTE_SAISON"; premium: boolean; prix: number }[];
  options?: { id: string; libelle: string; quantite: number; prixUnitaire: number; montant: number }[];
  departure: { id: string; statut: string; vehicule: { numero: string } | null };
  apiClient: { nom: string } | null;
}

export const MODE: Record<ModeReglement, string> = {
  PAIEMENT_DIFFERE: "Paiement différé (PA)",
  ESPECES: "Espèces",
  MOBILE_MONEY: "Mobile Money",
  VIREMENT: "Virement",
  BON_ACHAT: "Bon d'achat",
};
export const ETAT: Record<Etat, [string, string]> = {
  PAYE: ["Payée", "bg-green-50 text-green-700 ring-green-600/20"],
  EN_ATTENTE: ["En attente", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  EN_RETARD: ["En retard — à relancer", "bg-red-50 text-red-700 ring-red-600/20"],
  ANNULEE: ["Annulée", "bg-neutral-100 text-neutral-500 ring-neutral-300"],
  A_REMBOURSER: ["Annulée — à rembourser", "bg-purple-50 text-purple-700 ring-purple-600/20"],
};
export const CANAL: Record<Reservation["canal"], string> = { GUICHET: "Guichet", EN_LIGNE: "En ligne", RESEAU_CPP: "Réseau CPP", API: "API partenaire" };
export const CLASSE: Record<Classe, string> = { ECONOMIQUE: "Économique", STANDARD: "Standard", VIP: "VIP" };
export const OPTION_TYPE: Record<OptionVoyage["type"], string> = { BAGAGE: "Bagage supplémentaire", DEPOT_ARRIVEE: "Dépôt à l'arrivée", RAMASSAGE: "Ramassage", REPAS: "Repas à bord", AUTRE: "Autre", ASSURANCE: "Assurance voyageur" };
export const ar = (n: number) => `${n.toLocaleString("fr-FR")} Ar`;
export const fmtJour = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
