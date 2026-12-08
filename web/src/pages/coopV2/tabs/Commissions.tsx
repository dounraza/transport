import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Network, ShieldCheck } from "lucide-react";
import { api, post, put } from "../../../api";
import { useAuth } from "../../../auth";
import { Badge, Modal, QueryState } from "../../../components/ui";
import { Section } from "../../vehiculesV2/tabs/shared";
import { CANAL_DEFAUT, CANAL_LABEL, COMMISSION_LABEL, TYPES_COOP, TYPES_SYSTEME, type Commission, type CommissionType, type Conditions, type ProfilV2 } from "../types";
import { CANAL_TXT, fmtCommission, montant, ORG_COLOR, ORG_TYPE, type CanalSimu, type CommissionConsolidee } from "../../organisations/types";

type Row = Commission & { present: boolean };
const CANAUX: [CanalSimu, string][] = [["GARE", "Vente en gare"], ["EN_LIGNE", "Vente en ligne"], ["RESEAU_CPP", "Réservation réseau CPP"]];

export function OngletCommissions({ qs, coopId, p }: { qs: string; coopId: string; p: ProfilV2 }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const isCoop = user?.role === "COOPERATIVE";
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["coop-v2", "commissions", coopId], queryFn: () => api<Commission[]>(`coop-v2/commissions${qs}`) });
  const conso = useQuery({ queryKey: ["coop-v2", "consolidees", coopId], queryFn: () => api<CommissionConsolidee[]>(`coop-v2/commissions/consolidees${qs}`) });
  const orgs = (conso.data ?? []).filter((c) => c.source === "ORGANISATION");
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [prix, setPrix] = useState(45000);
  const [reseau, setReseau] = useState(false);

  useEffect(() => {
    if (!q.data) return;
    setRows((Object.keys(COMMISSION_LABEL) as CommissionType[]).map((type) => {
      const c = q.data.find((x) => x.type === type);
      return c ? { ...c, present: true } : { type, mode: "POURCENTAGE", valeur: 0, canal: CANAL_DEFAUT[type], actif: true, obligatoire: true, deduiteRecette: true, present: false };
    }));
  }, [q.data]);

  const done = (text: string) => {
    qc.invalidateQueries({ queryKey: ["coop-v2"] });
    setMsg({ ok: true, text });
  };
  const save = useMutation({
    mutationFn: () => put(`coop-v2/commissions${qs}`, { commissions: rows.filter((r) => r.present).map(({ type, mode, valeur, canal, actif, obligatoire, deduiteRecette }) => ({ type, mode, valeur: Number(valeur), canal, actif, obligatoire, deduiteRecette })) }),
    onSuccess: () => done("Commissions enregistrées."),
    onError: (e) => setMsg({ ok: false, text: (e as Error).message }),
  });
  const deduction = useMutation({
    mutationFn: ({ type, v }: { type: CommissionType; v: boolean }) => put(`coop-v2/commissions/${type}/deduction${qs}`, { deduiteRecette: v }),
    onSuccess: () => done("Mode de règlement de la commission mis à jour."),
    onError: (e) => setMsg({ ok: false, text: (e as Error).message }),
  });
  const set = (type: CommissionType, patch: Partial<Row>) => setRows(rows.map((r) => (r.type === type ? { ...r, ...patch } : r)));
  const conso2 = conso.data ?? [];
  // simulation : le réseau CPP facultatif est montré comme s'il était activé
  const sim = (canal: CanalSimu, cat: "SYSTEME" | "COOPERATIVE") => conso2.filter((c) => c.categorie === cat).map((c) => ({ c, m: montant(c.enAttenteActivation ? { ...c, actif: true } : c, prix, canal) })).filter((x) => x.m > 0);

  const ligne = (r: Row, systeme: boolean) => (
    <tr key={r.type} className={r.present ? "" : "text-neutral-400"}>
      {isAdmin && <td><input type="checkbox" aria-label={`Appliquer ${COMMISSION_LABEL[r.type]}`} className="h-4 w-4 accent-brand" checked={r.present} onChange={(e) => set(r.type, { present: e.target.checked })} /></td>}
      <td className="font-semibold">{COMMISSION_LABEL[r.type]}</td>
      <td>
        {isAdmin ? (
          <div className="flex gap-1">
            <input type="number" min={0} step={r.mode === "POURCENTAGE" ? 0.1 : 100} aria-label="Valeur" className="input w-24 py-1" disabled={!r.present} value={r.valeur} onChange={(e) => set(r.type, { valeur: Number(e.target.value) })} />
            <select className="input w-20 py-1" aria-label="Mode" disabled={!r.present} value={r.mode} onChange={(e) => set(r.type, { mode: e.target.value as Commission["mode"] })}><option value="POURCENTAGE">%</option><option value="MONTANT_FIXE">Ar</option></select>
          </div>
        ) : <strong>{fmtCommission(r)}</strong>}
      </td>
      <td>
        {isAdmin && r.type !== "RESEAU_CPP" ? (
          <select className="input w-auto py-1" aria-label="Canal" disabled={!r.present} value={r.canal} onChange={(e) => set(r.type, { canal: e.target.value as Commission["canal"] })}>{Object.entries(CANAL_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        ) : r.type === "RESEAU_CPP" ? "Réservations du réseau CPP" : CANAL_LABEL[r.canal]}
      </td>
      {systeme ? (
        <td>{isAdmin ? <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" disabled={!r.present} checked={r.obligatoire} onChange={(e) => set(r.type, { obligatoire: e.target.checked })} /> Obligatoire</label> : r.obligatoire ? <Badge className="bg-neutral-100 text-neutral-700 ring-neutral-300">Obligatoire</Badge> : <Badge className="bg-blue-50 text-blue-700 ring-blue-600/20">Facultative</Badge>}</td>
      ) : (
        <td>
          {(isAdmin || isCoop) && r.present ? (
            <label className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand"
                checked={r.deduiteRecette}
                onChange={(e) => (isAdmin ? set(r.type, { deduiteRecette: e.target.checked }) : deduction.mutate({ type: r.type, v: e.target.checked }))}
              />
              {r.deduiteRecette ? "Oui" : "Non"}
            </label>
          ) : r.deduiteRecette ? "Oui" : "Non"}
        </td>
      )}
      <td>{isAdmin ? <input type="checkbox" aria-label="Active" className="h-4 w-4 accent-brand" disabled={!r.present} checked={r.actif} onChange={(e) => set(r.type, { actif: e.target.checked })} /> : r.actif ? "Oui" : "Non"}</td>
    </tr>
  );

  const reseauRow = rows.find((r) => r.type === "RESEAU_CPP" && r.present);
  const enLigne = rows.find((r) => r.type === "EN_LIGNE" && r.present);

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <Section title="Commissions système" actions={<span className="flex items-center gap-1 text-xs text-neutral-500"><Lock className="h-3.5 w-3.5" /> Définies par le super admin CPP</span>}>
          <p className="mb-3 text-sm text-neutral-500">Prélevées à la source par la plateforme : organisations de rattachement (gare, collectif, régulateur), vente en ligne et réseau CPP.</p>
          <QueryState isLoading={q.isLoading || conso.isLoading} error={q.error ?? conso.error} onRetry={() => { q.refetch(); conso.refetch(); }}>
            {orgs.length > 0 && (
              <ul className="mb-3 divide-y divide-neutral-100 rounded-xl ring-1 ring-neutral-100">
                {orgs.map((c) => (
                  <li key={c.cle} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                    <Badge className={ORG_COLOR[c.organisation!.type]}>{ORG_TYPE[c.organisation!.type]}</Badge>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{c.organisation!.nom}{c.organisation!.sigle && <span className="ml-1 font-mono text-xs text-neutral-500">{c.organisation!.sigle}</span>}</p>
                      <p className="text-xs text-neutral-500">{c.libelle} · {CANAL_TXT[c.canal]}{c.specifique ? " · taux spécifique" : ""}{c.obligatoire ? " · obligatoire" : " · facultative"}{c.actif ? "" : " · inactive"}</p>
                    </div>
                    <strong>{fmtCommission(c)}</strong>
                  </li>
                ))}
              </ul>
            )}
            <div className="-mx-5 overflow-x-auto">
              <table className="table-base">
                <thead><tr>{isAdmin && <th>Appliquée</th>}<th>Commission</th><th>Valeur</th><th>S'applique à</th><th>Caractère</th><th>Active</th></tr></thead>
                <tbody>{rows.filter((r) => TYPES_SYSTEME.includes(r.type) && (isAdmin || r.present)).map((r) => ligne(r, true))}</tbody>
              </table>
            </div>
            {reseauRow && !reseauRow.obligatoire && (
              <div className={`mt-3 flex flex-wrap items-center gap-3 rounded-xl p-3 ${p.reseauCpp.active ? "bg-green-50" : "bg-blue-50"}`}>
                <Network className={`h-5 w-5 ${p.reseauCpp.active ? "text-green-700" : "text-blue-700"}`} aria-hidden />
                <p className="min-w-0 flex-1 text-sm">
                  {p.reseauCpp.active
                    ? <>Réseau CPP connecté <strong>activé</strong>{p.reseauCpp.activeLe ? ` le ${new Date(p.reseauCpp.activeLe).toLocaleDateString("fr-FR")}` : ""}{p.reseauCpp.activePar ? ` par ${p.reseauCpp.activePar}` : ""}.</>
                    : <>Le réseau CPP est <strong>facultatif</strong> pour votre coopérative : activez-le pour recevoir les réservations des autres interfaces CPP.</>}
                </p>
                {isCoop && <button className={p.reseauCpp.active ? "btn-ghost" : "btn-primary"} onClick={() => setReseau(true)}>{p.reseauCpp.active ? "Gérer" : "Activer le réseau CPP"}</button>}
              </div>
            )}
          </QueryState>
        </Section>

        <Section
          title="Commissions coopérative"
          actions={isAdmin ? <button className="btn-primary" disabled={save.isPending} onClick={() => { setMsg(null); save.mutate(); }}>Enregistrer</button> : <span className="flex items-center gap-1 text-xs text-neutral-500"><Lock className="h-3.5 w-3.5" /> Taux définis par le super admin CPP</span>}
        >
          {!isAdmin && rows.filter((r) => r.present).length === 0 && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">CPP n'a pas encore défini vos commissions : la vente en ligne ne peut pas être activée.</p>}
          <div className="-mx-5 overflow-x-auto">
            <table className="table-base">
              <thead><tr>{isAdmin && <th>Appliquée</th>}<th>Commission</th><th>Valeur</th><th>S'applique à</th><th title="Retenue sur la recette avant versement">Déduite de la recette</th><th>Active</th></tr></thead>
              <tbody>{rows.filter((r) => TYPES_COOP.includes(r.type) && (isAdmin || r.present)).map((r) => ligne(r, false))}</tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-neutral-500">
            <strong>Déduite de la recette : oui</strong> — la commission est retenue à la source et un versement est planifié côté coopérative. <strong>Non</strong> — la recette est versée au chauffeur ou au propriétaire, qui règle ensuite la coopérative.
          </p>
          {msg && <p role="alert" className={`mt-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-brand-soft text-brand-dark"}`}>{msg.text}</p>}
        </Section>
      </div>

      <Section title="Simulation d'un billet">
        <label className="label" htmlFor="simu">Prix du billet (Ar)</label>
        <input id="simu" type="number" min={0} step={500} className="input mb-4" value={prix} onChange={(e) => setPrix(Number(e.target.value))} />
        {CANAUX.map(([canal, label]) => {
          const s = sim(canal, "SYSTEME");
          const c = sim(canal, "COOPERATIVE");
          const ts = s.reduce((t, x) => t + x.m, 0);
          const tc = c.filter((x) => x.c.deduiteRecette).reduce((t, x) => t + x.m, 0);
          return (
            <div key={canal} className="mb-3 rounded-xl bg-neutral-50 p-3 text-sm">
              <p className="mb-1 font-semibold">{label}{canal === "RESEAU_CPP" && !p.reseauCpp.active ? <span className="ml-1 text-xs font-normal text-neutral-500">(réseau non activé : simulation)</span> : null}</p>
              <ul className="space-y-0.5">
                {s.map((x) => <li key={x.c.cle} className="flex justify-between text-neutral-600"><span>Système · {x.c.organisation ? x.c.organisation.sigle ?? x.c.organisation.nom : x.c.libelle.replace("Commission ", "")}</span><span>− {x.m.toLocaleString("fr-FR")}</span></li>)}
                {c.map((x) => <li key={x.c.cle} className={`flex justify-between ${x.c.deduiteRecette ? "text-neutral-600" : "text-neutral-400"}`}><span>Coop. · {x.c.libelle.replace("Commission ", "")}</span><span>{x.c.deduiteRecette ? `− ${x.m.toLocaleString("fr-FR")}` : `${x.m.toLocaleString("fr-FR")} réglée après`}</span></li>)}
              </ul>
              <p className="mt-1 flex justify-between border-t border-neutral-200 pt-1"><span>Total système</span><span>{ts.toLocaleString("fr-FR")} Ar</span></p>
              <p className="flex justify-between font-semibold"><span>Net versé</span><span>{(prix - ts - tc).toLocaleString("fr-FR")} Ar</span></p>
            </div>
          );
        })}
      </Section>
      {reseau && reseauRow && <ActivationReseau p={p} reseau={reseauRow} enLigne={enLigne} onClose={() => setReseau(false)} />}
    </div>
  );
}

/** Activation du réseau CPP connecté : passe par les conditions de vente en ligne. */
function ActivationReseau({ p, reseau, enLigne, onClose }: { p: ProfilV2; reseau: Commission; enLigne?: Commission; onClose: () => void }) {
  const qc = useQueryClient();
  const cond = useQuery({ queryKey: ["coop-v2", "conditions"], queryFn: () => api<Conditions | null>("coop-v2/conditions") });
  const [accepte, setAccepte] = useState(false);
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: (activer: boolean) => post("coop-v2/reseau-cpp", { activer, accepte, version: cond.data?.version }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["coop-v2"] });
      onClose();
    },
    onError: (e) => setErr((e as Error).message),
  });
  return (
    <Modal title="Réseau CPP connecté" onClose={onClose}>
      <div className="space-y-3 text-sm">
        <div className="rounded-xl bg-blue-50 p-3 text-blue-900">
          <p className="mb-1 flex items-center gap-1.5 font-semibold"><ShieldCheck className="h-4 w-4" /> Ce que vous gagnez</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Vos départs deviennent réservables depuis toutes les interfaces connectées au réseau CPP (sites et applications partenaires).</li>
            <li>Commission réseau CPP de <strong>{fmtCommission(reseau)}</strong>{enLigne ? <>, moins chère que la vente en ligne seule ({fmtCommission(enLigne)})</> : null}.</li>
            <li><strong>Impact sur le versement :</strong> pour chaque réservation faite par le réseau CPP connecté, la commission réseau est prélevée à la source ; le montant versé au propriétaire ou à la coopérative en est diminué d'autant.</li>
          </ul>
        </div>
        {p.reseauCpp.active ? (
          <button className="btn-ghost w-full" disabled={m.isPending} onClick={() => m.mutate(false)}>Désactiver le réseau CPP</button>
        ) : (
          <QueryState isLoading={cond.isLoading} error={cond.error} onRetry={() => cond.refetch()} empty={!cond.data} emptyText="Les conditions de vente en ligne ne sont pas publiées.">
            {cond.data && (
              <>
                <p className="font-semibold">{cond.data.titre} — version {cond.data.version}</p>
                <div className="max-h-48 overflow-y-auto whitespace-pre-line rounded-lg bg-neutral-50 p-3 text-xs leading-relaxed">{cond.data.contenu}</div>
                <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={accepte} onChange={(e) => setAccepte(e.target.checked)} /> J'accepte les conditions de vente en ligne (version {cond.data.version}) au nom de ma coopérative.</label>
                <button className="btn-primary w-full" disabled={!accepte || m.isPending} onClick={() => m.mutate(true)}>Activer le réseau CPP</button>
              </>
            )}
          </QueryState>
        )}
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-brand-dark">{err}</p>}
      </div>
    </Modal>
  );
}
