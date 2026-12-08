import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Wand2 } from "lucide-react";
import { api, post } from "../../api";
import { Modal } from "../../components/ui";
import { isoDay, ligneLabel, type GenerateResult, type Template } from "./types";

type Preset = "semaine" | "mois" | "perso";

function range(preset: Preset): [string, string] {
  const d = new Date();
  if (preset === "semaine") {
    const start = new Date(d);
    start.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); // lundi prochain
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return [isoDay(start), isoDay(end)];
  }
  const start = new Date(d.getFullYear(), d.getMonth() + 1, 1); // mois prochain
  const end = new Date(d.getFullYear(), d.getMonth() + 2, 0);
  return [isoDay(start), isoDay(end)];
}

export function GenerateDialog({ onClose, onDone }: { onClose: () => void; onDone: (firstDay: string) => void }) {
  const qc = useQueryClient();
  const templates = useQuery({ queryKey: ["templates"], queryFn: () => api<Template[]>("planning/templates") });
  const [preset, setPreset] = useState<Preset>("semaine");
  const [[debut, fin], setRange] = useState(range("semaine"));
  const [selected, setSelected] = useState<string[] | null>(null);
  const [preview, setPreview] = useState<GenerateResult | null>(null);
  const [err, setErr] = useState("");

  const ids = selected ?? templates.data?.map((t) => t.id) ?? [];
  const body = { templateIds: ids, dateDebut: debut, dateFin: fin };

  const previewM = useMutation({
    mutationFn: () => post<GenerateResult>("planning/generate", body),
    onSuccess: setPreview,
    onError: (e) => setErr((e as Error).message),
  });
  const confirmM = useMutation({
    mutationFn: () => post<GenerateResult>("planning/generate", { ...body, confirm: true }),
    onSuccess: (r) => {
      setPreview(r);
      qc.invalidateQueries({ queryKey: ["planning"] });
    },
    onError: (e) => setErr((e as Error).message),
  });

  const reset = () => {
    setPreview(null);
    setErr("");
  };

  if (preview?.confirme)
    return (
      <Modal title="Planning généré" onClose={onClose}>
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <CheckCircle2 className="h-10 w-10 text-green-600" />
          <p className="text-lg font-semibold">{preview.crees} départ{(preview.crees ?? 0) > 1 ? "s" : ""} créé{(preview.crees ?? 0) > 1 ? "s" : ""}</p>
          <p className="text-sm text-neutral-500">Il reste à affecter un véhicule et un chauffeur à chaque départ.</p>
          <button className="btn-primary mt-2" onClick={() => onDone(debut)}>Voir le calendrier</button>
        </div>
      </Modal>
    );

  return (
    <Modal title="Générer le planning prévisionnel" onClose={onClose}>
      <div className="space-y-5">
        <fieldset>
          <legend className="label">Période</legend>
          <div className="mb-3 flex gap-2">
            {(
              [
                ["semaine", "Semaine prochaine"],
                ["mois", "Mois prochain"],
                ["perso", "Personnalisée"],
              ] as const
            ).map(([p, l]) => (
              <button
                key={p}
                type="button"
                className={preset === p ? "btn-primary px-3 py-1.5" : "btn-ghost px-3 py-1.5"}
                onClick={() => {
                  setPreset(p);
                  if (p !== "perso") setRange(range(p));
                  reset();
                }}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="debut">Date début</label>
              <input id="debut" type="date" className="input" value={debut} onChange={(e) => { setPreset("perso"); setRange([e.target.value, fin]); reset(); }} />
            </div>
            <div>
              <label className="label" htmlFor="fin">Date fin</label>
              <input id="fin" type="date" className="input" value={fin} min={debut} onChange={(e) => { setPreset("perso"); setRange([debut, e.target.value]); reset(); }} />
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">Modèles à utiliser</legend>
          {templates.data?.length === 0 && <p className="text-sm text-neutral-500">Aucun modèle d'itinéraire : créez-en un d'abord.</p>}
          <div className="space-y-1.5">
            {templates.data?.map((t) => (
              <label key={t.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand"
                  checked={ids.includes(t.id)}
                  onChange={(e) => {
                    setSelected(e.target.checked ? [...ids, t.id] : ids.filter((x) => x !== t.id));
                    reset();
                  }}
                />
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: t.ligne.color ?? "#999" }} aria-hidden />
                {ligneLabel(t.ligne)}
                <span className="text-neutral-400">· {t.quotaSemaine}/j semaine, {t.quotaWeekend}/j week-end</span>
              </label>
            ))}
          </div>
        </fieldset>

        {preview && (
          <div className="rounded-xl bg-neutral-50 p-4 text-sm">
            <p className="font-semibold">
              Aperçu : {preview.aCreer} départ{preview.aCreer > 1 ? "s" : ""} à créer sur {preview.periode.jours} jour{preview.periode.jours > 1 ? "s" : ""}
            </p>
            {preview.dejaPlanifies > 0 && <p className="mt-1 text-amber-700">{preview.dejaPlanifies} départ(s) existent déjà et seront ignorés (pas de doublon).</p>}
            <ul className="mt-2 space-y-0.5 text-neutral-600">
              {preview.parTemplate.map((p) => (
                <li key={p.templateId}>
                  {p.ligne} : <strong>{p.aCreer}</strong>
                  {p.dejaPlanifies ? ` (+${p.dejaPlanifies} déjà planifiés)` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Annuler</button>
          {!preview ? (
            <button className="btn-primary" disabled={!ids.length || previewM.isPending} onClick={() => { setErr(""); previewM.mutate(); }}>
              <Wand2 className="h-4 w-4" /> Calculer l'aperçu
            </button>
          ) : (
            <button className="btn-primary" disabled={preview.aCreer === 0 || confirmM.isPending} onClick={() => confirmM.mutate()}>
              Créer {preview.aCreer} départ{preview.aCreer > 1 ? "s" : ""}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
