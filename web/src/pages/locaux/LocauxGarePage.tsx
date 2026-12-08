import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building, CheckCircle2, Coins, Inbox, Layers, Link2, MapPin, Network, Plus, Search, Store, XCircle } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, Pager, QueryState, useDebounced } from "../../components/ui";
import { ar, fmtDate } from "../services/types";
import { DUREES, EtatContrat, FicheLocation, libelleDuree } from "./Contrat";
import { CASE_LOCAL, STATUT_LOCAL, STATUT_LOCATION, occupantDe, occupantType, type GareGeree, type Local, type Location, type PointReseau, type StatutLocal, type StatutLocation, type TypeLocal } from "./types";

const ONGLETS = [
  ["plan", "Plan des locaux"],
  ["demandes", "Demandes de location"],
  ["locations", "Locations"],
  ["types", "Types et loyers"],
  ["gares", "Gares gérées"],
  ["reseau", "Réseau CPP"],
] as const;
type Onglet = (typeof ONGLETS)[number][0];

const aujourdhui = () => new Date().toISOString().slice(0, 10);

/**
 * Locaux et locations d'une gare (et des gares qu'elle gère) : plan des box, boutiques, restaurants, vitrines
 * et stands par zone et par niveau, demandes de location (acceptation ou refus), locations, types et loyers,
 * gares gérées en province, points du réseau CPP. Le super admin choisit la gare.
 */
export function LocauxGarePage() {
  const { user } = useAuth();
  const admin = user?.role === "ADMIN";
  const [params, setParams] = useSearchParams();
  const onglet: Onglet = ONGLETS.find(([k]) => k === params.get("onglet"))?.[0] ?? "plan";
  const gares = useQuery({ queryKey: ["locaux", "gares"], queryFn: () => api<GareGeree[]>("locaux/gares") });
  const gareId = params.get("gare") ?? gares.data?.[0]?.id ?? "";
  const gare = gares.data?.find((g) => g.id === gareId);
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); p.set(k, v); setParams(p, { replace: true }); };
  return (
    <>
      <PageHeader
        title={admin ? "Locaux des gares" : "Locaux et locations"}
        subtitle="Box des coopératives, boutiques, restaurants, vitrines et stands : plan, demandes de location, loyers"
        actions={(gares.data?.length ?? 0) > 1 && (
          <label className="flex items-center gap-2 text-sm">Gare
            <select className="input w-auto" value={gareId} onChange={(e) => set("gare", e.target.value)}>
              {gares.data!.map((g) => <option key={g.id} value={g.id}>{g.nom}{g.geree ? " (gérée)" : ""}</option>)}
            </select>
          </label>
        )}
      />
      <QueryState isLoading={gares.isLoading} error={gares.error} onRetry={() => gares.refetch()} empty={gares.data?.length === 0} emptyText="Aucune gare à gérer.">
        {gare && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <Kpi icon={Building} label="Locaux" valeur={gare.locaux} />
              <Kpi icon={Store} label="Occupés" valeur={gare.occupes} aide={gare.locaux ? `${Math.round((gare.occupes / gare.locaux) * 100)} %` : undefined} />
              <Kpi icon={CheckCircle2} label="Libres" valeur={gare.libres} />
              <Kpi icon={Inbox} label="Demandes en attente" valeur={gare.demandes} alerte={gare.demandes > 0} onClick={() => set("onglet", "demandes")} />
              <Kpi icon={Coins} label="Loyers mensuels" valeur={ar(gare.loyersMensuels)} />
            </div>
            <div className="card">
              <div role="tablist" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-neutral-200 px-3">
                {ONGLETS.map(([k, l]) => (
                  <button key={k} role="tab" aria-selected={onglet === k} onClick={() => set("onglet", k)} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>
                    {l}{k === "demandes" && gare.demandes > 0 && <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-xs text-white">{gare.demandes}</span>}
                  </button>
                ))}
              </div>
              <div className="p-4">
                {onglet === "plan" && <Plan gare={gare} />}
                {onglet === "demandes" && <Locations gare={gare} statuts="DEMANDEE" />}
                {onglet === "locations" && <Locations gare={gare} />}
                {onglet === "types" && <Types gare={gare} />}
                {onglet === "gares" && <Gares gares={gares.data!} admin={admin} gareId={gare.id} />}
                {onglet === "reseau" && <Reseau admin={admin} />}
              </div>
            </div>
          </div>
        )}
      </QueryState>
    </>
  );
}

