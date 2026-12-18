import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { api, del, post } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, QueryState } from "../../components/ui";
import type { Personne } from "./EquipePage";

export interface TypeIndispo {
  id: string;
  code: string;
  libelle: string;
  cible: "PERSONNE" | "VEHICULE" | "TOUS";
  couleur: string;
  bloquant: boolean;
  cooperativeId: string | null;
  partenaireId: string | null;
  organisationId: string | null;
}
interface Indispo {
  id: string;
  titulaireType: string;
  titulaireId: string;
  titulaireNom: string;
  type: "INDISPONIBILITE" | "RENDEZ_VOUS";
  titre: string;
  debut: string;
  fin: string;
  lieu: string | null;
  demandeId: string | null;
  typeIndispo: TypeIndispo | null;
}

const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
const isoLocal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

/** Disponibilités des personnes et des véhicules (types configurables, rendez-vous des prestataires). */
export function IndisposPanel({ coop, personnes, titulaire }: { coop: boolean; personnes: Personne[]; titulaire?: { type: string; id: string; nom: string } }) {
  const qc = useQueryClient();
  const [cible, setCible] = useState<"" | "PERSONNE" | "VEHICULE">(titulaire ? (titulaire.type === "VEHICULE" ? "VEHICULE" : "PERSONNE") : "");
  const qs = `cible=${cible}${titulaire ? `&titulaireId=${titulaire.id}` : ""}`;
  const q = useQuery({ queryKey: ["equipe", "indispos", qs], queryFn: () => api<Indispo[]>(`indisponibilites?${qs}`) });
  const [ajout, setAjout] = useState(false);
  const [types, setTypes] = useState(false);
  const suppr = useMutation({ mutationFn: (id: string) => del(`indisponibilites/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["equipe"] }) });
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">Disponibilités{titulaire ? ` — ${titulaire.nom}` : ""}</h2>
          {!titulaire && coop && (
            <div className="flex rounded-lg bg-neutral-100 p-1" role="group" aria-label="Cible">
              {([["", "Tout"], ["PERSONNE", "Personnes"], ["VEHICULE", "Véhicules"]] as const).map(([k, l]) => <button key={k || "tout"} aria-pressed={cible === k} onClick={() => setCible(k)} className={`rounded-md px-3 py-1 text-xs font-semibold ${cible === k ? "bg-white shadow-sm" : "text-neutral-500"}`}>{l}</button>)}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          {!titulaire && <button className="btn-ghost px-3 py-1" onClick={() => setTypes(true)}>Types</button>}
          <button className="btn-primary px-3 py-1" onClick={() => setAjout(true)}><Plus className="h-4 w-4" /> Indisponibilité</button>
        </div>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucune indisponibilité sur la période.">
        <ul className="divide-y divide-neutral-100">
          {q.data?.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-sm">
              <span className="rounded px-2 py-0.5 text-xs font-semibold text-white" style={{ background: a.typeIndispo?.couleur ?? (a.type === "RENDEZ_VOUS" ? "#2563eb" : "#dc2626") }}>{a.typeIndispo?.libelle ?? (a.type === "RENDEZ_VOUS" ? "Rendez-vous" : "Indisponible")}</span>
              <span className="min-w-0 flex-1">
                <strong>{titulaire ? "" : `${a.titulaireNom} · `}{a.titre}</strong>
                <span className="block text-xs text-neutral-500">{fmt(a.debut)} → {fmt(a.fin)}{a.lieu ? ` · ${a.lieu}` : ""}{a.demandeId ? " · rendez-vous prestataire" : ""}</span>
              </span>
              {a.typeIndispo && !a.typeIndispo.bloquant && <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">non bloquant</Badge>}
              {!a.demandeId && <button className="text-neutral-400 hover:text-brand" aria-label={`Supprimer ${a.titre}`} onClick={() => window.confirm(`Supprimer « ${a.titre} » ?`) && suppr.mutate(a.id)}><Trash2 className="h-4 w-4" /></button>}
            </li>
          ))}
        </ul>
      </QueryState>
      {ajout && <AjoutIndispo coop={coop} personnes={personnes} titulaire={titulaire} onClose={() => setAjout(false)} />}
      {types && <TypesModal onClose={() => setTypes(false)} />}
    </section>
  );
}

function AjoutIndispo({ coop, personnes, titulaire, onClose }: { coop: boolean; personnes: Personne[]; titulaire?: { type: string; id: string; nom: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const types = useQuery({ queryKey: ["equipe", "types"], queryFn: () => api<TypeIndispo[]>("indisponibilites/types") });
  const cooperativeId = user?.role === "ADMIN" ? "" : user?.cooperativeId ?? "";
  const vehicules = useQuery({ queryKey: ["vehicules", "liste-indispo", cooperativeId, 1, 100], queryFn: () => api<{ items: { id: string; numero: string }[] }>(`vehicules?page=1&pageSize=100&cooperativeId=${encodeURIComponent(cooperativeId)}`), enabled: coop && !titulaire });
  const demain = new Date(Date.now() + 86400000);
  demain.setHours(8, 0, 0, 0);
  const [f, setF] = useState({ cible: titulaire?.type === "VEHICULE" ? "VEHICULE" : "PERSONNE", qui: titulaire ? `${titulaire.type}:${titulaire.id}` : "", typeIndispoId: "", titre: "", debut: isoLocal(demain), fin: isoLocal(new Date(demain.getTime() + 9 * 3600000)) });
  const [conflits, setConflits] = useState<string[] | null>(null);
  const m = useMutation({
    mutationFn: () => {
      const [titulaireType, titulaireId] = f.qui.split(":");
      const t = types.data?.find((x) => x.id === f.typeIndispoId);
      return post<{ conflits: string[] }>("indisponibilites", { titulaireType, titulaireId, typeIndispoId: f.typeIndispoId || null, titre: f.titre || t?.libelle || "Indisponibilité", debut: new Date(f.debut).toISOString(), fin: new Date(f.fin).toISOString() });
    },
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["equipe"] }); qc.invalidateQueries({ queryKey: ["planning"] }); if (r.conflits.length) setConflits(r.conflits); else onClose(); },
  });
  const typesCible = (types.data ?? []).filter((t) => t.cible === "TOUS" || t.cible === f.cible);
  return (
    <Modal title="Nouvelle indisponibilité" onClose={onClose}>
      {conflits ? (
        <div className="space-y-3 text-sm">
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">Indisponibilité enregistrée. Affectations déjà prévues sur la période, à réaffecter :</p>
          <ul className="list-disc pl-5">{conflits.map((c) => <li key={c}>{c}</li>)}</ul>
          <div className="flex justify-end"><button className="btn-primary" onClick={onClose}>Compris</button></div>
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          {!titulaire && coop && (
            <div className="flex gap-2" role="group" aria-label="Cible">
              {(["PERSONNE", "VEHICULE"] as const).map((k) => <button key={k} type="button" aria-pressed={f.cible === k} onClick={() => setF({ ...f, cible: k, qui: "", typeIndispoId: "" })} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ring-1 ${f.cible === k ? "bg-ink text-white ring-ink" : "ring-neutral-200"}`}>{k === "PERSONNE" ? "Personne" : "Véhicule"}</button>)}
            </div>
          )}
          {!titulaire && (
            <label className="block text-sm">{f.cible === "VEHICULE" ? "Véhicule" : "Personne"}
              <select className="input" required value={f.qui} onChange={(e) => setF({ ...f, qui: e.target.value })}>
                <option value="">— Choisir —</option>
                {f.cible === "VEHICULE" ? vehicules.data?.items.map((v) => <option key={v.id} value={`VEHICULE:${v.id}`}>{v.numero}</option>) : personnes.map((p) => <option key={p.id} value={`${p.type}:${p.id}`}>{p.nom} — {p.fonction}</option>)}
              </select>
            </label>
          )}
          <label className="block text-sm">Type
            <select className="input" value={f.typeIndispoId} onChange={(e) => setF({ ...f, typeIndispoId: e.target.value })} required>
              <option value="">— Choisir —</option>
              {typesCible.map((t) => <option key={t.id} value={t.id}>{t.libelle}{t.bloquant ? "" : " (non bloquant)"}</option>)}
            </select>
          </label>
          <label className="block text-sm">Précision<input className="input" placeholder="Ex. Garage Ankorondrano, certificat médical…" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm">Début<input type="datetime-local" className="input" required value={f.debut} onChange={(e) => setF({ ...f, debut: e.target.value })} /></label>
            <label className="text-sm">Fin<input type="datetime-local" className="input" required value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} /></label>
          </div>
          <p className="text-xs text-neutral-500">Une indisponibilité bloquante empêche d'affecter la personne ou le véhicule (départ, tâche d'équipe) sur la période.</p>
          {m.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(m.error as Error).message}</p>}
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={m.isPending}>Enregistrer</button></div>
        </form>
      )}
    </Modal>
  );
}

function TypesModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["equipe", "types"], queryFn: () => api<TypeIndispo[]>("indisponibilites/types") });
  const [f, setF] = useState({ code: "", libelle: "", cible: "PERSONNE", couleur: "#0891b2", bloquant: true });
  const m = useMutation({ mutationFn: () => post("indisponibilites/types", f), onSuccess: () => { setF({ ...f, code: "", libelle: "" }); qc.invalidateQueries({ queryKey: ["equipe", "types"] }); } });
  const commun = (t: TypeIndispo) => !t.cooperativeId && !t.partenaireId && !t.organisationId;
  return (
    <Modal title="Types d'indisponibilité" onClose={onClose}>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        <ul className="mb-3 space-y-1 text-sm">
          {q.data?.map((t) => <li key={t.id} className="flex items-center gap-2"><span className="h-3 w-3 rounded" style={{ background: t.couleur }} /><span className="flex-1">{t.libelle} <span className="text-xs text-neutral-500">({t.cible === "PERSONNE" ? "personne" : t.cible === "VEHICULE" ? "véhicule" : "tous"}{t.bloquant ? "" : ", non bloquant"})</span></span><span className="text-xs text-neutral-400">{commun(t) ? "commun" : "propre"}</span></li>)}
        </ul>
      </QueryState>
      <form className="space-y-2 rounded-xl bg-neutral-50 p-3" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        <p className="text-sm font-semibold">Ajouter un type</p>
        <div className="grid grid-cols-[110px_1fr_60px] gap-2">
          <input className="input py-1 font-mono uppercase" placeholder="CODE" aria-label="Code" required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} />
          <input className="input py-1" placeholder="Libellé" aria-label="Libellé" required value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} />
          <input type="color" className="h-9 w-full rounded border border-neutral-300" aria-label="Couleur" value={f.couleur} onChange={(e) => setF({ ...f, couleur: e.target.value })} />
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <select className="input w-auto py-1" aria-label="Cible" value={f.cible} onChange={(e) => setF({ ...f, cible: e.target.value })}><option value="PERSONNE">Personne</option><option value="VEHICULE">Véhicule</option><option value="TOUS">Personne et véhicule</option></select>
          <label className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.bloquant} onChange={(e) => setF({ ...f, bloquant: e.target.checked })} /> Bloquant</label>
          <button className="btn-primary ml-auto py-1" disabled={m.isPending}>Ajouter</button>
        </div>
        {m.error && <p role="alert" className="text-xs text-brand">{(m.error as Error).message}</p>}
      </form>
    </Modal>
  );
}
