import type { LigneType } from "../reseau/types";

export interface ProfilV2 {
  id: string;
  fidMember?: string | null;
  fidMemberPayMg?: string | null;
  name: string;
  sigle: string | null;
  type: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  siteWeb: string | null;
  description: string | null;
  nif: string | null;
  stat: string | null;
  numeroAgrement: string | null;
  dateCreation: string | null;
  responsableNom: string | null;
  responsableTelephone: string | null;
  typesLignes: LigneType[];
  logoUrl: string | null;
  facebookUrl: string | null;
  paiementMode: "ESPECES" | "MOBILE_MONEY" | "VIREMENT" | null;
  paiementOperateur: string | null;
  paiementNumero: string | null;
  paiementTitulaire: string | null;
  reseauCpp: { commission: { mode: string; valeur: number; obligatoire: boolean; actif: boolean } | null; active: boolean; activeLe: string | null; activePar: string | null };
  createdAt: string;
  stats: { vehicules: number; chauffeurs: number; lignesParType: Partial<Record<LigneType, number>> };
  membres: { id: string; username: string; displayName: string | null; role: string; createdAt: string }[];
  venteEnLigne: { active: boolean; versionAcceptee: number | null; accepteeLe: string | null; accepteePar: string | null; versionCourante: number | null; aJour: boolean };
}

export type CommissionType = "GUICHET" | "REVENDEUR_GARE" | "COOPERATIVE" | "EN_LIGNE" | "RESEAU_CPP";

export interface Commission {
  id?: string;
  type: CommissionType;
  mode: "POURCENTAGE" | "MONTANT_FIXE";
  valeur: number;
  canal: "GARE" | "EN_LIGNE" | "TOUS";
  actif: boolean;
  obligatoire: boolean;
  deduiteRecette: boolean;
  modifiePar?: string | null;
  updatedAt?: string;
}

export interface Versement {
  id: string;
  nom: string;
  beneficiaire: "PROPRIETAIRE" | "COOPERATIVE" | "CHAUFFEUR";
  mode: "ESPECES" | "MOBILE_MONEY" | "VIREMENT";
  operateur: string | null;
  frequence: "PAR_DEPART" | "JOURNALIER" | "HEBDOMADAIRE" | "MENSUEL";
  jour: number | null;
  delaiJours: number;
  minimum: number | null;
  commentaire: string | null;
  parDefaut: boolean;
  actif: boolean;
  deductions: string[];
  partChauffeurMode: "POURCENTAGE" | "MONTANT_FIXE";
  partChauffeurValeur: number;
  versementChauffeurActif: boolean;
  versementProprietaireActif: boolean;
}

export interface Repartition {
  prix: number;
  nbPersonnes: number;
  recette: number;
  canal: string;
  payeur: string;
  systeme: { lignes: { cle: string; libelle: string; montant: number }[]; total: number };
  cooperative: { lignes: { cle: string; libelle: string; montant: number; deduite: boolean }[]; totalDeduit: number; aRegler: number; total: number };
  gains: { cooperative: number; chauffeur: number; proprietaire: number; proprietaireAvantReglement: number };
  versements: { beneficiaire: "PLATEFORME" | "COOPERATIVE" | "CHAUFFEUR" | "PROPRIETAIRE"; montant: number; detail: string }[];
  alerte: string | null;
}

export const logoUrl = (name: string) => `/api/coop-v2/logos/${name}`;
export const TYPES_SYSTEME: CommissionType[] = ["EN_LIGNE", "RESEAU_CPP"];
export const TYPES_COOP: CommissionType[] = ["COOPERATIVE", "GUICHET", "REVENDEUR_GARE"];

export interface Conditions {
  id: string;
  version: number;
  titre: string;
  contenu: string;
  publieLe: string;
  publiePar: string | null;
}

export const COMMISSION_LABEL: Record<CommissionType, string> = {
  GUICHET: "Commission guichet",
  REVENDEUR_GARE: "Commission revendeur de gare (Panera)",
  COOPERATIVE: "Commission de la coopérative",
  EN_LIGNE: "Commission vente en ligne",
  RESEAU_CPP: "Commission réseau CPP",
};
export const CANAL_DEFAUT: Record<CommissionType, Commission["canal"]> = { GUICHET: "GARE", REVENDEUR_GARE: "GARE", COOPERATIVE: "TOUS", EN_LIGNE: "EN_LIGNE", RESEAU_CPP: "TOUS" };
export const CANAL_LABEL = { GARE: "Vente en gare", EN_LIGNE: "Vente en ligne", TOUS: "Toutes les ventes" } as const;
export const BENEF_LABEL = { PROPRIETAIRE: "Propriétaires", COOPERATIVE: "Coopérative", CHAUFFEUR: "Chauffeurs" } as const;
export const MODE_LABEL = { ESPECES: "Espèces", MOBILE_MONEY: "Mobile Money", VIREMENT: "Virement bancaire" } as const;
export const FREQ_LABEL = { PAR_DEPART: "À chaque départ", JOURNALIER: "Journalier", HEBDOMADAIRE: "Hebdomadaire", MENSUEL: "Mensuel" } as const;
export const JOURS_SEMAINE = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

/** Montant d'une commission pour un prix et un canal donnés. */
export function montantCommission(c: Commission, prix: number, canal: "GARE" | "EN_LIGNE") {
  if (!c.actif || !(c.canal === "TOUS" || c.canal === canal)) return 0;
  return c.mode === "POURCENTAGE" ? Math.round((prix * c.valeur) / 100) : c.valeur;
}
