import { Banknote, Landmark, Smartphone } from "lucide-react";

export type ModePaiement = "ESPECES" | "MOBILE_MONEY" | "VIREMENT";
export interface MoyenPaiement {
  paiementMode?: ModePaiement | null;
  paiementOperateur?: string | null;
  paiementNumero?: string | null;
  paiementTitulaire?: string | null;
}
export const MODE_PAIEMENT: Record<ModePaiement, string> = { ESPECES: "Espèces", MOBILE_MONEY: "Mobile Money", VIREMENT: "Virement bancaire" };
const OPERATEURS = ["MVola", "Orange Money", "Airtel Money"];

/** Saisie du moyen de paiement d'un acteur (versements). */
export function PaiementFields({ value, onChange }: { value: MoyenPaiement; onChange: (v: MoyenPaiement) => void }) {
  const set = (p: Partial<MoyenPaiement>) => onChange({ ...value, ...p });
  const mode = value.paiementMode ?? "";
  return (
    <fieldset className="rounded-xl bg-neutral-50 p-3">
      <legend className="px-1 text-sm font-semibold">Moyen de paiement (versements)</legend>
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Mode de paiement">
        {([["", "Non renseigné"], ["MOBILE_MONEY", "Mobile Money"], ["VIREMENT", "Banque"], ["ESPECES", "Espèces"]] as const).map(([k, l]) => (
          <button key={k} type="button" aria-pressed={mode === k} onClick={() => set({ paiementMode: (k || null) as ModePaiement | null })} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 ${mode === k ? "bg-ink text-white ring-ink" : "bg-white ring-neutral-200"}`}>
            {l}
          </button>
        ))}
      </div>
      {mode === "MOBILE_MONEY" && (
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="text-xs">Opérateur *<select className="input" value={value.paiementOperateur ?? ""} onChange={(e) => set({ paiementOperateur: e.target.value })} required><option value="">—</option>{OPERATEURS.map((o) => <option key={o}>{o}</option>)}</select></label>
          <label className="text-xs">Numéro *<input className="input" type="tel" value={value.paiementNumero ?? ""} onChange={(e) => set({ paiementNumero: e.target.value })} placeholder="+261 34 …" required /></label>
          <label className="text-xs">Titulaire<input className="input" value={value.paiementTitulaire ?? ""} onChange={(e) => set({ paiementTitulaire: e.target.value })} /></label>
        </div>
      )}
      {mode === "VIREMENT" && (
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="text-xs">Banque *<input className="input" value={value.paiementOperateur ?? ""} onChange={(e) => set({ paiementOperateur: e.target.value })} placeholder="BNI, BOA, BFV-SG…" required /></label>
          <label className="text-xs">RIB / n° de compte *<input className="input" value={value.paiementNumero ?? ""} onChange={(e) => set({ paiementNumero: e.target.value })} required /></label>
          <label className="text-xs">Titulaire du compte<input className="input" value={value.paiementTitulaire ?? ""} onChange={(e) => set({ paiementTitulaire: e.target.value })} /></label>
        </div>
      )}
      {mode === "ESPECES" && <p className="text-xs text-neutral-500">Versements remis en main propre au guichet de la coopérative ou de la gare.</p>}
    </fieldset>
  );
}

export function PaiementResume({ v }: { v: MoyenPaiement }) {
  if (!v.paiementMode) return <span className="text-neutral-400">Non renseigné</span>;
  const Icon = v.paiementMode === "MOBILE_MONEY" ? Smartphone : v.paiementMode === "VIREMENT" ? Landmark : Banknote;
  return (
    <span className="inline-flex items-start gap-1.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
      <span>
        {MODE_PAIEMENT[v.paiementMode]}
        {v.paiementOperateur ? ` · ${v.paiementOperateur}` : ""}
        {v.paiementNumero && <span className="block font-mono text-xs text-neutral-500">{v.paiementNumero}{v.paiementTitulaire ? ` — ${v.paiementTitulaire}` : ""}</span>}
      </span>
    </span>
  );
}

export const paiementPayload = (v: MoyenPaiement) => ({
  paiementMode: v.paiementMode || null,
  paiementOperateur: v.paiementMode && v.paiementMode !== "ESPECES" ? v.paiementOperateur || null : null,
  paiementNumero: v.paiementMode && v.paiementMode !== "ESPECES" ? v.paiementNumero || null : null,
  paiementTitulaire: v.paiementMode && v.paiementMode !== "ESPECES" ? v.paiementTitulaire || null : null,
});
