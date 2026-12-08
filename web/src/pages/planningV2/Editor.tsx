import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy, Plus, Trash2, X } from "lucide-react";
import { api, post, put } from "../../api";
import { JOUR_LABEL, JOURS, ligneLabel, type Jour, type Ligne } from "../planning/types";
import { SeatMap } from "./SeatMap";
import { emptyGrille, type Grille, type PlanningModelV2, type VehicleModelV2 } from "./types";

interface RouteDraft {
  key: string;
  ligneId: string;
  vehicleModelId: string;
  grille: Grille;
}

const SEMAINE: Jour[] = ["MAR", "MER", "JEU", "VEN"];
let seq = 0;

export function ModelEditor({ model, onClose }: { model: PlanningModelV2 | null; onClose: () => void }) {
  const qc = useQueryClient();
  const lignes = useQuery({ queryKey: ["lignes"], queryFn: () => api<Ligne[]>("lignes") });
  const vms = useQuery({ queryKey: ["v2", "vehicle-models"], queryFn: () => api<VehicleModelV2[]>("v2/vehicle-models"), refetchOnMount: "always" });
  const [nom, setNom] = useState(model?.nom ?? "");
  const [description, setDescription] = useState(model?.description ?? "");
  const [actif, setActif] = useState(model?.actif ?? true);
  const [routes, setRoutes] = useState<RouteDraft[]>(
    () => model?.routes.map((r) => ({ key: r.id, ligneId: r.ligne.id, vehicleModelId: r.vehicleModel.id, grille: r.grille })) ?? [],
  );
  const [err, setErr] = useState("");

  useEffect(() => {
    const firstModelId = vms.data?.[0]?.id;
    if (!firstModelId) return;
    setRoutes((current) => current.map((route) => route.vehicleModelId ? route : { ...route, vehicleModelId: firstModelId }));
  }, [vms.data]);

  const save = useMutation({
    mutationFn: () => {
      const body = { nom, description: description || null, actif, routes: routes.map(({ ligneId, vehicleModelId, grille }) => ({ ligneId, vehicleModelId, grille })) };
      return model ? put<PlanningModelV2>(`v2/planning-models/${model.id}`, body) : post<PlanningModelV2>("v2/planning-models", body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["v2", "planning-models"] });
      onClose();
    },
    onError: (e) => setErr((e as Error).message),
  });

  const update = (key: string, patch: Partial<RouteDraft>) => setRoutes((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const used = new Set(routes.map((r) => r.ligneId));
  const total = routes.reduce((s, r) => s + JOURS.reduce((t, j) => t + r.grille[j].length, 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="btn-ghost" onClick={onClose}>
          <ArrowLeft className="h-4 w-4" /> Retour aux modèles
        </button>
        <div className="flex items-center gap-3 text-sm text-neutral-500">
          <span>{routes.length} destination{routes.length > 1 ? "s" : ""} · {total} départ{total > 1 ? "s" : ""} / semaine</span>
          <button className="btn-primary" disabled={save.isPending} onClick={() => { setErr(""); save.mutate(); }}>
            Enregistrer le modèle
          </button>
        </div>
      </div>
      {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}

      <div className="card grid gap-4 p-5 md:grid-cols-[1fr_2fr_auto]">
        <div>
          <label className="label" htmlFor="nom">Nom du modèle</label>
          <input id="nom" className="input" placeholder="Ex. Plan standard" value={nom} onChange={(e) => setNom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="desc">Description</label>
          <input id="desc" className="input" placeholder="Ex. Rythme habituel hors fêtes" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <label className="flex items-end gap-2 pb-2 text-sm font-medium">
          <input type="checkbox" className="h-4 w-4 accent-brand" checked={actif} onChange={(e) => setActif(e.target.checked)} /> Actif
        </label>
      </div>

      {routes.map((r) => (
        <RouteCard
          key={r.key}
          route={r}
          lignes={(lignes.data ?? []).filter((l) => l.id === r.ligneId || !used.has(l.id))}
          vms={vms.data ?? []}
          onChange={(p) => update(r.key, p)}
          onRemove={() => setRoutes((rs) => rs.filter((x) => x.key !== r.key))}
        />
      ))}

      <button
        className="card flex w-full items-center justify-center gap-2 border-2 border-dashed border-neutral-300 p-5 text-sm font-semibold text-neutral-600 shadow-none ring-0 hover:border-brand hover:text-brand"
        disabled={!!lignes.data && used.size >= lignes.data.length || vms.isLoading || !vms.data?.length}
        onClick={() =>
          setRoutes((rs) => [...rs, { key: `new-${++seq}`, ligneId: "", vehicleModelId: vms.data?.[0]?.id ?? "", grille: emptyGrille() }])
        }
      >
        <Plus className="h-4 w-4" /> Ajouter un planning de destination
      </button>
    </div>
  );
}

function RouteCard({
  route,
  lignes,
  vms,
  onChange,
  onRemove,
}: {
  route: RouteDraft;
  lignes: Ligne[];
  vms: VehicleModelV2[];
  onChange: (p: Partial<RouteDraft>) => void;
  onRemove: () => void;
}) {
  const vm = vms.find((v) => v.id === route.vehicleModelId);
  const ligne = lignes.find((l) => l.id === route.ligneId);
  const [draft, setDraft] = useState<Partial<Record<Jour, string>>>({});
  const parJourMax = Math.max(...JOURS.map((j) => route.grille[j].length));
  const nbSemaine = JOURS.reduce((t, j) => t + route.grille[j].length, 0);

  const addHeure = (j: Jour) => {
    const h = draft[j];
    if (!h || route.grille[j].includes(h)) return;
    onChange({ grille: { ...route.grille, [j]: [...route.grille[j], h].sort() } });
    setDraft({ ...draft, [j]: "" });
  };
  const removeHeure = (j: Jour, h: string) => onChange({ grille: { ...route.grille, [j]: route.grille[j].filter((x) => x !== h) } });
  const copyLundi = () => {
    const g = { ...route.grille };
    for (const j of SEMAINE) g[j] = [...route.grille.LUN];
    onChange({ grille: g });
  };

  return (
    <section className="card overflow-hidden" aria-label={ligne ? `Planning ${ligneLabel(ligne)}` : "Nouvelle destination"}>
      <div className="flex items-center gap-2 border-b border-neutral-100 px-5 py-3" style={{ borderLeft: `4px solid ${ligne?.color ?? "#d4d4d4"}` }}>
        <h3 className="flex-1 font-semibold">{ligne ? ligneLabel(ligne) : "Nouvelle destination"}</h3>
        <span className="text-sm text-neutral-500">
          {nbSemaine} départ{nbSemaine > 1 ? "s" : ""} / semaine{vm ? ` · ${nbSemaine * vm.capacite} places` : ""}
        </span>
        <button className="ml-2 text-neutral-400 hover:text-brand" aria-label="Retirer cette destination" onClick={onRemove}>
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-[300px_1fr]">
        {/* Destination + véhicule */}
        <div className="space-y-4">
          <div>
            <label className="label">Destination</label>
            <select className="input" aria-label="Destination" value={route.ligneId} onChange={(e) => onChange({ ligneId: e.target.value })}>
              <option value="">— Sélectionner —</option>
              {lignes.map((l) => (
                <option key={l.id} value={l.id}>{ligneLabel(l)} ({l.distanceKm} km)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Modèle de véhicule</label>
            <select className="input" aria-label="Modèle de véhicule" value={route.vehicleModelId} onChange={(e) => onChange({ vehicleModelId: e.target.value })}>
              {vms.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          </div>
          {vm && (
            <div className="flex gap-4 rounded-xl bg-neutral-50 p-3">
              <SeatMap model={vm} />
              <dl className="space-y-1.5 text-sm">
                <div><dt className="inline text-neutral-500">Places : </dt><dd className="inline font-semibold">{vm.capacite}</dd></div>
                <div><dt className="inline text-neutral-500">Rangées : </dt><dd className="inline font-semibold">{vm.rangees}</dd></div>
                <div>
                  <dt className="text-neutral-500">Dans la flotte :</dt>
                  <dd className="font-semibold">
                    {vm.flotte?.total ?? 0} véhicule{(vm.flotte?.total ?? 0) > 1 ? "s" : ""}
                    <span className="block text-xs font-normal text-neutral-500">dont {vm.flotte?.enEtat ?? 0} en état de rouler</span>
                  </dd>
                </div>
                {vm.flotte && parJourMax > vm.flotte.enEtat && (
                  <p className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
                    Jusqu'à {parJourMax} départs le même jour : plus que de véhicules disponibles.
                  </p>
                )}
              </dl>
            </div>
          )}
        </div>

        {/* Grille hebdomadaire */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label mb-0">Départs de la semaine</span>
            <button className="text-xs font-semibold text-brand hover:underline" onClick={copyLundi} type="button">
              <Copy className="mr-1 inline h-3 w-3" /> Copier le lundi sur mardi → vendredi
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {JOURS.map((j) => {
              const weekend = j === "SAM" || j === "DIM";
              return (
                <div key={j} className={`flex flex-col gap-1.5 rounded-xl p-2 ring-1 ${weekend ? "bg-neutral-50 ring-neutral-200" : "bg-white ring-neutral-200"}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-neutral-600">{JOUR_LABEL[j]}</span>
                    <span className="text-[11px] text-neutral-400">{route.grille[j].length || ""}</span>
                  </div>
                  {route.grille[j].map((h) => (
                    <span key={h} className="flex items-center justify-between rounded-md bg-brand-soft px-2 py-1 text-sm font-semibold text-brand-dark">
                      {h}
                      <button aria-label={`Supprimer le départ de ${h} le ${JOUR_LABEL[j]}`} onClick={() => removeHeure(j, h)} className="text-brand-dark/60 hover:text-brand-dark">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <form
                    className="flex gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      addHeure(j);
                    }}
                  >
                    <input
                      type="time"
                      aria-label={`Heure de départ ${JOUR_LABEL[j]}`}
                      className="w-full min-w-0 rounded-md border border-neutral-200 px-1 py-0.5 text-xs"
                      value={draft[j] ?? ""}
                      onChange={(e) => setDraft({ ...draft, [j]: e.target.value })}
                    />
                    <button className="rounded-md bg-ink px-1.5 text-white disabled:opacity-30" disabled={!draft[j]} aria-label={`Ajouter le départ ${JOUR_LABEL[j]}`}>
                      <Plus className="h-3 w-3" />
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
