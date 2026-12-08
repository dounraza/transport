import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, del, post, put } from "../../api";
import { Modal, QueryState } from "../../components/ui";
import { JOUR_LABEL, JOURS, ligneLabel, type Jour, type Ligne, type Template } from "./types";

interface Model {
  id: string;
  name: string;
  capacite: number;
}

export function TemplatesPanel() {
  const q = useQuery({ queryKey: ["templates"], queryFn: () => api<Template[]>("planning/templates") });
  const [editing, setEditing] = useState<Template | "new" | null>(null);
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: (id: string) => del(`planning/templates/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["templates"] }),
  });

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 p-4">
        <div>
          <h2 className="font-semibold">Modèles d'itinéraire</h2>
          <p className="text-sm text-neutral-500">Nombre de départs par jour et par ligne, utilisés pour générer le planning.</p>
        </div>
        <button className="btn-primary" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" /> Créer un modèle
        </button>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun modèle : créez-en un pour générer votre planning.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Ligne</th>
                <th>Distance</th>
                <th>Modèle véhicule</th>
                <th>Heure</th>
                <th>Semaine</th>
                <th>Week-end</th>
                <th>Jours</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {q.data?.map((t) => (
                <tr key={t.id}>
                  <td>
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: t.ligne.color ?? "#999" }} aria-hidden />
                    <span className="font-semibold">{ligneLabel(t.ligne)}</span>
                  </td>
                  <td>{t.ligne.distanceKm} km</td>
                  <td>{t.modele?.name ?? <span className="text-neutral-400">Non lié</span>}</td>
                  <td>{t.heure ?? <span className="text-neutral-400">—</span>}</td>
                  <td>{t.quotaSemaine} / jour</td>
                  <td>{t.quotaWeekend} / jour</td>
                  <td>
                    <div className="flex gap-1">
                      {JOURS.map((j) => (
                        <span key={j} className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${t.jours.includes(j) ? "bg-brand text-white" : "bg-neutral-100 text-neutral-400"}`}>
                          {JOUR_LABEL[j][0]}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="text-right">
                    <button className="mr-3 text-neutral-500 hover:text-brand" aria-label={`Modifier ${ligneLabel(t.ligne)}`} onClick={() => setEditing(t)}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className="text-neutral-500 hover:text-brand"
                      aria-label={`Supprimer ${ligneLabel(t.ligne)}`}
                      onClick={() => {
                        if (window.confirm(`Supprimer le modèle ${ligneLabel(t.ligne)} ? Les départs déjà générés sont conservés.`)) remove.mutate(t.id);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
      {editing && <TemplateForm template={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function TemplateForm({ template, onClose }: { template: Template | null; onClose: () => void }) {
  const qc = useQueryClient();
  const lignes = useQuery({ queryKey: ["lignes"], queryFn: () => api<Ligne[]>("lignes") });
  const models = useQuery({ queryKey: ["vehicle-models"], queryFn: () => api<Model[]>("vehicle-models"), staleTime: Infinity });
  const templates = qc.getQueryData<Template[]>(["templates"]) ?? [];
  const [f, setF] = useState({
    ligneId: template?.ligneId ?? "",
    modeleId: template?.modele?.id ?? "",
    heure: template?.heure ?? "",
    quotaSemaine: template?.quotaSemaine ?? 1,
    quotaWeekend: template?.quotaWeekend ?? 0,
    jours: template?.jours ?? (["LUN", "MAR", "MER", "JEU", "VEN"] as Jour[]),
  });
  const [err, setErr] = useState("");

  const weekendCoche = f.jours.includes("SAM") || f.jours.includes("DIM");
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, modeleId: f.modeleId || null };
      return template ? put(`planning/templates/${template.id}`, body) : post("planning/templates", body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["templates"] });
      onClose();
    },
    onError: (e) => setErr((e as Error).message),
  });

  // Lignes déjà dotées d'un modèle : non proposées à la création (unicité coopérative/ligne)
  const usedLignes = new Set(templates.filter((t) => t.id !== template?.id).map((t) => t.ligneId));

  return (
    <Modal title={template ? "Modifier le modèle" : "Créer un modèle d'itinéraire"} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div>
          <label className="label" htmlFor="ligne">Ligne</label>
          <select id="ligne" className="input" value={f.ligneId} onChange={(e) => setF({ ...f, ligneId: e.target.value })} required>
            <option value="">— Sélectionner une ligne —</option>
            {lignes.data?.filter((l) => !usedLignes.has(l.id)).map((l) => (
              <option key={l.id} value={l.id}>{ligneLabel(l)} ({l.distanceKm} km)</option>
            ))}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="modele">Modèle véhicule</label>
            <select id="modele" className="input" value={f.modeleId} onChange={(e) => setF({ ...f, modeleId: e.target.value })}>
              <option value="">— Aucun —</option>
              {models.data?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="heure">Heure habituelle</label>
            <input id="heure" type="time" className="input" value={f.heure} onChange={(e) => setF({ ...f, heure: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="qs">Départs par jour en semaine</label>
            <input id="qs" type="number" min={0} max={50} className="input" value={f.quotaSemaine} onChange={(e) => setF({ ...f, quotaSemaine: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label" htmlFor="qw">Départs par jour le week-end</label>
            <input id="qw" type="number" min={0} max={50} className="input" value={f.quotaWeekend} onChange={(e) => setF({ ...f, quotaWeekend: Number(e.target.value) })} />
          </div>
        </div>
        <fieldset>
          <legend className="label">Jours de départ</legend>
          <div className="flex flex-wrap gap-2">
            {JOURS.map((j) => {
              const on = f.jours.includes(j);
              return (
                <button
                  type="button"
                  key={j}
                  aria-pressed={on}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 ${on ? "bg-brand text-white ring-brand" : "bg-white text-neutral-600 ring-neutral-200"}`}
                  onClick={() => setF({ ...f, jours: on ? f.jours.filter((x) => x !== j) : JOURS.filter((x) => x === j || f.jours.includes(x)) })}
                >
                  {JOUR_LABEL[j]}
                </button>
              );
            })}
          </div>
          {f.quotaWeekend > 0 && !weekendCoche && <p className="mt-2 text-sm text-amber-700">Quota week-end renseigné : cochez samedi ou dimanche.</p>}
        </fieldset>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn-primary" disabled={save.isPending}>Enregistrer le modèle</button>
        </div>
      </form>
    </Modal>
  );
}
