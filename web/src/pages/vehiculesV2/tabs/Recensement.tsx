import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { api, post } from "../../../api";
import { Badge, QueryState } from "../../../components/ui";
import { isoDay } from "../../planning/types";
import { fmtDate, type Recensement } from "../types";
import { ErrorMsg, Section, useRefreshVehicule } from "./shared";

const POINTS = ["Pneus", "Freins", "Éclairage", "Extincteur", "Trousse de secours", "Ceintures", "Rétroviseurs", "Propreté"];
const ETAT = { BON: ["Bon", "bg-green-50 text-green-700 ring-green-600/20"], MOYEN: ["Moyen", "bg-amber-50 text-amber-700 ring-amber-600/20"], MAUVAIS: ["Mauvais", "bg-red-50 text-red-700 ring-red-600/20"] } as const;

export function OngletRecensement({ id, canEdit }: { id: string; canEdit: boolean }) {
  const refresh = useRefreshVehicule(id);
  const q = useQuery({ queryKey: ["v2", "veh", id, "recensements"], queryFn: () => api<Recensement[]>(`v2/vehicules/${id}/recensements`) });
  const [form, setForm] = useState({ date: isoDay(new Date()), lieu: "", kilometrage: "", etatGeneral: "BON" as Recensement["etatGeneral"], observations: "" });
  const [checks, setChecks] = useState<Record<string, boolean>>(Object.fromEntries(POINTS.map((p) => [p, true])));
  const [err, setErr] = useState("");
  const add = useMutation({
    mutationFn: () =>
      post(`v2/vehicules/${id}/recensements`, {
        ...form,
        lieu: form.lieu || null,
        observations: form.observations || null,
        kilometrage: form.kilometrage ? Number(form.kilometrage) : null,
        controles: POINTS.map((point) => ({ point, ok: checks[point] })),
      }),
    onSuccess: () => {
      setForm({ ...form, lieu: "", kilometrage: "", observations: "" });
      setErr("");
      refresh();
    },
    onError: (e) => setErr((e as Error).message),
  });

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="xl:col-span-2">
        <Section title="Historique des recensements">
          <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun recensement enregistré.">
            <ol className="relative space-y-4 border-l-2 border-neutral-200 pl-5">
              {q.data?.map((r) => (
                <li key={r.id} className="relative">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-brand" aria-hidden />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{fmtDate(r.date)}</span>
                    <Badge className={ETAT[r.etatGeneral][1]}>{ETAT[r.etatGeneral][0]}</Badge>
                    <span className="text-sm text-neutral-500">{[r.lieu, r.kilometrage != null ? `${r.kilometrage.toLocaleString("fr-FR")} km` : null, r.agentNom].filter(Boolean).join(" · ")}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {r.controles.map((c) => (
                      <span key={c.point} className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${c.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                        {c.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} {c.point}
                      </span>
                    ))}
                  </div>
                  {r.observations && <p className="mt-2 rounded-lg bg-neutral-50 px-3 py-2 text-sm">{r.observations}</p>}
                </li>
              ))}
            </ol>
          </QueryState>
        </Section>
      </div>
      {canEdit && (
        <Section title="Nouveau recensement">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); add.mutate(); }}>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" aria-label="Date" className="input" max={isoDay(new Date())} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
              <input type="number" aria-label="Kilométrage" placeholder="Kilométrage" className="input" value={form.kilometrage} onChange={(e) => setForm({ ...form, kilometrage: e.target.value })} />
            </div>
            <input className="input" placeholder="Lieu (gare, parking…)" value={form.lieu} onChange={(e) => setForm({ ...form, lieu: e.target.value })} />
            <fieldset>
              <legend className="label">État général</legend>
              <div className="flex gap-2">
                {(Object.keys(ETAT) as Recensement["etatGeneral"][]).map((k) => (
                  <button type="button" key={k} aria-pressed={form.etatGeneral === k} onClick={() => setForm({ ...form, etatGeneral: k })} className={`flex-1 rounded-lg px-2 py-1.5 text-sm font-semibold ring-1 ${form.etatGeneral === k ? "bg-ink text-white ring-ink" : "ring-neutral-200"}`}>
                    {ETAT[k][0]}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="label">Points contrôlés (décocher si non conforme)</legend>
              <div className="grid grid-cols-2 gap-1.5">
                {POINTS.map((p) => (
                  <label key={p} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-brand" checked={checks[p]} onChange={(e) => setChecks({ ...checks, [p]: e.target.checked })} /> {p}
                  </label>
                ))}
              </div>
            </fieldset>
            <textarea className="input" rows={3} placeholder="Observations" value={form.observations} onChange={(e) => setForm({ ...form, observations: e.target.value })} />
            <ErrorMsg msg={err} />
            <button className="btn-primary w-full" disabled={add.isPending}>Enregistrer le recensement</button>
          </form>
        </Section>
      )}
    </div>
  );
}
