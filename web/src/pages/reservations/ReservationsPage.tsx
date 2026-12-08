import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Plus, Search } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, Pager, QueryState, useDebounced, TexteLong } from "../../components/ui";
import { NouvelleReservation } from "./NouvelleReservation";
import { ar, CANAL, ETAT, fmtJour, MODE, OPTION_TYPE, type Etat, type ModeReglement, type OptionVoyage, type Reservation } from "./types";

const ONGLETS = [
  ["liste", "Réservations"],
  ["relances", "Paiements et relances"],
  ["annulations", "Annulations"],
  ["stats", "Statistiques"],
  ["options", "Options voyage"],
  ["parametrage", "Paramétrage"],
] as const;
type Onglet = (typeof ONGLETS)[number][0];

interface Liste {
  page: number;
  pageSize: number;
  total: number;
  compteurs: Record<"EN_ATTENTE" | "EN_RETARD" | "PAYE" | "ANNULEE", number>;
  items: Reservation[];
}

export function ReservationsPage() {
  const [params, setParams] = useSearchParams();
  const onglet = (ONGLETS.find(([k]) => k === params.get("onglet"))?.[0] ?? "liste") as Onglet;
  const [nouvelle, setNouvelle] = useState(false);
  return (
    <>
      <PageHeader
        title="Réservations"
        subtitle="Réservations de toutes les interfaces (guichet, en ligne, réseau CPP, API partenaires) sur les départs planifiés"
        actions={<button className="btn-primary" onClick={() => setNouvelle(true)}><Plus className="h-4 w-4" /> Nouvelle réservation</button>}
      />
      <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
        <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
          {ONGLETS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setParams({ onglet: k }, { replace: true })} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>
          ))}
        </div>
      </nav>
      {onglet === "liste" && <ListeReservations />}
      {onglet === "relances" && <ListeReservations fixe="RELANCES" />}
      {onglet === "annulations" && <ListeReservations fixe="ANNULEE" />}
      {onglet === "stats" && <Statistiques />}
      {onglet === "options" && <OptionsVoyage />}
      {onglet === "parametrage" && <Parametrage />}
      {nouvelle && <NouvelleReservation onClose={() => setNouvelle(false)} />}
    </>
  );
}