function Kpi({ icon: Icone, label, valeur, aide, alerte, onClick }: { icon: typeof Building; label: string; valeur: string | number; aide?: string; alerte?: boolean; onClick?: () => void }) {
  const C = onClick ? "button" : "div";
  return (
    <C onClick={onClick} className={`card flex items-center gap-3 p-4 text-left ${alerte ? "ring-2 ring-amber-400" : ""}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icone className="h-5 w-5" aria-hidden /></span>
      <span><span className="block text-lg font-bold">{valeur}</span><span className="block text-xs text-neutral-500">{label}{aide ? ` · ${aide}` : ""}</span></span>
    </C>
  );
}

/* ================================================================== */
/* Plan des locaux                                                      */
/* ================================================================== */

interface PagePlan { total: number; page: number; taille: number; gare: { niveaux: string[] }; zones: { zone: string | null; nombre: number }[]; niveaux: { niveau: string | null; nombre: number }[]; compteurs: Partial<Record<StatutLocal, number>>; lignes: Local[] }

function Plan({ gare }: { gare: GareGeree }) {
  const types = useQuery({ queryKey: ["locaux", "types", gare.id], queryFn: () => api<TypeLocal[]>(`locaux/types?gareId=${gare.id}`) });
  const [f, setF] = useState({ typeLocalId: "", statut: "", zone: "", niveau: "" });
  const [texte, setTexte] = useState("");
  const recherche = useDebounced(texte);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [f, recherche, gare.id]);
  const qs = new URLSearchParams({ gareId: gare.id, page: String(page), taille: "200", ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), ...(recherche ? { q: recherche } : {}) });
  const q = useQuery({ queryKey: ["locaux", "plan", qs.toString()], queryFn: () => api<PagePlan>(`locaux?${qs}`), placeholderData: (p) => p });
  const [ouvert, setOuvert] = useState<Local | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [modeSel, setModeSel] = useState(false);
  const [lot, setLot] = useState(false);
  const [nouveau, setNouveau] = useState(false);
  const parZone = useMemo(() => {
    // zones (axes des box) d'abord, puis les locaux sans zone regroupés par type (boutiques, restaurants…)
    const m = new Map<string, Local[]>();
    for (const l of q.data?.lignes ?? []) { const k = l.zone ? `Zone ${l.zone}` : l.typeLocal.libelle; m.set(k, [...(m.get(k) ?? []), l]); }
    const rang = (ls: Local[]) => (ls[0].zone ? 0 : 1);
    return [...m.entries()].sort(([a, x], [b, y]) => rang(x) - rang(y) || a.localeCompare(b, "fr"));
  }, [q.data]);
  const basculer = (id: string) => setSelection((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input w-auto" aria-label="Type de local" value={f.typeLocalId} onChange={(e) => setF({ ...f, typeLocalId: e.target.value })}>
          <option value="">Tous les types</option>
          {types.data?.map((t) => <option key={t.id} value={t.id}>{t.libelle} ({t.locaux})</option>)}
        </select>
        <select className="input w-auto" aria-label="Statut" value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}>
          <option value="">Tous les statuts</option>
          {(Object.keys(STATUT_LOCAL) as StatutLocal[]).map((s) => <option key={s} value={s}>{STATUT_LOCAL[s][0]} ({q.data?.compteurs[s] ?? 0})</option>)}
        </select>
        {(q.data?.zones.length ?? 0) > 1 && (
          <select className="input w-auto" aria-label="Zone" value={f.zone} onChange={(e) => setF({ ...f, zone: e.target.value })}>
            <option value="">Toutes les zones</option>
            {q.data!.zones.filter((z) => z.zone).map((z) => <option key={z.zone} value={z.zone!}>{z.zone} ({z.nombre})</option>)}
          </select>
        )}
        <select className="input w-auto" aria-label="Niveau" value={f.niveau} onChange={(e) => setF({ ...f, niveau: e.target.value })}>
          <option value="">Tous les niveaux</option>
          {gare.niveaux.map((n) => <option key={n} value={n}>{n} ({q.data?.niveaux.find((x) => x.niveau === n)?.nombre ?? 0})</option>)}
          <option value="__aucun__">Niveau à préciser ({q.data?.niveaux.find((x) => !x.niveau)?.nombre ?? 0})</option>
        </select>
        <label className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="N° de local ou occupant" aria-label="Rechercher un local" value={texte} onChange={(e) => setTexte(e.target.value)} />
        </label>
        <button className={modeSel ? "btn-primary" : "btn-ghost"} onClick={() => { setModeSel(!modeSel); setSelection([]); }}><Layers className="h-4 w-4" /> {modeSel ? `${selection.length} sélectionné(s)` : "Sélection multiple"}</button>
        {modeSel && selection.length > 0 && <button className="btn-primary" onClick={() => setLot(true)}>Modifier la sélection</button>}
        <button className="btn-ghost" onClick={() => setNouveau(true)}><Plus className="h-4 w-4" /> Locaux</button>
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-neutral-500">
        {(Object.keys(STATUT_LOCAL) as StatutLocal[]).map((s) => <span key={s} className="inline-flex items-center gap-1.5"><span className={`h-3 w-3 rounded ring-1 ${CASE_LOCAL[s]}`} />{STATUT_LOCAL[s][0]}</span>)}
        <span>· la pastille de couleur indique le type de local</span>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.lignes.length === 0} emptyText="Aucun local pour ce filtre.">
        <div className="space-y-5">
          {parZone.map(([zone, locaux]) => (
            <section key={zone}>
              <h3 className="mb-2 text-sm font-semibold text-neutral-700">{zone} <span className="font-normal text-neutral-400">· {locaux.length} local(aux) · {locaux.filter((l) => l.statut === "LIBRE").length} libre(s)</span></h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(118px,1fr))] gap-2">
                {locaux.map((l) => {
                  const choisi = selection.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      onClick={() => (modeSel ? basculer(l.id) : setOuvert(l))}
                      title={`${l.typeLocal.libelle} ${l.numero} — ${STATUT_LOCAL[l.statut][0]}`}
                      className={`relative rounded-lg p-2 text-left ring-1 transition ${CASE_LOCAL[l.statut]} ${choisi ? "ring-2 ring-brand" : ""}`}
                    >
                      <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: l.typeLocal.couleur }} aria-hidden />
                      <span className="block font-mono text-xs font-bold">{l.numero}</span>
                      <span className="block truncate text-[11px] leading-tight">{l.occupation ? occupantDe(l.occupation) : l.demandes.length ? `Demandé (${l.demandes.length})` : STATUT_LOCAL[l.statut][0]}</span>
                      {l.niveau && <span className="block truncate text-[10px] text-neutral-400">{l.niveau}</span>}
                      {l.occupation && !l.occupation.cooperative && !l.occupation.partenaire && !l.occupation.organisation && <span className="block text-[10px] font-semibold text-amber-700">À rattacher</span>}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        {(q.data?.total ?? 0) > (q.data?.taille ?? 200) && <Pager page={page} pageSize={q.data!.taille} total={q.data!.total} onPage={setPage} />}
      </QueryState>
      {ouvert && <LocalModal gare={gare} local={ouvert} types={types.data ?? []} onClose={() => setOuvert(null)} />}
      {lot && <LotModal gare={gare} ids={selection} types={types.data ?? []} onClose={(fait) => { setLot(false); if (fait) { setSelection([]); setModeSel(false); } }} />}
      {nouveau && <NouveauxLocaux gare={gare} types={types.data ?? []} onClose={() => setNouveau(false)} />}
    </div>
  );
}

function useInvalider() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["locaux"] });
}

function LocalModal({ gare, local: l, types, onClose }: { gare: GareGeree; local: Local; types: TypeLocal[]; onClose: () => void }) {
  const invalider = useInvalider();
  const [vue, setVue] = useState<"fiche" | "modifier" | "attribuer" | "rattacher" | "resilier" | "contrat">("fiche");
  const [err, setErr] = useState("");
  const [f, setF] = useState({ typeLocalId: l.typeLocal.id, numero: l.numero, zone: l.zone ?? "", niveau: l.niveau ?? "", surface: l.surface?.toString() ?? "", loyerMensuel: l.loyerMensuel?.toString() ?? "", indisponible: l.statut === "INDISPONIBLE", note: l.note ?? "", description: l.description ?? "" });
  const fin = () => { invalider(); onClose(); };
  const enregistrer = useMutation({
    mutationFn: () => put(`locaux/${l.id}`, { typeLocalId: f.typeLocalId, numero: f.numero, zone: f.zone || null, niveau: f.niveau || null, surface: f.surface ? Number(f.surface) : null, loyerMensuel: f.loyerMensuel ? Number(f.loyerMensuel) : null, statut: f.indisponible ? "INDISPONIBLE" : "LIBRE", note: f.note || null, description: f.description || null }),
    onSuccess: fin, onError: (e: Error) => setErr(e.message),
  });
  const occ = l.occupation;
  return (
    <Modal title={`${l.typeLocal.libelle} ${l.numero}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-1"><Badge className={STATUT_LOCAL[l.statut][1]}>{STATUT_LOCAL[l.statut][0]}</Badge>{l.zone && <Badge className="bg-neutral-100 text-neutral-700 ring-neutral-300">Zone {l.zone}</Badge>}<Badge className="bg-neutral-100 text-neutral-700 ring-neutral-300">{l.niveau ?? "Niveau à préciser"}</Badge></div>
        <p><b>{ar(l.loyer)}</b> / mois{l.loyerMensuel != null ? " (loyer propre au local)" : ` (loyer du type ${l.typeLocal.libelle})`}{l.surface ? ` · ${l.surface} m²` : ""}</p>
        {l.note && <p className="rounded bg-neutral-50 px-2 py-1 text-xs text-neutral-600">{l.note}</p>}
        {occ && (
          <div className="rounded-xl p-3 ring-1 ring-blue-600/20">
            <p className="font-semibold">{occupantDe(occ)}</p>
            <p className="text-xs text-neutral-500">{occupantType(occ)}{occ.activite ? ` · ${occ.activite}` : ""}</p>
            <p className="text-xs">Location {occ.numero} depuis le {fmtDate(occ.dateDebut)} · {ar(occ.loyerMensuel ?? l.loyer)} / mois{occ.source ? ` · ${occ.source}` : ""}</p>
            {occ.pointVente && <p className="text-xs text-green-700">Point de vente : {occ.pointVente.nom}</p>}
            <p className="mt-1 text-xs">{occ.referenceContrat ? `Contrat ${occ.referenceContrat} · ` : ""}{libelleDuree(occ.dureeMois)}{occ.dateFin ? ` · fin le ${fmtDate(occ.dateFin)}` : ""}</p>
            <EtatContrat l={occ} />
            <button className="mt-1 block text-xs font-semibold text-brand hover:underline" onClick={() => setVue("contrat")}>Contrat et pièces jointes</button>
          </div>
        )}
        {l.demandes.map((d) => <p key={d.id} className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">Demandé par {occupantDe(d)} ({d.numero}) : à traiter dans « Demandes de location ».</p>)}
        {vue === "fiche" && (
          <div className="flex flex-wrap gap-2 border-t border-neutral-100 pt-3">
            {(l.statut === "LIBRE" || l.statut === "RESERVE") && <button className="btn-primary" onClick={() => setVue("attribuer")}>Attribuer</button>}
            {occ && !occ.cooperative && !occ.partenaire && !occ.organisation && <button className="btn-primary" onClick={() => setVue("rattacher")}><Link2 className="h-4 w-4" /> Rattacher à un compte</button>}
            {occ && <button className="btn-ghost text-red-700" onClick={() => setVue("resilier")}>Résilier la location</button>}
            <button className="btn-ghost" onClick={() => setVue("modifier")}>Modifier le local</button>
          </div>
        )}
        {vue === "modifier" && (
          <form className="space-y-3 border-t border-neutral-100 pt-3" onSubmit={(e) => { e.preventDefault(); setErr(""); enregistrer.mutate(); }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="lo-t">Type</label><select id="lo-t" className="input" value={f.typeLocalId} onChange={(e) => setF({ ...f, typeLocalId: e.target.value })}>{types.map((t) => <option key={t.id} value={t.id}>{t.libelle}</option>)}</select></div>
              <div><label className="label" htmlFor="lo-n">Numéro</label><input id="lo-n" className="input" value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value })} required /></div>
              <div><label className="label" htmlFor="lo-z">Zone</label><input id="lo-z" className="input" value={f.zone} onChange={(e) => setF({ ...f, zone: e.target.value })} /></div>
              <div><label className="label" htmlFor="lo-v">Niveau</label><select id="lo-v" className="input" value={f.niveau} onChange={(e) => setF({ ...f, niveau: e.target.value })}><option value="">À préciser</option>{gare.niveaux.map((n) => <option key={n}>{n}</option>)}</select></div>
              <div><label className="label" htmlFor="lo-s">Surface (m²)</label><input id="lo-s" type="number" min={0} step="0.1" className="input" value={f.surface} onChange={(e) => setF({ ...f, surface: e.target.value })} /></div>
              <div><label className="label" htmlFor="lo-l">Loyer propre (Ar / mois)</label><input id="lo-l" type="number" min={0} className="input" placeholder={String(types.find((t) => t.id === f.typeLocalId)?.loyerMensuel ?? "")} value={f.loyerMensuel} onChange={(e) => setF({ ...f, loyerMensuel: e.target.value })} /></div>
            </div>
            <div><label className="label" htmlFor="lo-no">Note interne</label><textarea id="lo-no" className="input" rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
            {!occ && <label className="flex items-center gap-2"><input type="checkbox" checked={f.indisponible} onChange={(e) => setF({ ...f, indisponible: e.target.checked })} /> Indisponible (travaux, réservé à la gare…)</label>}
            {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{err}</p>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setVue("fiche")}>Retour</button><button className="btn-primary" disabled={enregistrer.isPending}>Enregistrer</button></div>
          </form>
        )}
        {vue === "attribuer" && <Attribuer local={l} onRetour={() => setVue("fiche")} onFait={fin} />}
        {vue === "rattacher" && occ && <Rattacher location={occ} onRetour={() => setVue("fiche")} onFait={fin} />}
        {vue === "resilier" && occ && <Resilier location={occ} onRetour={() => setVue("fiche")} onFait={fin} />}
        {vue === "contrat" && occ && <FicheLocation l={occ} onClose={() => setVue("fiche")} />}
      </div>
    </Modal>
  );
}

interface Occupant { type: "COOPERATIVE" | "PARTENAIRE" | "ORGANISATION"; id: string; nom: string }
const TYPES_OCCUPANT = { COOPERATIVE: "Coopérative", PARTENAIRE: "Partenaire", ORGANISATION: "Organisation" } as const;

function ChoixOccupant({ valeur, onChange }: { valeur: Occupant | null; onChange: (o: Occupant | null) => void }) {
  const [texte, setTexte] = useState("");
  const r = useDebounced(texte);
  const q = useQuery({ queryKey: ["locaux", "occupants", r], queryFn: () => api<Occupant[]>(`locaux/occupants?q=${encodeURIComponent(r)}`), enabled: !valeur });
  if (valeur) return <p className="flex items-center justify-between rounded-lg bg-neutral-50 px-3 py-2"><span><b>{valeur.nom}</b> <span className="text-xs text-neutral-500">{TYPES_OCCUPANT[valeur.type]}</span></span><button type="button" className="text-xs font-semibold text-brand hover:underline" onClick={() => onChange(null)}>Changer</button></p>;
  return (
    <div>
      <input className="input" placeholder="Rechercher une coopérative, un partenaire, une organisation" aria-label="Rechercher l'occupant" value={texte} onChange={(e) => setTexte(e.target.value)} />
      <ul className="mt-1 max-h-48 overflow-y-auto rounded-lg ring-1 ring-neutral-200">
        {q.data?.map((o) => <li key={`${o.type}-${o.id}`}><button type="button" className="w-full px-3 py-1.5 text-left hover:bg-neutral-50" onClick={() => onChange(o)}>{o.nom} <span className="text-xs text-neutral-500">{TYPES_OCCUPANT[o.type]}</span></button></li>)}
        {q.data?.length === 0 && <li className="px-3 py-2 text-xs text-neutral-500">Aucun résultat.</li>}
      </ul>
    </div>
  );
}

function Attribuer({ local: l, onRetour, onFait }: { local: Local; onRetour: () => void; onFait: () => void }) {
  const [exterieur, setExterieur] = useState(false);
  const [occ, setOcc] = useState<Occupant | null>(null);
  const [f, setF] = useState({ occupantNom: "", occupantContact: "", activite: "", dateDebut: aujourdhui(), loyerMensuel: String(l.loyer) });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => post(`locaux/${l.id}/attribuer`, { occupantType: exterieur ? "EXTERIEUR" : occ?.type, occupantId: occ?.id, occupantNom: f.occupantNom || null, occupantContact: f.occupantContact || null, activite: f.activite || null, dateDebut: f.dateDebut, loyerMensuel: Number(f.loyerMensuel) }),
    onSuccess: onFait, onError: (e: Error) => setErr(e.message),
  });
  return (
    <form className="space-y-3 border-t border-neutral-100 pt-3" onSubmit={(e) => { e.preventDefault(); setErr(""); if (!exterieur && !occ) return setErr("Choisissez l'occupant."); m.mutate(); }}>
      <div className="flex gap-4"><label className="flex items-center gap-1.5"><input type="radio" checked={!exterieur} onChange={() => setExterieur(false)} /> Compte de la plateforme</label><label className="flex items-center gap-1.5"><input type="radio" checked={exterieur} onChange={() => setExterieur(true)} /> Entité extérieure</label></div>
      {exterieur ? <input className="input" placeholder="Nom de l'entité" aria-label="Nom de l'entité extérieure" value={f.occupantNom} onChange={(e) => setF({ ...f, occupantNom: e.target.value })} required /> : <ChoixOccupant valeur={occ} onChange={setOcc} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="at-d">Début</label><input id="at-d" type="date" className="input" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} required /></div>
        <div><label className="label" htmlFor="at-l">Loyer (Ar / mois)</label><input id="at-l" type="number" min={0} className="input" value={f.loyerMensuel} onChange={(e) => setF({ ...f, loyerMensuel: e.target.value })} required /></div>
        <div><label className="label" htmlFor="at-a">Usage</label><input id="at-a" className="input" value={f.activite} onChange={(e) => setF({ ...f, activite: e.target.value })} /></div>
        <div><label className="label" htmlFor="at-c">Contact</label><input id="at-c" className="input" value={f.occupantContact} onChange={(e) => setF({ ...f, occupantContact: e.target.value })} /></div>
      </div>
      <p className="text-xs text-neutral-500">Le local devient le point de vente de l'occupant (sauf entité extérieure sans compte).</p>
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{err}</p>}
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onRetour}>Retour</button><button className="btn-primary" disabled={m.isPending}>Attribuer le local</button></div>
    </form>
  );
}

