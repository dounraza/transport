export type TypeMembre = "proprietaires" | "chauffeurs" | "bureau" | "personnel";

export interface Epass {
  id: string;
  numero: string;
  statut: "ACTIVE" | "SUSPENDUE" | "PERDUE" | "REMPLACEE";
  expireLe: string;
  emiseLe?: string;
  motif?: string | null;
  titulaireNom?: string;
}

export interface MembreResume {
  id: string;
  nom: string;
  prenom: string | null;
  fonction: string;
  telephone: string | null;
  photo: string | null;
  statut: string;
  actif: boolean;
  resume: string;
  indicateur: number;
  indicateurLibelle: string;
  lieu: string | null;
  epass: Epass | null;
  documentsAlertes: number;
}

export interface VehiculeLie {
  id: string;
  numero: string;
  statut: "DISPONIBLE" | "EN_SERVICE" | "MAINTENANCE" | "HORS_SERVICE";
  placeMax: number;
  modele: { name: string } | null;
  role?: string;
}

export interface MembreFiche {
  paiementMode?: "ESPECES" | "MOBILE_MONEY" | "VIREMENT" | null;
  paiementOperateur?: string | null;
  paiementNumero?: string | null;
  paiementTitulaire?: string | null;
  id: string;
  titulaire: "PROPRIETAIRE" | "CHAUFFEUR" | "MEMBRE" | "PERSONNEL";
  fidMember?: string | null;
  nom: string;
  equipe?: string | null;
  matricule?: string | null;
  dateNaissance?: string | null;
  typeContrat?: string | null;
  contactUrgence?: string | null;
  note?: string | null;
  pointVenteId?: string | null;
  prenom?: string | null;
  fonction?: string;
  telephone: string | null;
  email?: string | null;
  cin: string | null;
  adresse: string | null;
  photo?: string | null;
  photoUrl?: string | null;
  statut?: string;
  actif?: boolean;
  categoriePermis?: string | null;
  numeroPermis?: string | null;
  dateEmbauche?: string | null;
  dateEntree?: string | null;
  lieuTravailId?: string | null;
  createdAt: string;
  cartes: Epass[];
  services: { id: string; libelle: string; partenaire: { id: string; nom: string; couleur: string }; actif: boolean; depuis: string; jusquA: string | null }[];
  rattachement: { employeur?: string | null; pointVente?: { id: string; nom: string; adresse: string | null; ville: string | null; lat: number; lng: number } | null; taches?: { date: string; debut: string; fin: string; libelle: string; lieu: string | null; modele: { nom: string; couleur: string } | null }[]; vehicules?: VehiculeLie[]; lieu?: { id: string; nom: string; lat: number; lng: number; adresse: string | null; city: { name: string } } | null } | null;
}

export const CONFIG: Record<TypeMembre, { titre: string; singulier: string; titulaire: "PROPRIETAIRE" | "CHAUFFEUR" | "MEMBRE" | "PERSONNEL"; fonctions: [string, string][]; rattachement: string }> = {
  proprietaires: { titre: "Propriétaires", singulier: "propriétaire", titulaire: "PROPRIETAIRE", fonctions: [], rattachement: "Véhicules" },
  chauffeurs: { titre: "Chauffeurs et receveurs", singulier: "chauffeur ou receveur", titulaire: "CHAUFFEUR", fonctions: [["CHAUFFEUR", "Chauffeur"], ["RECEVEUR", "Receveur"]], rattachement: "Véhicules" },
  bureau: {
    titre: "Membres de bureau",
    singulier: "membre de bureau",
    titulaire: "MEMBRE",
    fonctions: [["GUICHETIER", "Guichetier"], ["ADMIN_COOP", "Admin coopérative"], ["BAGAGISTE", "Bagagiste"], ["REVENDEUR_PANERA", "Revendeur Panera"], ["AUTRE", "Autre"]],
    rattachement: "Lieu de travail",
  },
  personnel: { titre: "Personnel", singulier: "membre du personnel", titulaire: "PERSONNEL", fonctions: [], rattachement: "Affectation et badges" },
};

/** Types de contrat proposés pour le personnel. */
export const CONTRATS = ["CDI", "CDD", "Stage", "Prestataire", "Journalier"];

export const FONCTIONS_PERSONNEL: [string, string][] = [
  ["DIRECTION", "Direction"], ["ADMINISTRATION", "Administration"], ["CAISSE", "Caisse"], ["GUICHET", "Guichet"],
  ["ACCUEIL", "Accueil / orientation"], ["LOGISTIQUE", "Logistique"], ["MAINTENANCE", "Agent de maintenance"],
  ["PARKING", "Parking"], ["SECURITE", "Sécurité"], ["NETTOYAGE", "Nettoyage"], ["BAGAGES", "Bagages"],
  ["REGULATION", "Régulation"], ["CONTROLE", "Contrôle"], ["INFORMATIQUE", "Informatique"],
  ["COMMUNICATION", "Communication"], ["COMPTABILITE", "Comptabilité"], ["RESSOURCES_HUMAINES", "Ressources humaines"], ["AUTRE", "Autre"],
];

export const FONCTION_LABEL: Record<string, string> = {
  PROPRIETAIRE: "Propriétaire",
  CHAUFFEUR: "Chauffeur",
  RECEVEUR: "Receveur",
  GUICHETIER: "Guichetier",
  ADMIN_COOP: "Admin coopérative",
  BAGAGISTE: "Bagagiste",
  REVENDEUR_PANERA: "Revendeur Panera",
  AUTRE: "Autre",
  DIRECTION: "Direction",
  ADMINISTRATION: "Administration",
  CAISSE: "Caisse",
  GUICHET: "Guichet",
  ACCUEIL: "Accueil / orientation",
  LOGISTIQUE: "Logistique",
  MAINTENANCE: "Agent de maintenance",
  PARKING: "Parking",
  SECURITE: "Sécurité",
  NETTOYAGE: "Nettoyage",
  BAGAGES: "Bagages",
  REGULATION: "Régulation",
  CONTROLE: "Contrôle",
  INFORMATIQUE: "Informatique",
  COMMUNICATION: "Communication",
  COMPTABILITE: "Comptabilité",
  RESSOURCES_HUMAINES: "Ressources humaines",
};

export const STATUT_LABEL: Record<string, [string, string]> = {
  ACTIF: ["Actif", "bg-green-50 text-green-700 ring-green-600/20"],
  INACTIF: ["Inactif", "bg-neutral-100 text-neutral-600 ring-neutral-500/20"],
  APPROUVE: ["Approuvé", "bg-green-50 text-green-700 ring-green-600/20"],
  EN_ATTENTE: ["En attente", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  REJETE: ["Rejeté", "bg-red-50 text-red-700 ring-red-600/20"],
};

export const membreFileUrl = (name: string) => `/api/membres-fichiers/${name}`;
export const nomComplet = (m: { nom: string; prenom?: string | null }) => [m.prenom, m.nom].filter(Boolean).join(" ");
export const initiales = (m: { nom: string; prenom?: string | null }) => ((m.prenom?.[0] ?? "") + (m.nom[0] ?? "")).toUpperCase();