function ListeReservations({ fixe }: { fixe?: "RELANCES" | "ANNULEE" }) {
  const [etat, setEtat] = useState<string>(fixe === "ANNULEE" ? "ANNULEE" : fixe === "RELANCES" ? "EN_RETARD" : "");
  const [canal, setCanal] = useState("");
  const [search, setSearch] = useState("");
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<string | null>(null);
  const q2 = useDebounced(search);
  useEffect(() => setPage(1), [etat, canal, q2, du, au]);
  const q = useQuery({
    queryKey: ["reservations", "liste", etat, canal, q2, du, au, page],
    queryFn: () => api<Liste>(`reservations?page=${page}&pageSize=20&etat=${etat}&canal=${canal}&search=${encodeURIComponent(q2)}&du=${du}&au=${au}`),
    placeholderData: keepPreviousData,
  });
  const c = q.data?.compteurs;
  const chips: [string, string, number | undefined][] = fixe === "ANNULEE"
    ? [["ANNULEE", "Toutes les annulations", c?.ANNULEE], ["A_REMBOURSER", "À rembourser", undefined]]
    : fixe === "RELANCES"
      ? [["EN_RETARD", "En retard — à relancer", c?.EN_RETARD], ["EN_ATTENTE", "En attente (dans le délai)", c?.EN_ATTENTE]]
      : [["", "Toutes", undefined], ["EN_ATTENTE", "En attente", c?.EN_ATTENTE], ["EN_RETARD", "En retard", c?.EN_RETARD], ["PAYE", "Payées", c?.PAYE], ["ANNULEE", "Annulées", c?.ANNULEE]];

  return (
    <>
      {fixe === "RELANCES" && <p className="mb-3 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">Une réservation non payée passe « en retard » quand le délai de paiement fixé dans le paramétrage est dépassé : relancez le client ou annulez pour libérer les places.</p>}
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="État">
          {chips.map(([k, l, n]) => (
            <button key={k || "tous"} aria-pressed={etat === k} onClick={() => setEtat(k)} className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${etat === k ? "bg-ink text-white ring-ink" : "bg-white text-neutral-600 ring-neutral-200"}`}>
              {l}{n != null ? ` (${n})` : ""}
            </button>
          ))}
        </div>
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="N°, client ou téléphone" aria-label="Rechercher" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto" aria-label="Canal" value={canal} onChange={(e) => setCanal(e.target.value)}><option value="">Tous les canaux</option>{Object.entries(CANAL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <label className="flex items-center gap-1 text-sm">Voyage du<input type="date" className="input w-auto py-1" value={du} onChange={(e) => setDu(e.target.value)} /></label>
        <label className="flex items-center gap-1 text-sm">au<input type="date" className="input w-auto py-1" value={au} onChange={(e) => setAu(e.target.value)} /></label>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.items.length === 0} emptyText="Aucune réservation.">
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>N°</th><th>Voyage</th><th>Client</th><th>Canal</th><th className="text-right">Pers.</th><th className="text-right">Montant</th><th>Paiement</th><th>État</th>{fixe === "RELANCES" && <th>Relances</th>}</tr></thead>
            <tbody>
              {q.data?.items.map((r) => (
                <tr key={r.id} tabIndex={0} onClick={() => setDetail(r.id)} onKeyDown={(e) => e.key === "Enter" && setDetail(r.id)} className="cursor-pointer hover:bg-brand-soft/40 focus:bg-brand-soft/40 focus:outline-none">
                  <td className="font-mono text-xs font-semibold">{r.numero}</td>
                  <td><p className="font-semibold">{r.villeDepart.name} → {r.villeArrivee.name}</p><p className="text-xs text-neutral-500">{fmtJour(r.date)} {r.heure ?? ""}{r.departure.vehicule ? ` · ${r.departure.vehicule.numero}` : ""}</p></td>
                  <td><p>{r.clientNom}</p><p className="text-xs text-neutral-500">{r.clientTelephone}</p></td>
                  <td className="text-sm">{CANAL[r.canal]}{r.canal === "API" && r.apiClient ? <span className="block text-xs text-neutral-500">{r.apiClient.nom}</span> : null}</td>
                  <td className="text-right">{r.nbPassagers}</td>
                  <td className="text-right font-semibold">{ar(r.montantTotal)}</td>
                  <td className="text-sm">{MODE[r.modeReglement]}{r.echeance && r.etat !== "PAYE" && r.statut === "CONFIRMEE" ? <span className={`block text-xs ${r.etat === "EN_RETARD" ? "text-red-700" : "text-neutral-500"}`}>échéance {new Date(r.echeance).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span> : null}</td>
                  <td><Badge className={ETAT[r.etat][1]}>{ETAT[r.etat][0]}</Badge></td>
                  {fixe === "RELANCES" && <td className="text-sm">{r.relances ? `${r.relances} · ${new Date(r.derniereRelance!).toLocaleDateString("fr-FR")}` : "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {q.data && <Pager page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
        </div>
      </QueryState>
      {detail && <Detail id={detail} onClose={() => setDetail(null)} />}
    </>
  );
}

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["reservations", "detail", id], queryFn: () => api<Reservation>(`reservations/${id}`) });
  const [ref, setRef] = useState("");
  const [motif, setMotif] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const done = (text: string) => { qc.invalidateQueries({ queryKey: ["reservations"] }); qc.invalidateQueries({ queryKey: ["planning-destinations"] }); setMsg({ ok: true, text }); };
  const err = (e: Error) => setMsg({ ok: false, text: e.message });
  const payer = useMutation({ mutationFn: () => put(`reservations/${id}/paiement`, { reference: ref }), onSuccess: () => done("Paiement enregistré."), onError: err });
  const relancer = useMutation({ mutationFn: () => post<{ sms: { destinataire: string; message: string; simule: boolean } }>(`reservations/${id}/relance`, {}), onSuccess: (r) => done(`Relance envoyée au ${r.sms.destinataire}${r.sms.simule ? " (SMS simulé)" : ""} : « ${r.sms.message} »`), onError: err });
  const annuler = useMutation({ mutationFn: () => post(`reservations/${id}/annuler`, { motif }), onSuccess: () => done("Réservation annulée : les places sont libérées."), onError: err });
  const r = q.data;
  return (
    <Modal title={r ? `Réservation ${r.numero}` : "Réservation"} onClose={onClose}>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {r && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2"><Badge className={ETAT[r.etat][1]}>{ETAT[r.etat][0]}</Badge><span className="text-neutral-500">{CANAL[r.canal]}{r.source ? ` · ${r.source}` : ""}</span></div>
            <dl className="grid grid-cols-2 gap-3">
              <div><dt className="text-xs text-neutral-500">Voyage</dt><dd className="font-semibold">{r.villeDepart.name} → {r.villeArrivee.name}</dd><dd className="text-xs">{fmtJour(r.date)} {r.heure ?? ""}{r.departure.vehicule ? ` · ${r.departure.vehicule.numero}` : ""}</dd></div>
              <div><dt className="text-xs text-neutral-500">Client</dt><dd className="font-semibold">{r.clientNom}</dd><dd className="text-xs">{r.clientTelephone}{r.clientEmail ? ` · ${r.clientEmail}` : ""}</dd></div>
              <div><dt className="text-xs text-neutral-500">Paiement</dt><dd>{MODE[r.modeReglement]}{r.reference ? ` · réf. ${r.reference}` : ""}</dd>{r.echeance && <dd className="text-xs">échéance {new Date(r.echeance).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</dd>}{r.payeLe && <dd className="text-xs">payé le {new Date(r.payeLe).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</dd>}</div>
              <div><dt className="text-xs text-neutral-500">Saisie</dt><dd>{new Date(r.createdAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</dd><dd className="text-xs">{r.creePar ?? ""}{r.relances ? ` · ${r.relances} relance(s)` : ""}</dd></div>
            </dl>
            <table className="w-full text-sm">
              <tbody>
                {r.passagers?.map((p) => <tr key={p.id} className="border-t border-neutral-100"><td className="py-1">Siège {p.siege}{p.premium ? " ★" : ""}</td><td>{p.nom}</td><td className="text-xs text-neutral-500">{p.tarif === "ENFANT" ? "Enfant" : p.tarif === "HAUTE_SAISON" ? "Haute saison" : "Adulte"}</td><td className="text-right">{ar(p.prix)}</td></tr>)}
                {r.options?.map((o) => <tr key={o.id} className="border-t border-neutral-100 text-neutral-600"><td className="py-1" colSpan={3}>{o.libelle} × {o.quantite}</td><td className="text-right">{ar(o.montant)}</td></tr>)}
                <tr className="border-t-2 border-neutral-200 font-bold"><td className="py-1" colSpan={3}>Total</td><td className="text-right">{ar(r.montantTotal)}</td></tr>
              </tbody>
            </table>
            {r.statut === "ANNULEE" && <p className="rounded-lg bg-neutral-50 px-3 py-2">Annulée le {new Date(r.annuleLe!).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}{r.annulePar ? ` par ${r.annulePar}` : ""} : {r.motifAnnulation}{r.reglementStatut === "REMBOURSE" ? " — paiement à rembourser au client." : ""}</p>}
            {r.statut === "CONFIRMEE" && (
              <div className="space-y-3 rounded-xl bg-neutral-50 p-3">
                {r.reglementStatut === "EN_ATTENTE" && (
                  <>
                    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); payer.mutate(); }}>
                      <input className="input flex-1" placeholder="Référence du paiement (reçu, MVola, virement…)" aria-label="Référence du paiement" value={ref} onChange={(e) => setRef(e.target.value)} required />
                      <button className="btn-primary" disabled={payer.isPending}>Enregistrer le paiement</button>
                    </form>
                    <button className="btn-ghost w-full" disabled={relancer.isPending} onClick={() => relancer.mutate()}><BellRing className="h-4 w-4" /> Relancer le client par SMS</button>
                  </>
                )}
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (window.confirm("Annuler cette réservation ? Les places seront libérées.")) annuler.mutate(); }}>
                  <input className="input flex-1" placeholder="Motif de l'annulation" aria-label="Motif de l'annulation" value={motif} onChange={(e) => setMotif(e.target.value)} required />
                  <button className="btn-ghost text-brand" disabled={annuler.isPending}>Annuler</button>
                </form>
              </div>
            )}
            {msg && <p role="alert" className={`rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-brand-soft text-brand-dark"}`}>{msg.text}</p>}
          </div>
        )}
      </QueryState>
    </Modal>
  );
}

interface Stats {
  du: string;
  au: string;
  totaux: { reservations: number; confirmees: number; annulees: number; tauxAnnulation: number; passagers: number; chiffreAffaires: number; options: number; encaisse: number; enAttente: number; enRetard: number };
  parJour: { cle: string; reservations: number; passagers: number; montant: number }[];
  parCanal: { cle: string; reservations: number; passagers: number; montant: number }[];
  parMode: { cle: string; reservations: number; passagers: number; montant: number }[];
  parDestination: { cle: string; reservations: number; passagers: number; montant: number }[];
}

function Statistiques() {
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const q = useQuery({ queryKey: ["reservations", "stats", du, au], queryFn: () => api<Stats>(`reservations-stats?du=${du}&au=${au}`) });
  const s = q.data;
  const max = Math.max(1, ...(s?.parJour.map((j) => j.passagers) ?? [1]));
  const tuiles: [string, string][] = s ? [
    ["Réservations", String(s.totaux.reservations)],
    ["Passagers", String(s.totaux.passagers)],
    ["Chiffre d'affaires", ar(s.totaux.chiffreAffaires)],
    ["Encaissé", ar(s.totaux.encaisse)],
    ["En attente de paiement", ar(s.totaux.enAttente)],
    ["Paiements en retard", String(s.totaux.enRetard)],
    ["Annulations", `${s.totaux.annulees} (${s.totaux.tauxAnnulation} %)`],
    ["Options voyage", ar(s.totaux.options)],
  ] : [];
  const bloc = (titre: string, rows: Stats["parCanal"], lib: (k: string) => string) => (
    <section className="card p-5">
      <h3 className="mb-2 font-semibold">{titre}</h3>
      {rows.length === 0 ? <p className="text-sm text-neutral-500">—</p> : (
        <table className="w-full text-sm"><tbody>{rows.map((r) => <tr key={r.cle} className="border-t border-neutral-100"><td className="py-1">{lib(r.cle)}</td><td className="text-right">{r.reservations} rés.</td><td className="text-right">{r.passagers} pers.</td><td className="text-right font-semibold">{ar(r.montant)}</td></tr>)}</tbody></table>
      )}
    </section>
  );
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-3 p-3 text-sm">
        <span className="font-semibold">Voyages du</span><input type="date" className="input w-auto py-1" value={du} onChange={(e) => setDu(e.target.value)} />
        <span>au</span><input type="date" className="input w-auto py-1" value={au} onChange={(e) => setAu(e.target.value)} />
        {s && <span className="text-neutral-500">Période : {fmtJour(s.du)} → {fmtJour(s.au)}</span>}
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {s && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{tuiles.map(([l, v]) => <div key={l} className="card p-4"><p className="text-xl font-bold">{v}</p><p className="text-xs text-neutral-500">{l}</p></div>)}</div>
            <section className="card p-5">
              <h3 className="mb-3 font-semibold">Passagers par jour de voyage</h3>
              {s.parJour.length === 0 ? <p className="text-sm text-neutral-500">Aucune réservation sur la période.</p> : (
                <div className="flex h-40 items-end gap-1 overflow-x-auto" role="img" aria-label="Passagers par jour">
                  {s.parJour.map((j) => (
                    <div key={j.cle} className="flex min-w-[22px] flex-1 flex-col items-center gap-1" title={`${fmtJour(j.cle)} : ${j.passagers} passager(s), ${ar(j.montant)}`}>
                      <span className="text-[10px] font-semibold">{j.passagers}</span>
                      <div className="w-full rounded-t bg-brand" style={{ height: `${(j.passagers / max) * 110}px`, minHeight: 2 }} />
                      <span className="text-[10px] text-neutral-500">{j.cle.slice(8)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <div className="grid gap-4 lg:grid-cols-3">
              {bloc("Par canal", s.parCanal, (k) => CANAL[k as Reservation["canal"]] ?? k)}
              {bloc("Par mode de paiement", s.parMode, (k) => MODE[k as ModeReglement] ?? k)}
              {bloc("Par destination", s.parDestination, (k) => k)}
            </div>
          </>
        )}
      </QueryState>
    </div>
  );
}

function OptionsVoyage() {
  const { user } = useAuth();
  const canEdit = user?.role === "COOPERATIVE";
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["options-voyage"], queryFn: () => api<OptionVoyage[]>("options-voyage") });
  const [edit, setEdit] = useState<OptionVoyage | "new" | null>(null);
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <div><h2 className="font-semibold">Catalogue « Options voyage »</h2><p className="text-xs text-neutral-500">Proposées pendant la réservation : bagages supplémentaires, dépôt à l'arrivée, ramassage, repas à bord…</p></div>
        {canEdit && <button className="btn-primary" onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Nouvelle option</button>}
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucune option voyage.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Code</th><th>Option</th><th>Type</th>{user?.role === "ADMIN" && <th>Coopérative</th>}<th className="text-right">Prix</th><th>État</th>{canEdit && <th />}</tr></thead>
            <tbody>
              {q.data?.map((o) => (
                <tr key={o.id} className={o.actif ? "" : "text-neutral-400"}>
                  <td className="font-mono text-xs">{o.code}</td>
                  <td className="min-w-[200px] max-w-[320px] whitespace-normal"><p className="font-semibold">{o.libelle}</p><TexteLong texte={o.description} /></td>
                  <td>{OPTION_TYPE[o.type]}{o.operationId && <span className="block text-[11px] text-teal-700">publiée par le partenaire</span>}</td>
                  {user?.role === "ADMIN" && <td>{o.cooperative?.name}</td>}
                  <td className="text-right font-semibold">{ar(o.prix)}</td>
                  <td>{o.actif ? "Active" : "Inactive"}</td>
                  {canEdit && <td className="text-right">{o.operationId ? <button className="text-sm font-semibold text-brand hover:underline" onClick={() => put(`options-voyage/${o.id}`, { actif: !o.actif }).then(() => qc.invalidateQueries({ queryKey: ["options-voyage"] }))}>{o.actif ? "Suspendre la vente" : "Reprendre la vente"}</button> : <button className="text-sm font-semibold text-brand hover:underline" onClick={() => setEdit(o)}>Modifier</button>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
      {edit && <OptionForm o={edit === "new" ? null : edit} onClose={() => setEdit(null)} onDone={() => { qc.invalidateQueries({ queryKey: ["options-voyage"] }); setEdit(null); }} />}
    </section>
  );
}

function OptionForm({ o, onClose, onDone }: { o: OptionVoyage | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ code: o?.code ?? "", libelle: o?.libelle ?? "", type: o?.type ?? ("BAGAGE" as OptionVoyage["type"]), prix: String(o?.prix ?? ""), description: o?.description ?? "", actif: o?.actif ?? true });
  const save = useMutation({ mutationFn: () => { const b = { ...f, prix: Number(f.prix), description: f.description || null }; return o ? put(`options-voyage/${o.id}`, b) : post("options-voyage", b); }, onSuccess: onDone });
  return (
    <Modal title={o ? `Modifier « ${o.libelle} »` : "Nouvelle option voyage"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid grid-cols-[130px_1fr] gap-3">
          <label className="text-sm">Code<input className="input font-mono uppercase" required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></label>
          <label className="text-sm">Libellé<input className="input" required value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} /></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">Type<select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as OptionVoyage["type"] })}>{Object.entries(OPTION_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="text-sm">Prix (Ar)<input type="number" min={0} step={500} className="input" required value={f.prix} onChange={(e) => setF({ ...f, prix: e.target.value })} /></label>
        </div>
        <label className="block text-sm">Description<input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Proposée à la réservation</label>
        {save.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(save.error as Error).message}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

function Parametrage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const canEdit = user?.role === "COOPERATIVE" || isAdmin;
  const qc = useQueryClient();
  const [coop, setCoop] = useState("");
  const coops = useQuery({ queryKey: ["coop-v2", "cooperatives"], queryFn: () => api<{ id: string; name: string }[]>("coop-v2/cooperatives"), enabled: isAdmin });
  const qs = isAdmin ? `?cooperativeId=${coop}` : "";
  const q = useQuery({ queryKey: ["reservations", "parametres", coop], queryFn: () => api<{ modesPaiement: ModeReglement[]; delaiHeures: number }>(`reservations-parametres${qs}`), enabled: !isAdmin || !!coop });
  const [f, setF] = useState<{ modesPaiement: ModeReglement[]; delaiHeures: number } | null>(null);
  const [ok, setOk] = useState(false);
  useEffect(() => { if (q.data) setF(q.data); }, [q.data]);
  const save = useMutation({ mutationFn: () => put(`reservations-parametres${qs}`, f), onSuccess: () => { setOk(true); qc.invalidateQueries({ queryKey: ["reservations"] }); } });
  return (
    <section className="card max-w-2xl p-5">
      <h2 className="mb-1 font-semibold">Modes de paiement des réservations</h2>
      <p className="mb-4 text-sm text-neutral-500">Modes proposés à l'étape de paiement (toutes interfaces, API comprise) et délai accordé avant qu'un paiement en attente passe « en retard » et soit à relancer.</p>
      {isAdmin && (
        <select className="input mb-4" aria-label="Coopérative" value={coop} onChange={(e) => setCoop(e.target.value)}><option value="">— Choisir une coopérative —</option>{coops.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      )}
      {(!isAdmin || coop) && (
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
          {f && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setOk(false); save.mutate(); }}>
              <fieldset className="grid gap-2 sm:grid-cols-2">
                {(Object.keys(MODE) as ModeReglement[]).map((m) => (
                  <label key={m} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ring-1 ${f.modesPaiement.includes(m) ? "bg-green-50 ring-green-600/30" : "ring-neutral-200"}`}>
                    <input type="checkbox" className="h-4 w-4 accent-brand" disabled={!canEdit} checked={f.modesPaiement.includes(m)} onChange={(e) => setF({ ...f, modesPaiement: e.target.checked ? [...f.modesPaiement, m] : f.modesPaiement.filter((x) => x !== m) })} />
                    {MODE[m]}
                  </label>
                ))}
              </fieldset>
              <label className="block text-sm">Délai de paiement (heures)
                <input type="number" min={1} max={720} className="input mt-1 w-40" disabled={!canEdit} value={f.delaiHeures} onChange={(e) => setF({ ...f, delaiHeures: Number(e.target.value) })} />
                <span className="ml-2 text-xs text-neutral-500">ex. 24 h : une réservation en paiement différé non réglée sous 24 h apparaît « en retard ».</span>
              </label>
              {canEdit && <div className="flex items-center gap-3"><button className="btn-primary" disabled={save.isPending}>Enregistrer</button>{ok && <span className="text-sm text-green-700">Enregistré.</span>}</div>}
              {save.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(save.error as Error).message}</p>}
            </form>
          )}
        </QueryState>
      )}
    </section>
  );
}

export type { Etat };
