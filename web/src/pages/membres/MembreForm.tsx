import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import { PaiementFields, paiementPayload, type MoyenPaiement } from "../../components/Paiement";
import type { Arret } from "../reseau/types";
import { CONFIG, CONTRATS, FONCTIONS_PERSONNEL, type MembreFiche, type TypeMembre } from "./types";

const d10 = (value?: string | { iso?: string } | null) => {
  const s = typeof value === "object" ? value?.iso : value;
  return s ? String(s).slice(0, 10) : "";
};

/** Formulaire de création / modification d'un membre (champs selon le type). */
export function MembreForm({ type, membre, onDone, equipes = [], cooperativeId }: { type: TypeMembre; membre?: MembreFiche; onDone: (id: string) => void; equipes?: string[]; cooperativeId?: string }) {
  const perso = type === "personnel";
  const cfg = CONFIG[type];
  const [f, setF] = useState<Record<string, string>>({
    nom: membre?.nom ?? "",
    prenom: membre?.prenom ?? "",
    fonction: membre?.fonction ?? (perso ? FONCTIONS_PERSONNEL[0][0] : cfg.fonctions[0]?.[0] ?? ""),
    telephone: membre?.telephone ?? "",
    email: membre?.email ?? "",
    cin: membre?.cin ?? "",
    adresse: membre?.adresse ?? "",
    categoriePermis: membre?.categoriePermis ?? "",
    numeroPermis: membre?.numeroPermis ?? "",
    dateEmbauche: d10(membre?.dateEmbauche),
    dateEntree: d10(membre?.dateEntree),
    lieuTravailId: membre?.lieuTravailId ?? "",
    statut: membre?.statut ?? (type === "proprietaires" ? "APPROUVE" : "ACTIF"),
    actif: membre?.actif === false ? "non" : "oui",
    equipe: membre?.equipe ?? "",
    matricule: membre?.matricule ?? "",
    dateNaissance: d10(membre?.dateNaissance),
    typeContrat: membre?.typeContrat ?? "",
    contactUrgence: membre?.contactUrgence ?? "",
    note: membre?.note ?? "",
  });
  const [pai, setPai] = useState<MoyenPaiement>(membre ?? {});
  const set = (k: string) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const lieux = useQuery({ queryKey: ["reseau", "arrets", "", ""], queryFn: () => api<Arret[]>("reseau/arrets"), enabled: type === "bureau" });

  const save = useMutation({
    mutationFn: () => {
      const n = (v: string) => (v.trim() ? v.trim() : null);
      let body: Record<string, unknown>;
      if (type === "proprietaires") body = { nom: f.nom, email: f.email, telephone: n(f.telephone), cin: n(f.cin), adresse: n(f.adresse), statut: f.statut };
      else if (type === "chauffeurs") body = { nom: f.nom, prenom: n(f.prenom), fonction: f.fonction, telephone: n(f.telephone), cin: n(f.cin), adresse: n(f.adresse), categoriePermis: n(f.categoriePermis), numeroPermis: n(f.numeroPermis), dateEmbauche: n(f.dateEmbauche), statut: f.statut };
      else if (perso) body = { nom: f.nom, prenom: n(f.prenom), fonction: f.fonction, equipe: n(f.equipe), matricule: n(f.matricule), telephone: n(f.telephone), email: f.email, cin: n(f.cin), adresse: n(f.adresse), dateNaissance: n(f.dateNaissance), dateEntree: n(f.dateEntree), typeContrat: n(f.typeContrat), contactUrgence: n(f.contactUrgence), note: n(f.note), actif: f.actif === "oui" };
      else body = { nom: f.nom, prenom: n(f.prenom), fonction: f.fonction, telephone: n(f.telephone), email: f.email, cin: n(f.cin), adresse: n(f.adresse), lieuTravailId: n(f.lieuTravailId), dateEntree: n(f.dateEntree), actif: f.actif === "oui" };
      if (!perso) body = { ...body, ...paiementPayload(pai) };
      if (!membre && cooperativeId) body.cooperativeId = cooperativeId;
      return api<{ id: string }>(membre ? `membres/${type}/${membre.id}` : `membres/${type}`, { method: membre ? "PUT" : "POST", body: JSON.stringify(body) });
    },
    onSuccess: (r) => onDone(r.id),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  const input = (k: string, label: string, props: Record<string, unknown> = {}) => (
    <label className="block">
      <span className="label">{label}</span>
      <input className="input" value={f[k]} onChange={set(k)} {...props} />
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {input("nom", type === "proprietaires" ? "Nom complet *" : "Nom *", { required: true })}
        {type !== "proprietaires" && input("prenom", "Prénom")}
        {cfg.fonctions.length > 0 && (
          <label className="block">
            <span className="label">Fonction *</span>
            <select className="input" value={f.fonction} onChange={set("fonction")}>
              {cfg.fonctions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        )}
        {perso && (
          <label className="block">
            <span className="label">Fonction *</span>
            <select className="input" required value={f.fonction} onChange={set("fonction")}>
              {FONCTIONS_PERSONNEL.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        )}
        {perso && (
          <label className="block">
            <span className="label">Équipe</span>
            <select className="input" value={f.equipe} onChange={set("equipe")}>
              <option value="">Sans équipe</option>
              {equipes.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </label>
        )}
        {perso && input("matricule", "Matricule")}
        {input("telephone", "Téléphone", { type: "tel" })}
        {type !== "chauffeurs" && input("email", "Email", { type: "email" })}
        {input("cin", "N° CIN")}
        {type === "chauffeurs" && input("categoriePermis", "Catégorie de permis")}
        {type === "chauffeurs" && input("numeroPermis", "N° de permis")}
        {type === "chauffeurs" && input("dateEmbauche", "Date d'embauche", { type: "date" })}
        {(type === "bureau" || perso) && input("dateEntree", "Date d'entrée", { type: "date" })}
        {perso && input("dateNaissance", "Date de naissance", { type: "date" })}
        {perso && (
          <label className="block">
            <span className="label">Type de contrat</span>
            <select className="input" value={f.typeContrat} onChange={set("typeContrat")}>
              <option value="">Non renseigné</option>
              {CONTRATS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        )}
        {perso && input("contactUrgence", "Contact en cas d'urgence", { placeholder: "Nom, téléphone" })}
      </div>
      {input("adresse", "Adresse")}
      {type === "bureau" && (
        <label className="block">
          <span className="label">Lieu de travail</span>
          <select className="input" value={f.lieuTravailId} onChange={set("lieuTravailId")}>
            <option value="">Non renseigné</option>
            {lieux.data?.map((a) => <option key={a.id} value={a.id}>{a.nom} — {a.city.name}</option>)}
          </select>
          {lieux.error && <span className="text-xs text-brand">Lieux indisponibles : {(lieux.error as Error).message}</span>}
        </label>
      )}
      {perso ? input("note", "Note interne") : <PaiementFields value={pai} onChange={setPai} />}
      {membre && (
        <label className="block">
          <span className="label">Statut</span>
          {type === "bureau" || perso ? (
            <select className="input" value={f.actif} onChange={set("actif")}>
              <option value="oui">Actif</option>
              <option value="non">Inactif</option>
            </select>
          ) : (
            <select className="input" value={f.statut} onChange={set("statut")}>
              {(type === "proprietaires" ? [["APPROUVE", "Approuvé"], ["EN_ATTENTE", "En attente"], ["REJETE", "Rejeté"]] : [["ACTIF", "Actif"], ["INACTIF", "Inactif"]]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          )}
        </label>
      )}
      {save.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(save.error as Error).message}</p>}
      <div className="flex justify-end">
        <button className="btn-primary" disabled={save.isPending}>{membre ? "Enregistrer" : "Créer"}</button>
      </div>
    </form>
  );
}
