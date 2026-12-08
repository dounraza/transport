import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { put } from "../../api";
import { Modal } from "../../components/ui";
import type { CommissionOrg } from "./types";

/** Saisie de la commission d'une organisation (par défaut ou pour une coopérative). */
export function CommissionEditor({
  orgId,
  cooperativeId,
  titre,
  actuelle,
  defaut,
  onClose,
}: {
  orgId: string;
  cooperativeId: string | null;
  titre: string;
  actuelle: CommissionOrg | null;
  defaut?: CommissionOrg | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const base = actuelle ?? defaut;
  const [f, setF] = useState({
    libelle: base?.libelle ?? "Commission",
    mode: base?.mode ?? ("POURCENTAGE" as CommissionOrg["mode"]),
    valeur: String(base?.valeur ?? ""),
    canal: base?.canal ?? ("TOUS" as CommissionOrg["canal"]),
    actif: base?.actif ?? true,
    obligatoire: base?.obligatoire ?? true,
  });
  const [err, setErr] = useState("");
  const done = () => {
    qc.invalidateQueries({ queryKey: ["org"] });
    qc.invalidateQueries({ queryKey: ["coop-v2"] });
    onClose();
  };
  const save = useMutation({
    mutationFn: () => put(`organisations/${orgId}/commissions`, { cooperativeId, commission: { ...f, valeur: Number(f.valeur) } }),
    onSuccess: done,
    onError: (e) => setErr((e as Error).message),
  });
  const remove = useMutation({ mutationFn: () => put(`organisations/${orgId}/commissions`, { cooperativeId, commission: null }), onSuccess: done, onError: (e) => setErr((e as Error).message) });

  return (
    <Modal title={titre} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        {cooperativeId && defaut && !actuelle && <p className="rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-600">Cette coopérative applique la commission par défaut. Enregistrer crée une commission spécifique.</p>}
        <div><label className="label" htmlFor="co-l">Libellé</label><input id="co-l" className="input" value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} required /></div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="co-m">Mode</label>
            <select id="co-m" className="input" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as CommissionOrg["mode"] })}>
              <option value="POURCENTAGE">Pourcentage de la recette</option>
              <option value="MONTANT_FIXE">Montant fixe par billet</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="co-v">Valeur ({f.mode === "POURCENTAGE" ? "%" : "Ar"})</label>
            <input id="co-v" type="number" min={0} step={f.mode === "POURCENTAGE" ? 0.1 : 100} className="input" value={f.valeur} onChange={(e) => setF({ ...f, valeur: e.target.value })} required />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="co-c">S'applique aux</label>
          <select id="co-c" className="input" value={f.canal} onChange={(e) => setF({ ...f, canal: e.target.value as CommissionOrg["canal"] })}>
            <option value="TOUS">Toutes les ventes</option>
            <option value="GARE">Ventes en gare</option>
            <option value="EN_LIGNE">Ventes en ligne</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Commission active</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.obligatoire} onChange={(e) => setF({ ...f, obligatoire: e.target.checked })} /> Obligatoire</label>
        </div>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-between gap-2">
          {actuelle ? (
            <button type="button" className="btn-ghost text-brand" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {cooperativeId ? "Revenir à la valeur par défaut" : "Supprimer la commission"}
            </button>
          ) : <span />}
          <div className="flex gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
        </div>
      </form>
    </Modal>
  );
}
