import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { api, del, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, QueryState } from "../../components/ui";
import { isoDay } from "../planning/types";

type TypePrix = "ENFANT" | "STANDARD" | "HAUTE_SAISON";
interface Categorie {
  id: string;
  nom: string;
  typePrix: TypePrix;
  couleur: string | null;
  dateDebut: string | null;
  dateFin: string | null;
  ordre: number;
  actif: boolean;
}
const TYPE_LABEL: Record<TypePrix, string> = { ENFANT: "Prix enfant (minimum)", STANDARD: "Prix standard", HAUTE_SAISON: "Prix haute saison (maximum)" };
const d = (s: string | null) => (s ? s.slice(0, 10) : "");
const fmt = (s: string | null) => (s ? new Date(s).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : null);

function etat(c: Categorie) {
  const t = isoDay(new Date());
  if (!c.actif) return ["Inactive", "bg-neutral-100 text-neutral-500 ring-neutral-300"] as const;
  if (c.dateDebut && d(c.dateDebut) > t) return ["Programmée", "bg-blue-50 text-blue-700 ring-blue-600/20"] as const;
  if (c.dateFin && d(c.dateFin) < t) return ["Terminée", "bg-neutral-100 text-neutral-500 ring-neutral-300"] as const;
  return ["Affichée", "bg-green-50 text-green-700 ring-green-600/20"] as const;
}

export function CategoriesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["pay", "categories"], queryFn: () => api<Categorie[]>("pay/categories") });
  const [editing, setEditing] = useState<Categorie | "new" | null>(null);
  const remove = useMutation({ mutationFn: (id: string) => del(`pay/categories/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["pay"] }) });

  return (
    <>
      <PageHeader
        title="CPP PAY — Catégories de vente"
        subtitle="Navigation de l'outil de vente : enfant, standard, haute saison, avec dates de publication"
        actions={isAdmin && <button className="btn-primary" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> Nouvelle catégorie</button>}
      />
      {!isAdmin && <p className="mb-4 rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-800">Les catégories sont définies par CPP. Elles déterminent quel prix de votre matrice est affiché, et quand.</p>}
      <div className="card overflow-x-auto">
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucune catégorie de vente.">
          <table className="table-base">
            <thead><tr><th>Catégorie</th><th>Prix utilisé</th><th>Publication</th><th>État</th>{isAdmin && <th />}</tr></thead>
            <tbody>
              {q.data?.map((c) => {
                const [l, cls] = etat(c);
                return (
                  <tr key={c.id}>
                    <td className="font-semibold"><span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: c.couleur ?? "#999" }} />{c.nom}</td>
                    <td>{TYPE_LABEL[c.typePrix]}</td>
                    <td>{c.dateDebut || c.dateFin ? `${fmt(c.dateDebut) ?? "…"} → ${fmt(c.dateFin) ?? "…"}` : "Permanente"}</td>
                    <td><Badge className={cls}>{l}</Badge></td>
                    {isAdmin && (
                      <td className="text-right">
                        <button className="mr-3 text-sm font-semibold text-brand hover:underline" onClick={() => setEditing(c)}>Modifier</button>
                        <button className="text-neutral-400 hover:text-brand" aria-label={`Supprimer ${c.nom}`} onClick={() => window.confirm(`Supprimer « ${c.nom} » ?`) && remove.mutate(c.id)}><Trash2 className="inline h-4 w-4" /></button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </QueryState>
      </div>
      {editing && <CategorieForm c={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CategorieForm({ c, onClose }: { c: Categorie | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ nom: c?.nom ?? "", typePrix: c?.typePrix ?? ("HAUTE_SAISON" as TypePrix), couleur: c?.couleur ?? "#dc2626", dateDebut: d(c?.dateDebut ?? null), dateFin: d(c?.dateFin ?? null), ordre: c?.ordre ?? 0, actif: c?.actif ?? true });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, dateDebut: f.dateDebut || null, dateFin: f.dateFin || null };
      return c ? put(`pay/categories/${c.id}`, body) : post("pay/categories", body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pay"] });
      onClose();
    },
    onError: (e) => setErr((e as Error).message),
  });
  return (
    <Modal title={c ? `Modifier « ${c.nom} »` : "Nouvelle catégorie de vente"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div className="grid grid-cols-[1fr_80px] gap-3">
          <div><label className="label" htmlFor="cn">Nom</label><input id="cn" className="input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} required /></div>
          <div><label className="label" htmlFor="cc">Couleur</label><input id="cc" type="color" className="h-10 w-full rounded-lg border border-neutral-300" value={f.couleur} onChange={(e) => setF({ ...f, couleur: e.target.value })} /></div>
        </div>
        <div><label className="label" htmlFor="ct">Prix utilisé</label><select id="ct" className="input" value={f.typePrix} onChange={(e) => setF({ ...f, typePrix: e.target.value as TypePrix })}>{Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="cd">Début de publication</label><input id="cd" type="date" className="input" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} /></div>
          <div><label className="label" htmlFor="cf">Fin de publication</label><input id="cf" type="date" className="input" value={f.dateFin} min={f.dateDebut || undefined} onChange={(e) => setF({ ...f, dateFin: e.target.value })} /></div>
        </div>
        <p className="text-xs text-neutral-500">Sans dates, la catégorie est affichée en permanence. Avec des dates, l'outil de vente l'affiche automatiquement pendant cette période.</p>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="co">Ordre d'affichage</label><input id="co" type="number" min={0} className="input" value={f.ordre} onChange={(e) => setF({ ...f, ordre: Number(e.target.value) })} /></div>
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Active</label>
        </div>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}
