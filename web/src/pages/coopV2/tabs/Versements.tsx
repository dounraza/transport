import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Star, Trash2 } from "lucide-react";
import { api, del, post, put } from "../../../api";
import { Badge, Modal, QueryState } from "../../../components/ui";
import { Section } from "../../vehiculesV2/tabs/shared";
import { useCoopEditable } from "../CoopV2Page";
import { BENEF_LABEL, FREQ_LABEL, JOURS_SEMAINE, MODE_LABEL, type Repartition as Rep, type Versement } from "../types";
import { type CanalSimu, type CommissionConsolidee } from "../../organisations/types";

const ar = (n: number) => `${n.toLocaleString("fr-FR")} Ar`;
const BENEF: Record<Rep["versements"][number]["beneficiaire"], string> = { PLATEFORME: "Plateforme (commissions système)", COOPERATIVE: "Coopérative", CHAUFFEUR: "Chauffeur", PROPRIETAIRE: "Propriétaire" };

export function OngletVersements({ qs, coopId }: { qs: string; coopId: string }) {
  const canEdit = useCoopEditable();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["coop-v2", "versements", coopId], queryFn: () => api<Versement[]>(`coop-v2/versements${qs}`) });
  const [editing, setEditing] = useState<Versement | "new" | null>(null);
  const remove = useMutation({ mutationFn: (id: string) => del(`coop-v2/versements/${id}${qs}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["coop-v2", "versements"] }) });
  const conso = useQuery({ queryKey: ["coop-v2", "consolidees", coopId], queryFn: () => api<CommissionConsolidee[]>(`coop-v2/commissions/consolidees${qs}`) });
  const [prix, setPrix] = useState(45000);
  const [nb, setNb] = useState(15);
  const [canal, setCanal] = useState<CanalSimu>("GARE");
  const [vehiculeId, setVehiculeId] = useState("");
  const vehs = useQuery({ queryKey: ["vehicules", "simu", coopId, 1, 100], queryFn: () => api<{ items: { id: string; numero: string }[] }>(`vehicules?page=1&pageSize=100${qs ? `&${qs.slice(1)}` : ""}`) });

  const rythme = (v: Versement) =>
    v.frequence === "HEBDOMADAIRE" ? `Chaque ${JOURS_SEMAINE[v.jour ?? 0] ?? "?"}` : v.frequence === "MENSUEL" ? `Le ${v.jour} du mois` : FREQ_LABEL[v.frequence];

  return (
    <Section title="Modèles de versement" actions={canEdit && <button className="btn-primary" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> Nouveau modèle</button>}>
      <p className="mb-3 text-sm text-neutral-500">Comment et quand la recette d'un départ est reversée à chaque acteur : commissions système prélevées à la source, commissions coopérative (retenues ou réglées ensuite), part du chauffeur et propriétaire.</p>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm">
        <span className="font-semibold">Simulation d'un départ :</span>
        <label className="flex items-center gap-1">billet <input type="number" min={0} step={500} className="input w-28 py-1" value={prix} onChange={(e) => setPrix(Number(e.target.value))} aria-label="Prix du billet" /> Ar</label>
        <label className="flex items-center gap-1">× <input type="number" min={1} max={100} className="input w-20 py-1" value={nb} onChange={(e) => setNb(Math.max(1, Number(e.target.value)))} aria-label="Nombre de personnes" /> personnes</label>
        <select className="input w-auto py-1" aria-label="Canal de vente" value={canal} onChange={(e) => setCanal(e.target.value as CanalSimu)}><option value="GARE">vendu en gare</option><option value="EN_LIGNE">vendu en ligne</option><option value="RESEAU_CPP">réservé par le réseau CPP</option></select>
        <select className="input w-auto max-w-full py-1" aria-label="Véhicule" value={vehiculeId} onChange={(e) => setVehiculeId(e.target.value)}><option value="">véhicule : versements par la coopérative</option>{vehs.data?.items.map((v) => <option key={v.id} value={v.id}>{v.numero}</option>)}</select>
        <span className="text-neutral-500">recette : <strong className="text-neutral-800">{ar(prix * nb)}</strong></span>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun modèle de versement.">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {q.data?.map((v) => (
            <article key={v.id} className={`rounded-xl p-4 ring-1 ${v.parDefaut ? "bg-brand-soft/40 ring-brand/30" : "ring-neutral-200"} ${v.actif ? "" : "opacity-60"}`}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand">{BENEF_LABEL[v.beneficiaire]}</p>
                  <h3 className="font-semibold">{v.nom}</h3>
                </div>
                {v.parDefaut && <Badge className="bg-brand text-white ring-brand"><Star className="mr-1 h-3 w-3" /> Par défaut</Badge>}
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div><dt className="text-neutral-500">Mode</dt><dd className="font-medium">{MODE_LABEL[v.mode]}{v.operateur ? ` · ${v.operateur}` : ""}</dd></div>
                <div><dt className="text-neutral-500">Rythme</dt><dd className="font-medium">{rythme(v)}</dd></div>
                <div><dt className="text-neutral-500">Délai</dt><dd className="font-medium">{v.delaiJours ? `${v.delaiJours} j` : "Immédiat"}</dd></div>
                <div><dt className="text-neutral-500">Minimum</dt><dd className="font-medium">{v.minimum ? `${v.minimum.toLocaleString("fr-FR")} Ar` : "—"}</dd></div>
              </dl>
              {v.commentaire && <p className="mt-2 text-xs text-neutral-500">{v.commentaire}</p>}
              <Repartition v={v} qs={qs} prix={prix} nb={nb} canal={canal} vehiculeId={vehiculeId} />
              {canEdit && (
                <div className="mt-3 flex justify-end gap-2">
                  <button className="text-neutral-400 hover:text-brand" aria-label={`Supprimer ${v.nom}`} onClick={() => window.confirm(`Supprimer « ${v.nom} » ?`) && remove.mutate(v.id)}><Trash2 className="h-4 w-4" /></button>
                  <button className="text-sm font-semibold text-brand hover:underline" onClick={() => setEditing(v)}>Modifier</button>
                </div>
              )}
            </article>
          ))}
        </div>
      </QueryState>
      {editing && <VersementForm v={editing === "new" ? null : editing} qs={qs} list={conso.data ?? []} onClose={() => setEditing(null)} />}
    </Section>
  );
}

/** Répartition d'un départ par acteur (calculée par le serveur selon le modèle). */
function Repartition({ v, qs, prix, nb, canal, vehiculeId }: { v: Versement; qs: string; prix: number; nb: number; canal: CanalSimu; vehiculeId: string }) {
  const r = useQuery({
    queryKey: ["coop-v2", "repartition", v.id, prix, nb, canal, vehiculeId],
    queryFn: () => post<Rep>(`coop-v2/versements/${v.id}/repartition${qs}`, { prix, nbPersonnes: nb, canal, vehiculeId: vehiculeId || null }),
  });
  const d = r.data;
  return (
    <div className="mt-3 rounded-lg bg-white/70 p-2 text-xs ring-1 ring-neutral-200">
      <QueryState isLoading={r.isLoading} error={r.error} onRetry={() => r.refetch()}>
        {d && (
          <>
            <p className="mb-1 font-semibold text-neutral-700">Gains par acteur</p>
            <ul className="space-y-0.5">
              <li className="flex justify-between"><span>Commissions système</span><span>{ar(d.systeme.total)}</span></li>
              {d.systeme.lignes.map((l) => <li key={l.cle} className="flex justify-between pl-3 text-neutral-500"><span className="truncate">{l.libelle}</span><span>{ar(l.montant)}</span></li>)}
              <li className="flex justify-between"><span>Coopérative</span><span>{ar(d.gains.cooperative)}{d.cooperative.aRegler ? ` (dont ${ar(d.cooperative.aRegler)} réglés après)` : ""}</span></li>
              <li className="flex justify-between"><span>Chauffeur</span><span>{ar(d.gains.chauffeur)}</span></li>
              <li className="flex justify-between font-semibold"><span>Propriétaire</span><span>{ar(d.gains.proprietaire)}</span></li>
            </ul>
            <p className="mb-1 mt-2 border-t border-neutral-200 pt-1 font-semibold text-neutral-700">Versements (par {d.payeur})</p>
            <ul className="space-y-1">
              {d.versements.map((x) => (
                <li key={x.beneficiaire}>
                  <p className="flex justify-between"><span>{BENEF[x.beneficiaire]}</span><strong>{ar(x.montant)}</strong></p>
                  <p className="text-[11px] text-neutral-500">{x.detail}</p>
                </li>
              ))}
            </ul>
            {d.alerte && <p className="mt-1 text-brand">{d.alerte}</p>}
          </>
        )}
      </QueryState>
    </div>
  );
}

function VersementForm({ v, qs, list, onClose }: { v: Versement | null; qs: string; list: CommissionConsolidee[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    nom: v?.nom ?? "",
    beneficiaire: v?.beneficiaire ?? "PROPRIETAIRE",
    mode: v?.mode ?? "MOBILE_MONEY",
    operateur: v?.operateur ?? "",
    frequence: v?.frequence ?? "HEBDOMADAIRE",
    jour: v?.jour?.toString() ?? "1",
    delaiJours: v?.delaiJours?.toString() ?? "0",
    minimum: v?.minimum?.toString() ?? "",
    commentaire: v?.commentaire ?? "",
    parDefaut: v?.parDefaut ?? false,
    actif: v?.actif ?? true,
    deductions: v?.deductions ?? list.map((c) => c.cle),
    partChauffeurMode: v?.partChauffeurMode ?? "POURCENTAGE",
    partChauffeurValeur: String(v?.partChauffeurValeur ?? 0),
    versementChauffeurActif: v?.versementChauffeurActif ?? false,
    versementProprietaireActif: v?.versementProprietaireActif ?? false,
  });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, operateur: f.operateur || null, jour: f.jour ? Number(f.jour) : null, delaiJours: Number(f.delaiJours || 0), minimum: f.minimum ? Number(f.minimum) : null, commentaire: f.commentaire || null, partChauffeurValeur: Number(f.partChauffeurValeur || 0) };
      return v ? put(`coop-v2/versements/${v.id}${qs}`, body) : post(`coop-v2/versements${qs}`, body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["coop-v2", "versements"] });
      onClose();
    },
    onError: (e) => setErr((e as Error).message),
  });
  const sel = <K extends "beneficiaire" | "mode" | "frequence">(k: K, label: string, opts: Record<string, string>) => (
    <div><label className="label" htmlFor={`v-${k}`}>{label}</label><select id={`v-${k}`} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>{Object.entries(opts).map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></div>
  );
  return (
    <Modal title={v ? `Modifier « ${v.nom} »` : "Nouveau modèle de versement"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div><label className="label" htmlFor="v-nom">Nom</label><input id="v-nom" className="input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} required /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          {sel("beneficiaire", "Bénéficiaire", BENEF_LABEL)}
          {sel("mode", "Mode de paiement", MODE_LABEL)}
          {f.mode !== "ESPECES" && (
            <div className="sm:col-span-2">
              <label className="label" htmlFor="v-op">{f.mode === "MOBILE_MONEY" ? "Opérateur" : "Banque"}</label>
              {f.mode === "MOBILE_MONEY" ? (
                <select id="v-op" className="input" value={f.operateur} onChange={(e) => setF({ ...f, operateur: e.target.value })}>
                  <option value="">—</option>
                  {["MVola", "Orange Money", "Airtel Money"].map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : (
                <input id="v-op" className="input" value={f.operateur} onChange={(e) => setF({ ...f, operateur: e.target.value })} placeholder="Ex. BNI Madagascar" />
              )}
            </div>
          )}
          {sel("frequence", "Fréquence", FREQ_LABEL)}
          {f.frequence === "HEBDOMADAIRE" && (
            <div><label className="label" htmlFor="v-j">Jour</label><select id="v-j" className="input" value={f.jour} onChange={(e) => setF({ ...f, jour: e.target.value })}>{JOURS_SEMAINE.slice(1).map((j, i) => <option key={j} value={i + 1}>{j}</option>)}</select></div>
          )}
          {f.frequence === "MENSUEL" && <div><label className="label" htmlFor="v-jm">Jour du mois</label><input id="v-jm" type="number" min={1} max={31} className="input" value={f.jour} onChange={(e) => setF({ ...f, jour: e.target.value })} /></div>}
          <div><label className="label" htmlFor="v-d">Délai (jours)</label><input id="v-d" type="number" min={0} className="input" value={f.delaiJours} onChange={(e) => setF({ ...f, delaiJours: e.target.value })} /></div>
          <div><label className="label" htmlFor="v-m">Montant minimum (Ar)</label><input id="v-m" type="number" min={0} className="input" value={f.minimum} onChange={(e) => setF({ ...f, minimum: e.target.value })} /></div>
        </div>
        <fieldset className="space-y-2 rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Acteurs du versement</legend>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>Part du chauffeur</span>
            <input type="number" min={0} step={f.partChauffeurMode === "POURCENTAGE" ? 0.5 : 500} className="input w-24 py-1" aria-label="Part du chauffeur" value={f.partChauffeurValeur} onChange={(e) => setF({ ...f, partChauffeurValeur: e.target.value })} />
            <select className="input w-auto py-1" aria-label="Mode de la part du chauffeur" value={f.partChauffeurMode} onChange={(e) => setF({ ...f, partChauffeurMode: e.target.value as Versement["partChauffeurMode"] })}><option value="POURCENTAGE">% de la recette</option><option value="MONTANT_FIXE">Ar par départ</option></select>
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={f.versementChauffeurActif} onChange={(e) => setF({ ...f, versementChauffeurActif: e.target.checked })} /> <span><strong>Versement chauffeur actif</strong> — sa part est déduite et versée directement par le système. Sinon elle reste dans le versement par défaut (la coopérative paie le chauffeur par ses moyens).</span></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={f.versementProprietaireActif} onChange={(e) => setF({ ...f, versementProprietaireActif: e.target.checked })} /> <span><strong>Versement propriétaire actif</strong> — le net est versé directement au propriétaire selon ce modèle, la coopérative ne reçoit que ses commissions. Sinon tout le net est versé à la coopérative, qui reverse au propriétaire.</span></label>
          <p className="text-xs text-neutral-500">Les commissions système sont toujours prélevées à la source ; les commissions coopérative suivent leur réglage « déduite de la recette » (onglet Commissions). Le véhicule choisit qui effectue ses versements : la coopérative ou sa gare (fiche du véhicule).</p>
        </fieldset>
        <textarea className="input" rows={2} placeholder="Commentaire" value={f.commentaire} onChange={(e) => setF({ ...f, commentaire: e.target.value })} />
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.parDefaut} onChange={(e) => setF({ ...f, parDefaut: e.target.checked })} /> Modèle par défaut pour ce bénéficiaire</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Actif</label>
        </div>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}
