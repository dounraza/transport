import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Wand2 } from "lucide-react";
import { post } from "../../api";
import { Modal } from "../../components/ui";
import type { ApplyResult, PlanningModelV2 } from "./types";

function nextMonths(n: number) {
  const d = new Date();
  return Array.from({ length: n }, (_, i) => {
    const m = new Date(d.getFullYear(), d.getMonth() + i, 1);
    return {
      value: `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`,
      label: m.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
    };
  });
}

export function ApplyDialog({ model, onClose }: { model: PlanningModelV2; onClose: () => void }) {
  const qc = useQueryClient();
  const months = nextMonths(6);
  const [month, setMonth] = useState(months[1].value);
  const [preview, setPreview] = useState<ApplyResult | null>(null);
  const [err, setErr] = useState("");

  const run = useMutation({
    mutationFn: (confirm: boolean) => post<ApplyResult>(`v2/planning-models/${model.id}/apply`, { month, confirm }),
    onSuccess: (r) => {
      setPreview(r);
      if (r.confirme) qc.invalidateQueries({ queryKey: ["planning"] });
    },
    onError: (e) => setErr((e as Error).message),
  });

  if (preview?.confirme)
    return (
      <Modal title="Modèle appliqué" onClose={onClose}>
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <CheckCircle2 className="h-10 w-10 text-green-600" />
          <p className="text-lg font-semibold">{preview.crees} départs créés</p>
          <p className="text-sm text-neutral-500">Affectez maintenant les véhicules et les chauffeurs dans le calendrier.</p>
          <Link to="/planning" className="btn-primary mt-2">Ouvrir le calendrier</Link>
        </div>
      </Modal>
    );

  const alertesParModele = Object.entries(
    (preview?.alertes ?? []).reduce<Record<string, number>>((acc, a) => ({ ...acc, [a.vehicleModel]: (acc[a.vehicleModel] ?? 0) + 1 }), {}),
  );

  return (
    <Modal title={`Appliquer « ${model.nom} »`} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="mois">Mois</label>
          <select id="mois" className="input capitalize" value={month} onChange={(e) => { setMonth(e.target.value); setPreview(null); setErr(""); }}>
            {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>

        {preview && (
          <div className="space-y-3 rounded-xl bg-neutral-50 p-4 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-white p-3 ring-1 ring-neutral-200">
                <p className="text-2xl font-bold">{preview.aCreer}</p>
                <p className="text-neutral-500">départs à créer</p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-neutral-200">
                <p className="text-2xl font-bold">{preview.placesOffertes.toLocaleString("fr-FR")}</p>
                <p className="text-neutral-500">places offertes</p>
              </div>
            </div>
            <table className="w-full text-left">
              <thead className="text-xs uppercase text-neutral-500">
                <tr><th className="py-1">Destination</th><th>Véhicule</th><th className="text-right">Départs</th></tr>
              </thead>
              <tbody>
                {preview.parDestination.map((p) => (
                  <tr key={p.ligne} className="border-t border-neutral-200">
                    <td className="py-1.5">{p.ligne}</td>
                    <td className="text-neutral-500">{p.vehicleModel}</td>
                    <td className="text-right font-semibold">
                      {p.aCreer}
                      {p.dejaPlanifies > 0 && <span className="block text-xs font-normal text-amber-700">+{p.dejaPlanifies} déjà planifiés</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.dejaPlanifies > 0 && <p className="text-amber-700">{preview.dejaPlanifies} départ(s) existent déjà à la même heure : ils ne seront pas recréés.</p>}
            {alertesParModele.length > 0 && (
              <div className="flex gap-2 rounded-lg bg-amber-50 p-3 text-amber-800">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <div>
                  {alertesParModele.map(([vm, n]) => (
                    <p key={vm}>{vm} : {n} jour{n > 1 ? "s" : ""} où les départs dépassent le nombre de véhicules en état.</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}

        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Annuler</button>
          {!preview ? (
            <button className="btn-primary" disabled={run.isPending} onClick={() => { setErr(""); run.mutate(false); }}>
              <Wand2 className="h-4 w-4" /> Calculer l'aperçu
            </button>
          ) : (
            <button className="btn-primary" disabled={preview.aCreer === 0 || run.isPending} onClick={() => run.mutate(true)}>
              Créer {preview.aCreer} départs
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
