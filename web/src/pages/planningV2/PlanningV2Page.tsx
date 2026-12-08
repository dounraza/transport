import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { api, del } from "../../api";
import { useAuth } from "../../auth";
import { Badge, PageHeader, QueryState, TexteLong } from "../../components/ui";
import { JOUR_LABEL, JOURS, ligneLabel } from "../planning/types";
import { ApplyDialog } from "./ApplyDialog";
import { ModelEditor } from "./Editor";
import { SeatMap } from "./SeatMap";
import type { PlanningModelV2 } from "./types";

export function PlanningV2Page({ embedded }: { embedded?: boolean } = {}) {
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["v2", "planning-models"], queryFn: () => api<PlanningModelV2[]>("v2/planning-models") });
  const [editing, setEditing] = useState<PlanningModelV2 | "new" | null>(null);
  const [applying, setApplying] = useState<PlanningModelV2 | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => del(`v2/planning-models/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["v2", "planning-models"] }),
  });

  if (editing)
    return (
      <>
        <PageHeader title={editing === "new" ? "Nouveau modèle de planning" : `Modifier « ${editing.nom} »`} subtitle="Une carte par destination : véhicule et heures de départ jour par jour" />
        <ModelEditor model={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      </>
    );

  return (
    <>
      {embedded ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-neutral-500">Modèles de planning : des plans types par destination (modèle de véhicule, jours et heures de départ), à appliquer en un clic sur un mois entier.</p>
          {canEdit && <button className="btn-primary" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> Nouveau modèle</button>}
        </div>
      ) : (
        <>
          <PageHeader
            title="Modèles de planning"
            subtitle="Des plans types, par destination, à appliquer en un clic sur un mois entier"
            actions={
              canEdit && (
                <button className="btn-primary" onClick={() => setEditing("new")}>
                  <Plus className="h-4 w-4" /> Nouveau modèle
                </button>
              )
            }
          />
          <p className="mb-4 rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-800">
            Les départs créés par un modèle apparaissent dans le calendrier du « Planning trajet », où l'on affecte véhicules et chauffeurs.
          </p>
        </>
      )}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun modèle de planning : créez le premier.">
        <div className="grid gap-4 xl:grid-cols-2">
          {q.data?.map((m) => (
            <article key={m.id} className="card flex flex-col">
              <div className="flex items-start justify-between gap-3 border-b border-neutral-100 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-semibold">{m.nom}</h2>
                    {!m.actif && <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactif</Badge>}
                  </div>
                  <TexteLong texte={m.description} className="text-sm text-neutral-500" />
                </div>
                <div className="text-right text-sm">
                  <p><span className="font-bold">{m.departsParSemaine}</span> départs / semaine</p>
                  <p className="text-neutral-500">{m.placesParSemaine.toLocaleString("fr-FR")} places</p>
                </div>
              </div>
              <ul className="flex-1 divide-y divide-neutral-100">
                {m.routes.map((r) => (
                  <li key={r.id} className="flex items-center gap-4 px-5 py-3">
                    <SeatMap model={r.vehicleModel} compact />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-semibold">
                        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: r.ligne.color ?? "#999" }} aria-hidden />
                        {ligneLabel(r.ligne)}
                      </p>
                      <p className="text-xs text-neutral-500">{r.vehicleModel.name}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {JOURS.map((j) => (
                          <span
                            key={j}
                            title={r.grille[j].join(", ") || "Aucun départ"}
                            className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${r.grille[j].length ? "bg-brand text-white" : "bg-neutral-100 text-neutral-400"}`}
                          >
                            {JOUR_LABEL[j]} {r.grille[j].length || ""}
                          </span>
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              {canEdit && (
                <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-100 p-4">
                  <button
                    className="btn-ghost"
                    aria-label={`Supprimer ${m.nom}`}
                    onClick={() => window.confirm(`Supprimer le modèle « ${m.nom} » ? Les départs déjà créés sont conservés.`) && remove.mutate(m.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button className="btn-ghost" onClick={() => setEditing(m)}>
                    <Pencil className="h-4 w-4" /> Modifier
                  </button>
                  <button className="btn-primary" disabled={!m.actif} onClick={() => setApplying(m)}>
                    <CalendarPlus className="h-4 w-4" /> Appliquer à un mois
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </QueryState>
      {applying && <ApplyDialog model={applying} onClose={() => setApplying(null)} />}
    </>
  );
}
