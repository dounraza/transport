import type { LigneType } from "../reseau/types";

export type OrgType = "GARE" | "REGULATEUR" | "COLLECTIF" | "AUTRE";

export interface CommissionOrg {
  id: string;
  libelle: string;
  mode: "POURCENTAGE" | "MONTANT_FIXE";
  valeur: number;
  canal: "GARE" | "EN_LIGNE" | "TOUS";
  actif: boolean;
  obligatoire?: boolean;
  modifiePar: string | null;
  cooperativeId: string | null;
}

export interface OrganisationResume {
  id: string;
  nom: string;
  sigle: string | null;
  type: OrgType;
  description: string | null;
  telephone: string | null;
  email: string | null;
  arretId: string | null;
  arret: { id: string; nom: string; city: { name: string } } | null;
  actif: boolean;
  commissions: CommissionOrg[];
  _count: { rattachements: number; users: number };
}

export interface OrganisationVue {
  id: string;
  nom: string;
  sigle: string | null;
  type: OrgType;
  description: string | null;
  telephone: string | null;
  email: string | null;
  arret: { id: string; nom: string; lat: number; lng: number; city: { name: string } } | null;
  users?: { id: string; username: string; displayName: string | null; mustChangePassword: boolean }[];
  commissionDefaut: CommissionOrg | null;
  cooperatives: {
    id: string;
    name: string;
    sigle: string | null;
    typesLignes: LigneType[];
    venteEnLigneActive: boolean;
    phone: string | null;
    depuis: string;
    commission: CommissionOrg | null;
    _count: { vehicules: number; lignesReseau: number; payProduits: number };
  }[];
}

export interface CommissionConsolidee {
  cle: string;
  source: "CPP" | "ORGANISATION";
  categorie: "SYSTEME" | "COOPERATIVE";
  obligatoire: boolean;
  deduiteRecette: boolean;
  enAttenteActivation: boolean;
  type: string | null;
  organisation: { id: string; nom: string; sigle: string | null; type: OrgType } | null;
  libelle: string;
  mode: "POURCENTAGE" | "MONTANT_FIXE";
  valeur: number;
  canal: "GARE" | "EN_LIGNE" | "TOUS";
  actif: boolean;
  specifique: boolean;
}

export const ORG_TYPE: Record<OrgType, string> = { GARE: "Gare", REGULATEUR: "Régulateur", COLLECTIF: "Collectif", AUTRE: "Autre" };
export const ORG_COLOR: Record<OrgType, string> = {
  GARE: "bg-red-50 text-red-700 ring-red-600/20",
  REGULATEUR: "bg-blue-50 text-blue-700 ring-blue-600/20",
  COLLECTIF: "bg-purple-50 text-purple-700 ring-purple-600/20",
  AUTRE: "bg-neutral-100 text-neutral-600 ring-neutral-400/20",
};
export const fmtCommission = (c: { mode: string; valeur: number }) => (c.mode === "POURCENTAGE" ? `${c.valeur.toLocaleString("fr-FR")} %` : `${c.valeur.toLocaleString("fr-FR")} Ar`);
export const CANAL_TXT = { GARE: "ventes en gare", EN_LIGNE: "ventes en ligne", TOUS: "toutes les ventes" } as const;

export type CanalSimu = "GARE" | "EN_LIGNE" | "RESEAU_CPP";
/** Même règle que le serveur : la commission réseau CPP ne porte que sur les réservations du réseau CPP. */
export function montant(c: Pick<CommissionConsolidee, "actif" | "canal" | "mode" | "valeur"> & { type?: string | null }, recette: number, canal: CanalSimu) {
  if (!c.actif) return 0;
  if (c.type === "EN_LIGNE" && canal === "RESEAU_CPP") return 0;
  if (c.type === "RESEAU_CPP" ? canal !== "RESEAU_CPP" : !(c.canal === "TOUS" || c.canal === (canal === "RESEAU_CPP" ? "EN_LIGNE" : canal))) return 0;
  return c.mode === "POURCENTAGE" ? Math.round((recette * c.valeur) / 100) : c.valeur;
}

export const nomCommission = (c: CommissionConsolidee) => (c.organisation ? `${c.organisation.sigle ?? c.organisation.nom} — ${c.libelle}` : c.libelle);
