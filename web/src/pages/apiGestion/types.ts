export type TypeTiers = "SITE_WEB" | "APPLICATION_MOBILE" | "AGENCE_VOYAGE" | "AGREGATEUR" | "HOTEL" | "AUTRE";
export type ModePaiement = "PAIEMENT_DIFFERE" | "ESPECES" | "MOBILE_MONEY" | "VIREMENT" | "BON_ACHAT";

export const TYPE_TIERS: Record<TypeTiers, string> = {
  SITE_WEB: "Site web",
  APPLICATION_MOBILE: "Application mobile",
  AGENCE_VOYAGE: "Agence de voyage",
  AGREGATEUR: "Agrégateur / comparateur",
  HOTEL: "Hôtel",
  AUTRE: "Autre",
};
export const MODES: Record<ModePaiement, string> = {
  PAIEMENT_DIFFERE: "Paiement différé",
  ESPECES: "Espèces",
  MOBILE_MONEY: "Mobile Money",
  VIREMENT: "Virement",
  BON_ACHAT: "Bon d'achat",
};

export interface Usage { appels: number; erreurs: number; reservations: number; annulees: number; ca: number }

export interface Tiers {
  id: string;
  nom: string;
  prefixe: string;
  cooperativeIds: string[];
  actif: boolean;
  motifSuspension: string | null;
  appels: number;
  dernierAppel: string | null;
  creePar: string | null;
  createdAt: string;
  type: TypeTiers;
  contactNom: string | null;
  contactEmail: string | null;
  contactTelephone: string | null;
  siteUrl: string | null;
  notes: string | null;
  quotaJour: number | null;
  limiteMinute: number;
  ipAutorisees: string[];
  modesPaiement: ModePaiement[];
  forfaitMensuel: number;
  appelsInclus: number;
  prixMilleAppels: number;
  prixReservation: number;
  commissionPct: number;
  _count: { reservations: number; factures: number };
  mois?: Usage & { periode: string; cout: number; projection: number };
  cooperatives?: { id: string; name: string }[];
}

export interface Synthese {
  periode: { du: string; au: string };
  totaux: {
    tiers: number; tiersActifs: number; tiersUtilisateurs: number; appels: number; erreurs: number; tauxErreur: number; dureeMoyenneMs: number;
    reservations: number; annulees: number; passagers: number; ca: number; encaisse: number; conversion: number; coutPotentiel: number;
  };
  parJour: { date: string; appels: number; erreurs: number; reservations: number; ca: number }[];
  parStatut: { statut: number; appels: number }[];
  parRoute: { route: string; appels: number; erreurs: number; dureeMoyenneMs: number }[];
  parTiers: (Usage & { id: string; nom: string; actif: boolean; cout: number })[];
  parCooperative: { cooperative: string; reservations: number; ca: number }[];
}

export interface Appel { id: string; date: string; methode: string; route: string; statut: number; dureeMs: number; ip: string | null; erreur: string | null; client: { id: string; nom: string } }

export interface LigneCout { code: string; libelle: string; quantite: number; prixUnitaire: number; montant: number }
export type StatutFacture = "EMISE" | "PAYEE" | "ANNULEE";
export interface Facture {
  id: string; numero: string; periode: string; montant: number; statut: StatutFacture; emiseLe: string; echeance: string | null; payeeLe: string | null; reference: string | null;
  lignes?: LigneCout[]; enRetard?: boolean; client?: { id: string; nom: string; contactEmail: string | null };
}

export const ar = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} Ar`;
export const nb = (n: number) => n.toLocaleString("fr-FR");
export const dateHeure = (s: string) => new Date(s).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "medium" });
export const moisLibelle = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
export const STATUT_FACTURE: Record<StatutFacture, [string, string]> = {
  EMISE: ["Émise", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  PAYEE: ["Payée", "bg-green-50 text-green-700 ring-green-600/20"],
  ANNULEE: ["Annulée", "bg-neutral-100 text-neutral-500 ring-neutral-300"],
};
export const couleurStatut = (s: number) => (s < 300 ? "text-green-700" : s < 500 ? (s === 429 ? "text-amber-700" : "text-brand") : "text-red-700");