function Rattacher({ location, onRetour, onFait }: { location: Location; onRetour: () => void; onFait: () => void }) {
  const [occ, setOcc] = useState<Occupant | null>(null);
  const [err, setErr] = useState("");
  const m = useMutation({ mutationFn: () => post(`locaux/locations/${location.id}/rattacher`, { occupantType: occ!.type, occupantId: occ!.id }), onSuccess: onFait, onError: (e: Error) => setErr(e.message) });
  return (
    <form className="space-y-3 border-t border-neutral-100 pt-3" onSubmit={(e) => { e.preventDefault(); setErr(""); if (!occ) return setErr("Choisissez le compte."); m.mutate(); }}>
      <p className="text-xs text-neutral-500">« {location.occupantNom} » n'a pas de compte relié : choisissez la coopérative, le partenaire ou l'organisation correspondant. Le local devient son point de vente.</p>
      <ChoixOccupant valeur={occ} onChange={setOcc} />
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{err}</p>}
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onRetour}>Retour</button><button className="btn-primary" disabled={m.isPending}>Rattacher</button></div>
    </form>
  );
}

function Resilier({ location, onRetour, onFait }: { location: Location; onRetour: () => void; onFait: () => void }) {
  const [f, setF] = useState({ dateFin: aujourdhui(), motif: "" });
  const [err, setErr] = useState("");
  const m = useMutation({ mutationFn: () => post(`locaux/locations/${location.id}/resilier`, { dateFin: f.dateFin, motif: f.motif || null }), onSuccess: onFait, onError: (e: Error) => setErr(e.message) });
  return (
    <form className="space-y-3 border-t border-neutral-100 pt-3" onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }}>
      <p className="text-xs text-neutral-500">Le local redevient libre et le point de vente de {occupantDe(location)} est désactivé.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="re-d">Fin de la location</label><input id="re-d" type="date" className="input" value={f.dateFin} onChange={(e) => setF({ ...f, dateFin: e.target.value })} required /></div>
        <div><label className="label" htmlFor="re-m">Motif</label><input id="re-m" className="input" value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })} /></div>
      </div>
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{err}</p>}
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onRetour}>Retour</button><button className="btn-primary bg-red-700 hover:bg-red-800" disabled={m.isPending}>Résilier</button></div>
    </form>
  );
}

