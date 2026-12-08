export interface GestionDepart {
  id: string;
  date: string;
  heure: string | null;
  statut: "PREVU" | "AFFECTE" | "PARTI" | "ANNULE";
  annuleMotif: string | null;
  clotureLe: string | null;
  cooperative: { id: string; name: string };
  ligne: { id: string; origine: string; destination: string; color: string | null };
  vehicule: { id: string; numero: string; placeMax: number; modele: string | null; entiteVersement: string } | null;
  chauffeur: { id: string; nom: string; prenom: string | null; telephone: string | null } | null;
  modele: string | null;
  stats: { capacite: number; reserves: number; libres: number; taux: number; reservations: number; recette: number; encaisse: number; aEncaisser: number; parCanal: { canal: string; passagers: number }[] };
  schema: { avant: string | null; rangees: number[]; capacite: number; premium: number[] } | null;
  occupes: number[];
  arrets: { arretId: string; nom: string; ville: string; ordre: number; distanceKm: number | null; tempsMinutes: number | null; montees: number; descentes: number }[];
  passagers: { siege: number; nom: string; telephone: string | null; cin: string | null; tarif: string; premium: boolean; prix: number; reservation: { id: string; numero: string; canal: string; paye: boolean }; montee: string | null; descente: string | null }[];
  manifeste: { id: string; numero: string; jeton: string | null; createdAt: string } | null;
  versement: { id: string; numero: string; statut: "A_VERSER" | "VERSE"; recette: number; verseLe: string | null } | null;
  quitus: { id: string; numero: string; statut: QuitusStatut; jeton: string | null; demandeId: string | null } | null;
  telephonesMasques: boolean;
}

export type QuitusStatut = "A_CONTROLER" | "VALIDE" | "REFUSE";

export interface Manifeste {
  numero: string;
  createdAt: string;
  jeton?: string | null;
  cooperative: { nom: string; sigle: string | null; telephone: string | null };
  depart: { date: string; heure: string | null; emisLe: string };
  trajet: { origine: string; destination: string; arrets: { nom: string; ville: string; ordre: number; distanceKm: number | null; montees: number; descentes: number }[] };
  vehicule: { numero: string; modele: string | null; places: number };
  chauffeur: { nom: string; telephone: string | null; permis: string | null; categorie: string | null };
  passagers: { siege: number; nomAffiche: string; cin: string | null; telephone: string | null; tarif: string; prix: number; reservation: string; paye: boolean; montee: string; descente: string }[];
  totaux: { passagers: number; places: number; recette: number; encaisse: number };
  emisPar: string | null;
}

export interface Controle {
  code: string;
  libelle: string;
  statut: "A_FAIRE" | "OK" | "KO";
  observation?: string | null;
  detail?: string;
  auto?: boolean;
}

export interface Quitus {
  id: string;
  numero: string;
  statut: QuitusStatut;
  jeton: string | null;
  createdAt: string;
  valideLe: string | null;
  validePar: string | null;
  motifRefus: string | null;
  papiers: Controle[];
  controles: Controle[];
  manifeste: { id: string; numero: string };
  demande: { id: string; numero: string; statut: string; cooperative?: { name: string } } | null;
  depart: { cooperative: string; vehicule: string; chauffeur: string; telephoneChauffeur: string | null; trajet: { origine: string; destination: string }; date: string; heure: string | null; passagers: number };
}

export const QUITUS_STATUT: Record<QuitusStatut, [string, string]> = {
  A_CONTROLER: ["À contrôler", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  VALIDE: ["Validé", "bg-green-50 text-green-700 ring-green-600/20"],
  REFUSE: ["Refusé", "bg-red-50 text-red-700 ring-red-600/20"],
};
export const ar = (n: number) => `${n.toLocaleString("fr-FR")} Ar`;
export const fmtJour = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const lienPublic = (type: "manifeste" | "quitus", jeton: string) => `${window.location.origin}/p/${type}/${jeton}`;
/** Lien WhatsApp vers le chauffeur (ou partage libre si numéro absent). */
export function lienWhatsapp(telephone: string | null | undefined, texte: string) {
  const n = (telephone ?? "").replace(/[^0-9]/g, "");
  return `https://wa.me/${n.length >= 9 ? n : ""}?text=${encodeURIComponent(texte)}`;
}