function LotModal({ gare, ids, types, onClose }: { gare: GareGeree; ids: string[]; types: TypeLocal[]; onClose: (fait: boolean) => void }) {
  const invalider = useInvalider();
  const [f, setF] = useState({ niveau: "", zone: "", typeLocalId: "" });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => post("locaux/lot", { ids, ...(f.niveau ? { niveau: f.niveau === "__aucun__" ? null : f.niveau } : {}), ...(f.zone ? { zone: f.zone } : {}), ...(f.typeLocalId ? { typeLocalId: f.typeLocalId } : {}) }),
    onSuccess: () => { invalider(); onClose(true); }, onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title={`Modifier ${ids.length} local(aux)`} onClose={() => onClose(false)}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); if (!f.niveau && !f.zone && !f.typeLocalId) return setErr("Indiquez au moins une modification."); m.mutate(); }}>
        <div><label className="label" htmlFor="lot-n">Niveau</label><select id="lot-n" className="input" value={f.niveau} onChange={(e) => setF({ ...f, niveau: e.target.value })}><option value="">Inchangé</option>{gare.niveaux.map((n) => <option key={n}>{n}</option>)}<option value="__aucun__">À préciser</option></select></div>
        <div><label className="label" htmlFor="lot-z">Zone</label><input id="lot-z" className="input" placeholder="Inchangée" value={f.zone} onChange={(e) => setF({ ...f, zone: e.target.value })} /></div>
        <div><label className="label" htmlFor="lot-t">Type</label><select id="lot-t" className="input" value={f.typeLocalId} onChange={(e) => setF({ ...f, typeLocalId: e.target.value })}><option value="">Inchangé</option>{types.map((t) => <option key={t.id} value={t.id}>{t.libelle}</option>)}</select></div>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => onClose(false)}>Annuler</button><button className="btn-primary" disabled={m.isPending}>Appliquer</button></div>
      </form>
    </Modal>
  );
}

function NouveauxLocaux({ gare, types, onClose }: { gare: GareGeree; types: TypeLocal[]; onClose: () => void }) {
  const invalider = useInvalider();
  const [f, setF] = useState({ typeLocalId: types[0]?.id ?? "", prefixe: "", debut: "1", nombre: "1", zone: "", niveau: "" });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => post("locaux/serie", { gareId: gare.id, typeLocalId: f.typeLocalId, prefixe: f.prefixe, debut: Number(f.debut), nombre: Number(f.nombre), zone: f.zone || null, niveau: f.niveau || null }),
    onSuccess: () => { invalider(); onClose(); }, onError: (e: Error) => setErr(e.message),
  });
  const n = Math.max(1, Number(f.nombre) || 1);
  const larg = Math.max(2, String(Number(f.debut) + n - 1).length);
  return (
    <Modal title="Ajouter des locaux" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="nl-t">Type</label><select id="nl-t" className="input" value={f.typeLocalId} onChange={(e) => setF({ ...f, typeLocalId: e.target.value })}>{types.map((t) => <option key={t.id} value={t.id}>{t.libelle} — {ar(t.loyerMensuel)}</option>)}</select></div>
          <div><label className="label" htmlFor="nl-p">Préfixe</label><input id="nl-p" className="input" placeholder="BOUT, RN2…" value={f.prefixe} onChange={(e) => setF({ ...f, prefixe: e.target.value })} required /></div>
          <div><label className="label" htmlFor="nl-d">Premier numéro</label><input id="nl-d" type="number" min={0} className="input" value={f.debut} onChange={(e) => setF({ ...f, debut: e.target.value })} /></div>
          <div><label className="label" htmlFor="nl-n">Nombre</label><input id="nl-n" type="number" min={1} max={300} className="input" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
          <div><label className="label" htmlFor="nl-z">Zone</label><input id="nl-z" className="input" value={f.zone} onChange={(e) => setF({ ...f, zone: e.target.value })} /></div>
          <div><label className="label" htmlFor="nl-v">Niveau</label><select id="nl-v" className="input" value={f.niveau} onChange={(e) => setF({ ...f, niveau: e.target.value })}><option value="">À préciser</option>{gare.niveaux.map((x) => <option key={x}>{x}</option>)}</select></div>
        </div>
        {f.prefixe && <p className="text-xs text-neutral-500">Numéros : {f.prefixe}-{String(Number(f.debut)).padStart(larg, "0")}{n > 1 ? ` à ${f.prefixe}-${String(Number(f.debut) + n - 1).padStart(larg, "0")}` : ""}</p>}
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={m.isPending}>Créer</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Demandes de location et locations                                    */
/* ================================================================== */

interface PageLocations { total: number; page: number; taille: number; compteurs: Partial<Record<StatutLocation, number>>; sansContrat: number; echeances: number; lignes: Location[] }

function Locations({ gare, statuts }: { gare: GareGeree; statuts?: string }) {
  const [statut, setStatut] = useState(statuts ?? "");
  const [suivi, setSuivi] = useState<"" | "contrat" | "echeance">("");
  const [texte, setTexte] = useState("");
  const recherche = useDebounced(texte);
  const [page, setPage] = useState(1);
  const [fiche, setFiche] = useState<string | null>(null);
  useEffect(() => setPage(1), [statut, recherche, gare.id, suivi]);
  const qs = new URLSearchParams({ gareId: gare.id, page: String(page), taille: "20", ...(statut ? { statut } : {}), ...(recherche ? { q: recherche } : {}), ...(suivi === "contrat" ? { contrat: "manquant" } : suivi === "echeance" ? { echeance: "1" } : {}) });
  const q = useQuery({ queryKey: ["locaux", "locations", qs.toString()], queryFn: () => api<PageLocations>(`locaux/locations?${qs}`), placeholderData: (p) => p });
  const [traiter, setTraiter] = useState<{ l: Location; action: "accepter" | "refuser" } | null>(null);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {!statuts && (
          <select className="input w-auto" aria-label="Statut" value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="">Tous les statuts</option>
            {(Object.keys(STATUT_LOCATION) as StatutLocation[]).map((s) => <option key={s} value={s}>{STATUT_LOCATION[s][0]} ({q.data?.compteurs[s] ?? 0})</option>)}
          </select>
        )}
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="N° de demande, locataire, contrat, code client ou local" aria-label="Rechercher une location" value={texte} onChange={(e) => setTexte(e.target.value)} />
        </label>
        {!statuts && (
          <div className="flex gap-2" role="group" aria-label="Suivi des contrats">
            <button className={suivi === "contrat" ? "btn-primary" : "btn-ghost"} onClick={() => setSuivi(suivi === "contrat" ? "" : "contrat")}>Contrat signé à déposer ({q.data?.sansContrat ?? 0})</button>
            <button className={suivi === "echeance" ? "btn-primary" : "btn-ghost"} onClick={() => setSuivi(suivi === "echeance" ? "" : "echeance")}>Fin dans moins de 60 j ({q.data?.echeances ?? 0})</button>
          </div>
        )}
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.lignes.length === 0} emptyText={statuts ? "Aucune demande de location en attente." : "Aucune location."}>
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Demande</th><th>Occupant</th><th>Local</th><th>Loyer</th><th>Contrat et délai</th><th>Statut</th><th /></tr></thead>
            <tbody>
              {q.data?.lignes.map((l) => (
                <tr key={l.id} className="cursor-pointer hover:bg-neutral-50" onClick={() => setFiche(l.id)}>
                  <td className="whitespace-nowrap"><span className="font-mono text-xs">{l.numero}</span><span className="block text-xs text-neutral-500">{fmtDate(l.createdAt)}{l.source ? ` · ${l.source}` : ""}</span></td>
                  <td className="min-w-[180px] whitespace-normal"><b>{occupantDe(l)}</b>{l.nomCommercial && <span className="text-neutral-500"> ({l.nomCommercial})</span>}<span className="block text-xs text-neutral-500">{occupantType(l)}{l.codeClient ? ` · ${l.codeClient}` : ""}{l.activite ? ` · ${l.activite}` : ""}</span>{l.message && <span className="block text-xs italic text-neutral-600">« {l.message} »</span>}</td>
                  <td className="whitespace-nowrap"><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: l.typeLocal.couleur }} />{l.typeLocal.libelle}</span><span className="block font-mono text-xs">{l.local ? `${l.local.numero}${l.statut === "DEMANDEE" ? " (souhaité)" : ""}` : "À attribuer"}</span></td>
                  <td className="whitespace-nowrap">{ar(l.loyerMensuel ?? l.typeLocal.loyerMensuel)}</td>
                  <td className="min-w-[170px] whitespace-normal text-xs">
                    {l.referenceContrat && <span className="block font-mono">{l.referenceContrat}</span>}
                    <span className="block">{libelleDuree(l.dureeMois)}{l.dateDebut ? ` · ${fmtDate(l.dateDebut)}${l.dateFin ? ` → ${fmtDate(l.dateFin)}` : ""}` : ""}</span>
                    <EtatContrat l={l} />
                  </td>
                  <td><Badge className={STATUT_LOCATION[l.statut][1]}>{STATUT_LOCATION[l.statut][0]}</Badge>{l.motifRefus && <span className="block max-w-[180px] whitespace-normal text-xs text-red-700">{l.motifRefus}</span>}</td>
                  <td className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                    {l.statut === "DEMANDEE" && (
                      <span className="inline-flex gap-2">
                        <button className="btn-primary px-3 py-1 text-xs" onClick={() => setTraiter({ l, action: "accepter" })}><CheckCircle2 className="h-3.5 w-3.5" /> Accepter</button>
                        <button className="btn-ghost px-3 py-1 text-xs text-red-700" onClick={() => setTraiter({ l, action: "refuser" })}><XCircle className="h-3.5 w-3.5" /> Refuser</button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {q.data && q.data.total > q.data.taille && <Pager page={page} pageSize={q.data.taille} total={q.data.total} onPage={setPage} />}
      </QueryState>
      {traiter?.action === "accepter" && <Accepter gare={gare} location={traiter.l} onClose={() => setTraiter(null)} />}
      {traiter?.action === "refuser" && <Refuser location={traiter.l} onClose={() => setTraiter(null)} />}
      {fiche && q.data?.lignes.find((x) => x.id === fiche) && <FicheLocation l={q.data.lignes.find((x) => x.id === fiche)!} onClose={() => setFiche(null)} />}
    </div>
  );
}

function Accepter({ gare, location: l, onClose }: { gare: GareGeree; location: Location; onClose: () => void }) {
  const invalider = useInvalider();
  const libres = useQuery({ queryKey: ["locaux", "libres", gare.id, l.typeLocal.id], queryFn: () => api<PagePlan>(`locaux?gareId=${gare.id}&typeLocalId=${l.typeLocal.id}&taille=200`) });
  const choix = (libres.data?.lignes ?? []).filter((x) => x.statut === "LIBRE" || x.id === l.local?.id);
  const [f, setF] = useState({ localId: l.local?.id ?? "", dateDebut: l.dateDebut?.slice(0, 10) ?? aujourdhui(), dateFin: "", loyerMensuel: "", note: "", dureeMois: l.dureeMois ? String(l.dureeMois) : "12", referenceContrat: l.referenceContrat ?? "" });
  useEffect(() => { if (!f.localId && choix[0]) setF((x) => ({ ...x, localId: choix[0].id })); }, [choix, f.localId]);
  const local = choix.find((x) => x.id === f.localId);
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => post(`locaux/locations/${l.id}/accepter`, { localId: f.localId, dateDebut: f.dateDebut, dateFin: f.dateFin || null, loyerMensuel: f.loyerMensuel ? Number(f.loyerMensuel) : null, note: f.note || null, dureeMois: f.dureeMois ? Number(f.dureeMois) : null, referenceContrat: f.referenceContrat || null }),
    onSuccess: () => { invalider(); onClose(); }, onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title={`Accepter la demande ${l.numero}`} onClose={onClose}>
      <form className="space-y-3 text-sm" onSubmit={(e) => { e.preventDefault(); setErr(""); if (!f.localId) return setErr("Aucun local libre de ce type : libérez ou créez un local."); m.mutate(); }}>
        <p><b>{occupantDe(l)}</b> demande : {l.typeLocal.libelle}{l.activite ? ` (${l.activite})` : ""}.</p>
        <QueryState isLoading={libres.isLoading} error={libres.error} onRetry={() => libres.refetch()} empty={choix.length === 0} emptyText={`Aucun ${l.typeLocal.libelle.toLowerCase()} libre dans cette gare.`}>
          <div><label className="label" htmlFor="ac-l">Local attribué</label>
            <select id="ac-l" className="input" value={f.localId} onChange={(e) => setF({ ...f, localId: e.target.value })}>
              {choix.map((x) => <option key={x.id} value={x.id}>{x.numero}{x.zone ? ` · zone ${x.zone}` : ""}{x.niveau ? ` · ${x.niveau}` : ""} · {ar(x.loyer)}{x.id === l.local?.id ? " (souhaité)" : ""}</option>)}
            </select>
          </div>
        </QueryState>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label" htmlFor="ac-d">Début</label><input id="ac-d" type="date" className="input" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} required /></div>
          <div><label className="label" htmlFor="ac-u">Durée</label><select id="ac-u" className="input" value={f.dureeMois} onChange={(e) => setF({ ...f, dureeMois: e.target.value, dateFin: "" })}><option value="">Sans terme fixé</option>{DUREES.map((d) => <option key={d} value={d}>{libelleDuree(d)}</option>)}</select></div>
          <div><label className="label" htmlFor="ac-y">Loyer (Ar / mois)</label><input id="ac-y" type="number" min={0} className="input" placeholder={local ? String(local.loyer) : ""} value={f.loyerMensuel} onChange={(e) => setF({ ...f, loyerMensuel: e.target.value })} /></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="ac-r">Référence du contrat</label><input id="ac-r" className="input" placeholder="GRV/COM/…" value={f.referenceContrat} onChange={(e) => setF({ ...f, referenceContrat: e.target.value })} /></div>
          <div><label className="label" htmlFor="ac-n">Note</label><input id="ac-n" className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
        </div>
        {l.dureeMois && <p className="text-xs text-neutral-500">Durée demandée : {libelleDuree(l.dureeMois)}. Fin calculée d'après la durée ; le contrat signé se dépose ensuite dans la fiche de la location.</p>}
        <p className="text-xs text-neutral-500">Le local devient le point de vente de {occupantDe(l)}.</p>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={m.isPending || choix.length === 0}>Accepter et attribuer</button></div>
      </form>
    </Modal>
  );
}

function Refuser({ location: l, onClose }: { location: Location; onClose: () => void }) {
  const invalider = useInvalider();
  const [motif, setMotif] = useState("");
  const [err, setErr] = useState("");
  const m = useMutation({ mutationFn: () => post(`locaux/locations/${l.id}/refuser`, { motif }), onSuccess: () => { invalider(); onClose(); }, onError: (e: Error) => setErr(e.message) });
  return (
    <Modal title={`Refuser la demande ${l.numero}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }}>
        <p className="text-sm">{occupantDe(l)} — {l.typeLocal.libelle}</p>
        <div><label className="label" htmlFor="rf-m">Motif du refus (visible par le demandeur)</label><textarea id="rf-m" className="input" rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} required minLength={3} /></div>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary bg-red-700 hover:bg-red-800" disabled={m.isPending}>Refuser</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Types et loyers                                                      */
/* ================================================================== */

function Types({ gare }: { gare: GareGeree }) {
  const q = useQuery({ queryKey: ["locaux", "types", gare.id], queryFn: () => api<TypeLocal[]>(`locaux/types?gareId=${gare.id}`) });
  const [edit, setEdit] = useState<TypeLocal | "new" | null>(null);
  const [niveaux, setNiveaux] = useState(false);
  const total = (q.data ?? []).reduce((s, t) => s + (t.locaux ?? 0), 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-neutral-500">Loyers mensuels par type de local{q.data?.some((t) => t.herite) ? " (définis par la gare qui gère celle-ci)" : ""}. Un local peut avoir son propre loyer.</p>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setNiveaux(true)}><Layers className="h-4 w-4" /> Niveaux ({gare.niveaux.length})</button>
          <button className="btn-primary" onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Type de local</button>
        </div>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun type de local : ajoutez les box, boutiques, restaurants…">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {q.data?.map((t) => (
            <article key={t.id} className={`rounded-xl p-4 ring-1 ring-neutral-200 ${t.actif ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="flex items-center gap-2 font-semibold"><span className="h-3 w-3 rounded-full" style={{ background: t.couleur }} />{t.libelle}</p>
                <span className="font-mono text-xs text-neutral-400">{t.code}</span>
              </div>
              <p className="mt-1 text-lg font-bold text-brand">{ar(t.loyerMensuel)} <span className="text-xs font-normal text-neutral-500">/ mois</span></p>
              {t.description && <p className="text-xs text-neutral-500">{t.description}</p>}
              <p className="mt-2 text-xs">{t.locaux ?? 0} local(aux) · {t.libres ?? 0} libre(s){total ? ` · ${Math.round(((t.locaux ?? 0) / total) * 100)} % du parc` : ""}</p>
              {t.modifiable && <button className="mt-2 text-sm font-semibold text-brand hover:underline" onClick={() => setEdit(t)}>Modifier</button>}
            </article>
          ))}
        </div>
      </QueryState>
      {edit && <TypeForm gare={gare} t={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
      {niveaux && <NiveauxForm gare={gare} onClose={() => setNiveaux(false)} />}
    </div>
  );
}

function TypeForm({ gare, t, onClose }: { gare: GareGeree; t: TypeLocal | null; onClose: () => void }) {
  const invalider = useInvalider();
  const [f, setF] = useState({ code: t?.code ?? "", libelle: t?.libelle ?? "", loyerMensuel: String(t?.loyerMensuel ?? ""), description: t?.description ?? "", couleur: t?.couleur ?? "#0f7a3a", ordre: String(t?.ordre ?? 0), actif: t?.actif ?? true });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => { const b = { ...f, gareId: gare.id, loyerMensuel: Number(f.loyerMensuel), ordre: Number(f.ordre), description: f.description || null }; return t ? put(`locaux/types/${t.id}`, b) : post("locaux/types", b); },
    onSuccess: () => { invalider(); onClose(); }, onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title={t ? `Modifier « ${t.libelle} »` : "Nouveau type de local"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="tl-c">Code</label><input id="tl-c" className="input" value={f.code} disabled={!!t} onChange={(e) => setF({ ...f, code: e.target.value })} required /></div>
          <div><label className="label" htmlFor="tl-l">Libellé</label><input id="tl-l" className="input" value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} required /></div>
          <div><label className="label" htmlFor="tl-y">Loyer mensuel (Ar)</label><input id="tl-y" type="number" min={0} className="input" value={f.loyerMensuel} onChange={(e) => setF({ ...f, loyerMensuel: e.target.value })} required /></div>
          <div><label className="label" htmlFor="tl-o">Ordre</label><input id="tl-o" type="number" min={0} className="input" value={f.ordre} onChange={(e) => setF({ ...f, ordre: e.target.value })} /></div>
          <div><label className="label" htmlFor="tl-k">Couleur</label><input id="tl-k" type="color" className="input h-10 p-1" value={f.couleur} onChange={(e) => setF({ ...f, couleur: e.target.value })} /></div>
          <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Proposé à la location</label>
        </div>
        <div><label className="label" htmlFor="tl-d">Description</label><input id="tl-d" className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={m.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

function NiveauxForm({ gare, onClose }: { gare: GareGeree; onClose: () => void }) {
  const invalider = useInvalider();
  const [texte, setTexte] = useState(gare.niveaux.join("\n"));
  const [err, setErr] = useState("");
  const m = useMutation({ mutationFn: () => put(`locaux/gares/${gare.id}/niveaux`, { niveaux: texte.split("\n").map((x) => x.trim()).filter(Boolean) }), onSuccess: () => { invalider(); onClose(); }, onError: (e: Error) => setErr(e.message) });
  return (
    <Modal title={`Niveaux — ${gare.nom}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }}>
        <label className="label" htmlFor="nv-t">Un niveau par ligne (rez-de-chaussée, niveau 1…)</label>
        <textarea id="nv-t" className="input" rows={5} value={texte} onChange={(e) => setTexte(e.target.value)} />
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={m.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Gares gérées                                                         */
/* ================================================================== */

function Gares({ gares, admin, gareId }: { gares: GareGeree[]; admin: boolean; gareId: string }) {
  const [, setParams] = useSearchParams();
  const [ajout, setAjout] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-neutral-500">La gare gère d'autres gares (en province), chacune avec ses propres locaux ; les types et loyers sont repris de la gare qui les gère.</p>
        <button className="btn-primary" onClick={() => setAjout(true)}><Plus className="h-4 w-4" /> Gare gérée</button>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {gares.map((g) => (
          <article key={g.id} className={`rounded-xl p-4 ring-1 ${g.id === gareId ? "ring-2 ring-brand" : "ring-neutral-200"}`}>
            <p className="font-semibold">{g.nom}</p>
            <p className="flex items-center gap-1 text-xs text-neutral-500"><MapPin className="h-3.5 w-3.5" aria-hidden /> {g.ville ?? "Ville à préciser"}{g.maisonMere ? ` · gérée par ${g.maisonMere.nom}` : ""}</p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
              <div><p className="text-base font-bold">{g.locaux}</p><p className="text-neutral-500">locaux</p></div>
              <div><p className="text-base font-bold">{g.occupes}</p><p className="text-neutral-500">occupés</p></div>
              <div><p className="text-base font-bold">{g.demandes}</p><p className="text-neutral-500">demandes</p></div>
            </div>
            <p className="mt-2 text-xs">Loyers : <b>{ar(g.loyersMensuels)}</b> / mois</p>
            {g.id !== gareId && <button className="mt-2 text-sm font-semibold text-brand hover:underline" onClick={() => setParams({ gare: g.id, onglet: "plan" }, { replace: true })}>Ouvrir le plan</button>}
          </article>
        ))}
      </div>
      {ajout && <AjoutGare admin={admin} gares={gares} onClose={() => setAjout(false)} />}
    </div>
  );
}

function AjoutGare({ admin, gares, onClose }: { admin: boolean; gares: GareGeree[]; onClose: () => void }) {
  const invalider = useInvalider();
  const [texte, setTexte] = useState("");
  const r = useDebounced(texte);
  const q = useQuery({ queryKey: ["locaux", "arrets-gares", r], queryFn: () => api<{ id: string; nom: string; adresse: string | null; city: { name: string } }[]>(`locaux/arrets-gares?q=${encodeURIComponent(r)}`) });
  const [f, setF] = useState({ arretId: "", nom: "", telephone: "", maisonMereId: gares[0]?.id ?? "" });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => post("locaux/gares", { arretId: f.arretId, nom: f.nom || null, telephone: f.telephone || null, ...(admin ? { maisonMereId: f.maisonMereId } : {}) }),
    onSuccess: () => { invalider(); onClose(); }, onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title="Ajouter une gare gérée" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); if (!f.arretId) return setErr("Choisissez la gare routière."); m.mutate(); }}>
        {admin && <div><label className="label" htmlFor="ag-m">Gérée par</label><select id="ag-m" className="input" value={f.maisonMereId} onChange={(e) => setF({ ...f, maisonMereId: e.target.value })}>{gares.map((g) => <option key={g.id} value={g.id}>{g.nom}</option>)}</select></div>}
        <div>
          <label className="label" htmlFor="ag-r">Gare routière du référentiel</label>
          <input id="ag-r" className="input" placeholder="Nom ou ville" value={texte} onChange={(e) => setTexte(e.target.value)} />
          <ul className="mt-1 max-h-48 overflow-y-auto rounded-lg ring-1 ring-neutral-200">
            {q.data?.map((a) => <li key={a.id}><button type="button" className={`w-full px-3 py-1.5 text-left text-sm hover:bg-neutral-50 ${f.arretId === a.id ? "bg-brand-soft font-semibold" : ""}`} onClick={() => setF({ ...f, arretId: a.id, nom: f.nom || a.nom })}>{a.nom} <span className="text-xs text-neutral-500">{a.city.name}</span></button></li>)}
            {q.data?.length === 0 && <li className="px-3 py-2 text-xs text-neutral-500">Aucune gare routière disponible.</li>}
          </ul>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="ag-n">Nom</label><input id="ag-n" className="input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></div>
          <div><label className="label" htmlFor="ag-t">Téléphone</label><input id="ag-t" className="input" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} /></div>
        </div>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={m.isPending}>Ajouter</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Réseau CPP                                                           */
/* ================================================================== */

interface PageReseau { total: number; page: number; taille: number; membres: number; lignes: PointReseau[] }

/** Points du réseau CPP : partenaires qui assurent les services de la gare (dépôt, traitement, remise des cartes). */
export function Reseau({ admin }: { admin: boolean }) {
  const qc = useQueryClient();
  const [tous, setTous] = useState(false);
  const [texte, setTexte] = useState("");
  const recherche = useDebounced(texte);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [tous, recherche]);
  const qs = new URLSearchParams({ page: String(page), taille: "20", ...(tous ? { tous: "1" } : {}), ...(recherche ? { q: recherche } : {}) });
  const q = useQuery({ queryKey: ["locaux", "reseau", qs.toString()], queryFn: () => api<PageReseau>(`locaux/reseau-cpp?${qs}`), placeholderData: (p) => p });
  const [err, setErr] = useState("");
  const basculer = useMutation({ mutationFn: (p: PointReseau) => put(`locaux/reseau-cpp/${p.id}`, { reseauCpp: !p.reseauCpp, reseauServices: p.reseauServices }), onSuccess: () => qc.invalidateQueries({ queryKey: ["locaux", "reseau"] }), onError: (e: Error) => setErr(e.message) });
  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 text-sm text-neutral-500"><Network className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Points de vente de partenaires qui acceptent de proposer les services de la gare : dépôt et traitement des demandes, remise des cartes CPP EPASS et des documents. {admin ? "Le super admin CPP définit le réseau." : "Réseau défini par CPP."}</p>
      <div className="flex flex-wrap gap-2">
        {admin && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={tous} onChange={(e) => setTous(e.target.checked)} /> Afficher tous les points de vente des partenaires (pour en ajouter)</label>}
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="Point de vente, ville ou partenaire" aria-label="Rechercher un point du réseau" value={texte} onChange={(e) => setTexte(e.target.value)} />
        </label>
      </div>
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.lignes.length === 0} emptyText="Aucun point du réseau CPP.">
        <p className="text-xs text-neutral-500">{q.data?.membres} point(s) dans le réseau CPP.</p>
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Point de vente</th><th>Partenaire</th><th>Ville</th><th>Services de la gare</th>{admin && <th />}</tr></thead>
            <tbody>
              {q.data?.lignes.map((p) => (
                <tr key={p.id} className={p.actif ? "" : "text-neutral-400"}>
                  <td className="min-w-[180px] whitespace-normal font-semibold">{p.nom}<span className="block text-xs font-normal text-neutral-500">{p.adresse}{p.horaires ? ` · ${p.horaires}` : ""}</span></td>
                  <td>{p.partenaire && <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.partenaire.couleur }} />{p.partenaire.nom}</span>}</td>
                  <td>{p.ville ?? "—"}</td>
                  <td className="max-w-[260px] whitespace-normal text-xs">{p.reseauCpp ? p.reseauServices ?? "Services de la gare" : <span className="text-neutral-400">Hors réseau</span>}</td>
                  {admin && <td className="text-right"><button className={p.reseauCpp ? "btn-ghost px-3 py-1 text-xs" : "btn-primary px-3 py-1 text-xs"} disabled={basculer.isPending} onClick={() => { setErr(""); basculer.mutate(p); }}>{p.reseauCpp ? "Retirer du réseau" : "Ajouter au réseau"}</button></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {q.data && q.data.total > q.data.taille && <Pager page={page} pageSize={q.data.taille} total={q.data.total} onPage={setPage} />}
      </QueryState>
    </div>
  );
}
