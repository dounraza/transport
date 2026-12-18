import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, Play } from "lucide-react";
import { api, post, put } from "../../api";
import { Modal, Pager, QueryState } from "../../components/ui";
import { isoDay } from "../planning/types";
import { ar, couleurStatut, dateHeure, MODES, nb, TYPE_TIERS, type Appel, type ModePaiement, type Synthese, type Tiers, type TypeTiers } from "./types";

/* ------------------------------------------------------------------ */
/* Indicateurs et graphique                                             */
/* ------------------------------------------------------------------ */

export function Kpi({ label, valeur, sous, ton }: { label: string; valeur: string; sous?: string; ton?: "ok" | "alerte" }) {
  return (
    <div className="card p-4">
      <p className="text-sm text-neutral-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${ton === "alerte" ? "text-brand" : ton === "ok" ? "text-green-700" : ""}`}>{valeur}</p>
      {sous && <p className="text-xs text-neutral-500">{sous}</p>}
    </div>
  );
}

/** Histogramme par jour (appels, erreurs en rouge) ; une barre = un jour, détail au survol. */
export function Histogramme({ jours, mesure }: { jours: Synthese["parJour"]; mesure: "appels" | "reservations" | "ca" }) {
  const max = Math.max(1, ...jours.map((j) => j[mesure]));
  const fmt = (n: number) => (mesure === "ca" ? ar(n) : nb(n));
  return (
    <div>
      <div className="flex h-40 items-end gap-[2px]" role="img" aria-label={`${mesure === "appels" ? "Appels" : mesure === "ca" ? "Ventes" : "Réservations"} par jour, maximum ${fmt(max)}`}>
        {jours.map((j) => {
          const h = (j[mesure] / max) * 100;
          const err = mesure === "appels" && j.appels ? (j.erreurs / j.appels) * h : 0;
          return (
            <div key={j.date} className="group relative flex h-full min-w-[3px] flex-1 flex-col justify-end" title={`${new Date(`${j.date}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" })} : ${fmt(j[mesure])}${mesure === "appels" ? ` (${nb(j.erreurs)} erreurs)` : ""}`}>
              <div className="w-full rounded-t bg-brand/70 group-hover:bg-brand" style={{ height: `${h - err}%` }} />
              {err > 0 && <div className="w-full bg-red-700" style={{ height: `${err}%` }} />}
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-neutral-500">
        <span>{jours[0] && new Date(`${jours[0].date}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" })}</span>
        <span>max {fmt(max)}</span>
        <span>{jours.at(-1) && new Date(`${jours.at(-1)!.date}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" })}</span>
      </div>
    </div>
  );
}

/** Choix de période : mois en cours, 30 derniers jours, mois précédent ou dates libres. */
export function usePeriode() {
  const [p, setP] = useState(() => {
    const d = new Date();
    return { du: `${d.toISOString().slice(0, 7)}-01`, au: isoDay(d) };
  });
  return [p, setP] as const;
}

export function ChoixPeriode({ p, setP }: { p: { du: string; au: string }; setP: (p: { du: string; au: string }) => void }) {
  const d = new Date();
  const raccourcis: [string, { du: string; au: string }][] = [
    ["Mois en cours", { du: `${d.toISOString().slice(0, 7)}-01`, au: isoDay(d) }],
    ["30 jours", { du: isoDay(new Date(Date.now() - 29 * 86400000)), au: isoDay(d) }],
    ["Mois précédent", { du: isoDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1))), au: isoDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0))) }],
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {raccourcis.map(([l, v]) => (
        <button key={l} className={p.du === v.du && p.au === v.au ? "btn-primary px-3 py-1.5" : "btn-ghost px-3 py-1.5"} onClick={() => setP(v)}>{l}</button>
      ))}
      <label className="flex items-center gap-1 text-sm">Du <input type="date" className="input w-auto py-1.5" value={p.du} max={p.au} onChange={(e) => e.target.value && setP({ ...p, du: e.target.value })} /></label>
      <label className="flex items-center gap-1 text-sm">au <input type="date" className="input w-auto py-1.5" value={p.au} min={p.du} onChange={(e) => e.target.value && setP({ ...p, au: e.target.value })} /></label>
    </div>
  );
}

/** Rapport d'une période : indicateurs, évolution, routes, statuts, tiers et coopératives. */
export function SyntheseVue({ clientId }: { clientId?: string }) {
  const [p, setP] = usePeriode();
  const [mesure, setMesure] = useState<"appels" | "reservations" | "ca">("appels");
  const qs = new URLSearchParams({ du: p.du, au: p.au, ...(clientId ? { clientId } : {}) });
  const q = useQuery({ queryKey: ["api-gestion", "synthese", clientId ?? "", p.du, p.au], queryFn: () => api<Synthese>(`admin/api/synthese?${qs}`), placeholderData: (x) => x });
  const s = q.data;
  return (
    <div className="space-y-4">
      <ChoixPeriode p={p} setP={setP} />
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {s && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {!clientId && <Kpi label="Tiers actifs" valeur={`${nb(s.totaux.tiersActifs)} / ${nb(s.totaux.tiers)}`} sous={`${nb(s.totaux.tiersUtilisateurs)} ont appelé l'API`} />}
              <Kpi label="Appels" valeur={nb(s.totaux.appels)} sous={`temps moyen ${nb(s.totaux.dureeMoyenneMs)} ms`} />
              <Kpi label="Taux d'erreur" valeur={`${s.totaux.tauxErreur.toLocaleString("fr-FR")} %`} sous={`${nb(s.totaux.erreurs)} réponses en erreur`} ton={s.totaux.tauxErreur > 10 ? "alerte" : undefined} />
              <Kpi label="Réservations" valeur={nb(s.totaux.reservations)} sous={`${nb(s.totaux.passagers)} passagers · ${nb(s.totaux.annulees)} annulées`} />
              <Kpi label="Ventes via l'API" valeur={ar(s.totaux.ca)} sous={`encaissé ${ar(s.totaux.encaisse)}`} />
              <Kpi label="Conversion" valeur={`${s.totaux.conversion.toLocaleString("fr-FR")} %`} sous="réservations / appels" />
              <Kpi label="Coût potentiel facturable" valeur={ar(s.totaux.coutPotentiel)} sous="selon la tarification des tiers" ton="ok" />
            </div>

            <section className="card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Évolution par jour</h3>
                <div className="flex gap-1" role="group" aria-label="Mesure">
                  {([["appels", "Appels"], ["reservations", "Réservations"], ["ca", "Ventes"]] as const).map(([k, l]) => (
                    <button key={k} aria-pressed={mesure === k} className={mesure === k ? "btn-primary px-3 py-1" : "btn-ghost px-3 py-1"} onClick={() => setMesure(k)}>{l}</button>
                  ))}
                </div>
              </div>
              <Histogramme jours={s.parJour} mesure={mesure} />
              {mesure === "appels" && <p className="mt-2 text-xs text-neutral-500"><span className="mr-1 inline-block h-2 w-3 bg-red-700 align-middle" /> part des réponses en erreur</p>}
            </section>

            <div className="grid gap-4 xl:grid-cols-2">
              {!clientId && (
                <section className="card">
                  <h3 className="border-b border-neutral-100 px-5 py-3 font-semibold">Par tiers</h3>
                  <div className="overflow-x-auto">
                    <table className="table-base">
                      <thead><tr><th>Tiers</th><th className="text-right">Appels</th><th className="text-right">Erreurs</th><th className="text-right">Réserv.</th><th className="text-right">Ventes</th><th className="text-right">Coût</th></tr></thead>
                      <tbody>
                        {s.parTiers.map((t) => (
                          <tr key={t.id}>
                            <td><Link className="font-semibold text-brand hover:underline" to={`/admin/api/tiers/${t.id}`}>{t.nom}</Link>{!t.actif && <span className="ml-1 text-xs text-neutral-500">(suspendu)</span>}</td>
                            <td className="text-right">{nb(t.appels)}</td>
                            <td className="text-right">{nb(t.erreurs)}</td>
                            <td className="text-right">{nb(t.reservations)}</td>
                            <td className="text-right">{ar(t.ca)}</td>
                            <td className="text-right font-semibold">{ar(t.cout)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
              <section className="card">
                <h3 className="border-b border-neutral-100 px-5 py-3 font-semibold">Par point d'accès</h3>
                {s.parRoute.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucun appel sur la période.</p> : (
                  <div className="overflow-x-auto">
                    <table className="table-base">
                      <thead><tr><th>Route</th><th className="text-right">Appels</th><th className="text-right">Erreurs</th><th className="text-right">Temps moyen</th></tr></thead>
                      <tbody>
                        {s.parRoute.map((r) => (
                          <tr key={r.route}><td className="font-mono text-xs">{r.route}</td><td className="text-right">{nb(r.appels)}</td><td className={`text-right ${r.erreurs ? "text-brand" : ""}`}>{nb(r.erreurs)}</td><td className="text-right">{nb(r.dureeMoyenneMs)} ms</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
              <section className="card">
                <h3 className="border-b border-neutral-100 px-5 py-3 font-semibold">Codes de réponse</h3>
                {s.parStatut.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucun appel sur la période.</p> : (
                  <ul className="divide-y divide-neutral-100 text-sm">
                    {s.parStatut.map((x) => (
                      <li key={x.statut} className="flex items-center justify-between px-5 py-2"><span className={`font-mono font-semibold ${couleurStatut(x.statut)}`}>HTTP {x.statut}</span><span>{nb(x.appels)} <span className="text-neutral-500">({Math.round((x.appels / Math.max(1, s.totaux.appels)) * 100)} %)</span></span></li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="card">
                <h3 className="border-b border-neutral-100 px-5 py-3 font-semibold">Ventes par coopérative</h3>
                {s.parCooperative.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucune réservation sur la période.</p> : (
                  <ul className="divide-y divide-neutral-100 text-sm">
                    {s.parCooperative.map((c) => <li key={c.cooperative} className="flex justify-between px-5 py-2"><span>{c.cooperative}</span><span>{nb(c.reservations)} · <b>{ar(c.ca)}</b></span></li>)}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </QueryState>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Journal des appels                                                   */
/* ------------------------------------------------------------------ */

export function JournalVue({ clientId }: { clientId?: string }) {
  const [f, setF] = useState({ clientId: clientId ?? "", resultat: "", route: "" });
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [f]);
  const tiers = useQuery({ queryKey: ["api-clients"], queryFn: () => api<Tiers[]>("admin/api-clients"), enabled: !clientId });
  const qs = new URLSearchParams({ page: String(page), taille: "50", ...(f.clientId ? { clientId: f.clientId } : {}), ...(f.resultat ? { resultat: f.resultat } : {}), ...(f.route ? { route: f.route } : {}) });
  const q = useQuery({ queryKey: ["api-gestion", "journal", qs.toString()], queryFn: () => api<{ total: number; page: number; taille: number; items: Appel[] }>(`admin/api/journal?${qs}`), placeholderData: (x) => x });
  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 p-3">
        {!clientId && (
          <select className="input w-auto" aria-label="Tiers" value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })}>
            <option value="">Tous les tiers</option>
            {tiers.data?.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
          </select>
        )}
        <select className="input w-auto" aria-label="Résultat" value={f.resultat} onChange={(e) => setF({ ...f, resultat: e.target.value })}>
          <option value="">Tous les résultats</option>
          <option value="succes">Succès (2xx-3xx)</option>
          <option value="erreur">Erreurs (4xx-5xx)</option>
        </select>
        <input className="input w-auto" placeholder="Route (ex. reservations)" aria-label="Route" value={f.route} onChange={(e) => setF({ ...f, route: e.target.value })} />
        <span className="text-xs text-neutral-500">30 derniers jours</span>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.items.length === 0} emptyText="Aucun appel enregistré.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Date</th>{!clientId && <th>Tiers</th>}<th>Requête</th><th>Réponse</th><th className="text-right">Durée</th><th>IP</th><th>Message</th></tr></thead>
            <tbody>
              {q.data?.items.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap text-xs">{dateHeure(a.date)}</td>
                  {!clientId && <td className="text-sm"><Link className="text-brand hover:underline" to={`/admin/api/tiers/${a.client.id}`}>{a.client.nom}</Link></td>}
                  <td className="font-mono text-xs">{a.methode} {a.route}</td>
                  <td className={`font-mono text-sm font-semibold ${couleurStatut(a.statut)}`}>{a.statut}</td>
                  <td className="text-right text-xs">{nb(a.dureeMs)} ms</td>
                  <td className="font-mono text-xs">{a.ip ?? "—"}</td>
                  <td className="max-w-[320px] text-xs text-neutral-600">{a.erreur ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {q.data && <Pager page={q.data.page} pageSize={q.data.taille} total={q.data.total} onPage={setPage} />}
      </QueryState>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Formulaire d'un tiers                                                */
/* ------------------------------------------------------------------ */

const champsVides = { nom: "", type: "SITE_WEB" as TypeTiers, contactNom: "", contactEmail: "", contactTelephone: "", siteUrl: "", notes: "", cooperativeIds: [] as string[], actif: true, quotaJour: "", limiteMinute: "120", ipAutorisees: "", modesPaiement: [] as ModePaiement[], forfaitMensuel: "0", appelsInclus: "0", prixMilleAppels: "0", prixReservation: "0", commissionPct: "0" };

export function TiersForm({ t, onClose, onCle }: { t: Tiers | null; onClose: () => void; onCle?: (x: { nom: string; cle: string }) => void }) {
  const qc = useQueryClient();
  const coops = useQuery({ queryKey: ["coop-v2", "cooperatives"], queryFn: () => api<{ id: string; name: string }[]>("coop-v2/cooperatives") });
  const [f, setF] = useState(() =>
    t
      ? { ...champsVides, ...t, contactNom: t.contactNom ?? "", contactEmail: t.contactEmail ?? "", contactTelephone: t.contactTelephone ?? "", siteUrl: t.siteUrl ?? "", notes: t.notes ?? "", quotaJour: t.quotaJour ? String(t.quotaJour) : "", limiteMinute: String(t.limiteMinute), ipAutorisees: t.ipAutorisees.join(", "), forfaitMensuel: String(t.forfaitMensuel), appelsInclus: String(t.appelsInclus), prixMilleAppels: String(t.prixMilleAppels), prixReservation: String(t.prixReservation), commissionPct: String(t.commissionPct) }
      : champsVides,
  );
  const [filtre, setFiltre] = useState("");
  // coopératives déjà autorisées en tête de liste
  const initiales = useMemo(() => new Set(t?.cooperativeIds ?? []), [t]);
  const visibles = useMemo(
    () => (coops.data ?? []).filter((c) => c.name.toLowerCase().includes(filtre.toLowerCase())).sort((a, b) => Number(initiales.has(b.id)) - Number(initiales.has(a.id))),
    [coops.data, filtre, initiales],
  );
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, ipAutorisees: f.ipAutorisees.split(/[\s,;]+/).filter(Boolean), quotaJour: f.quotaJour || null, motifSuspension: t?.motifSuspension ?? null };
      return t ? put<Tiers>(`admin/api-clients/${t.id}`, body) : post<Tiers & { cle: string }>("admin/api-clients", body);
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["api-clients"] });
      qc.invalidateQueries({ queryKey: ["api-client"] });
      qc.invalidateQueries({ queryKey: ["api-gestion"] });
      onClose();
      if ("cle" in r && r.cle && onCle) onCle({ nom: r.nom, cle: r.cle as string });
    },
  });
  const num = (k: keyof typeof f, label: string, aide?: string, step = "1") => (
    <label className="block text-sm">{label}<input type="number" min="0" step={step} className="input" value={f[k] as string} onChange={set(k)} />{aide && <span className="text-xs text-neutral-500">{aide}</span>}</label>
  );
  return (
    <Modal title={t ? `Modifier « ${t.nom} »` : "Nouveau tiers"} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">Fiche du tiers</legend>
          <label className="block text-sm">Nom<input className="input" required value={f.nom} onChange={set("nom")} /></label>
          <label className="block text-sm">Type<select className="input" value={f.type} onChange={set("type")}>{Object.entries(TYPE_TIERS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="block text-sm">Contact<input className="input" value={f.contactNom} onChange={set("contactNom")} /></label>
          <label className="block text-sm">Email du contact<input type="email" className="input" value={f.contactEmail} onChange={set("contactEmail")} /></label>
          <label className="block text-sm">Téléphone<input className="input" value={f.contactTelephone} onChange={set("contactTelephone")} placeholder="+261 34 …" /></label>
          <label className="block text-sm">Site<input className="input" value={f.siteUrl} onChange={set("siteUrl")} placeholder="https://…" /></label>
          <label className="block text-sm sm:col-span-2">Notes internes<textarea className="input" rows={2} value={f.notes} onChange={set("notes")} /></label>
        </fieldset>

        <fieldset className="rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Coopératives accessibles ({f.cooperativeIds.length ? `${f.cooperativeIds.length} choisie(s)` : "toutes"})</legend>
          <input className="input mb-2" placeholder="Filtrer les coopératives" aria-label="Filtrer les coopératives" value={filtre} onChange={(e) => setFiltre(e.target.value)} />
          <div className="max-h-40 space-y-1 overflow-y-auto">
            {visibles.map((x) => (
              <label key={x.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.cooperativeIds.includes(x.id)} onChange={(e) => setF({ ...f, cooperativeIds: e.target.checked ? [...f.cooperativeIds, x.id] : f.cooperativeIds.filter((y) => y !== x.id) })} /> {x.name}</label>
            ))}
          </div>
        </fieldset>

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">Limites d'usage</legend>
          {num("limiteMinute", "Appels par minute")}
          <label className="block text-sm">Quota par jour<input type="number" min="1" className="input" value={f.quotaJour} onChange={set("quotaJour")} placeholder="illimité" /></label>
          <label className="block text-sm sm:col-span-2">Adresses IP autorisées<input className="input font-mono" value={f.ipAutorisees} onChange={set("ipAutorisees")} placeholder="toutes (sinon : 41.188.1.10, 41.188.1.11)" /></label>
          <div className="sm:col-span-2">
            <p className="text-sm">Modes de paiement autorisés <span className="text-xs text-neutral-500">(aucun coché = ceux de la coopérative)</span></p>
            <div className="mt-1 flex flex-wrap gap-3">
              {(Object.keys(MODES) as ModePaiement[]).map((m) => (
                <label key={m} className="flex items-center gap-1.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.modesPaiement.includes(m)} onChange={(e) => setF({ ...f, modesPaiement: e.target.checked ? [...f.modesPaiement, m] : f.modesPaiement.filter((x) => x !== m) })} /> {MODES[m]}</label>
              ))}
            </div>
          </div>
        </fieldset>

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">Tarification (Ar)</legend>
          {num("forfaitMensuel", "Forfait mensuel")}
          {num("appelsInclus", "Appels inclus par mois")}
          {num("prixMilleAppels", "Prix pour 1 000 appels au-delà")}
          {num("prixReservation", "Prix par réservation confirmée")}
          {num("commissionPct", "Commission (% des ventes)", undefined, "0.1")}
          <p className="self-end text-xs text-neutral-500">Tout à 0 : accès gratuit.</p>
        </fieldset>

        {save.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{(save.error as Error).message}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

export function AfficherCle({ nom, cle, onClose }: { nom: string; cle: string; onClose: () => void }) {
  const [copie, setCopie] = useState(false);
  return (
    <Modal title={`Clé d'API — ${nom}`} onClose={onClose}>
      <p className="mb-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800"><KeyRound className="h-4 w-4 shrink-0" /> Copiez cette clé maintenant et transmettez-la de façon sûre : elle ne sera plus jamais affichée.</p>
      <p className="break-all rounded-lg bg-neutral-900 p-3 font-mono text-xs text-neutral-100">{cle}</p>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(cle).then(() => setCopie(true), () => setCopie(false))}><Copy className="h-4 w-4" /> {copie ? "Copiée" : "Copier"}</button>
        <button className="btn-primary" onClick={onClose}>J'ai copié la clé</button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Documentation et console de test                                     */
/* ------------------------------------------------------------------ */

export const DOC = `En-tête obligatoire : X-API-Key: cpp_xxxxxxxx_…
Base : /api/public/v1   ·   JSON   ·   erreurs : { "error": "message" }

GET  /moi                                 tiers, coopératives, limites, appels du jour
GET  /villes                              villes desservies (code, nom, région)
GET  /trajets?depart=TNR                  destinations au départ d'une ville
GET  /cooperatives                        cooperatives actives de type taxi-brousse accessibles
GET  /cooperatives/{cooperativeId}/lignes lignes taxi-brousse actives d'une cooperative
GET  /chauffeurs?type=CHAUFFEUR|RECEVEUR   chauffeurs ou receveurs accessibles
GET  /vehicules                            véhicules accessibles
GET  /disponibilites?depart=TNR&arrivee=WFI&date=AAAA-MM-JJ
     [&places=2&clim=1&classe=ECONOMIQUE|STANDARD|VIP&confortPlus=1]
GET  /departs/{departureId}/plan          sièges libres, tarifs, options, arrêts, modes de paiement
POST /reservations
     { "departureId": "…",
       "client": { "nom": "…", "telephone": "+261 34 …", "email": "…" },
       "passagers": [{ "siege": 3, "nom": "…", "tarif": "STANDARD" | "ENFANT" }],
       "options": [{ "optionId": "…", "quantite": 1 }],
       "modeReglement": "PAIEMENT_DIFFERE" | "MOBILE_MONEY" | …,
       "reference": "réf. du paiement (facultatif)" }
GET  /reservations[?du=&au=&statut=CONFIRMEE|ANNULEE&page=&taille=]
GET  /reservations/{numero}
POST /reservations/{numero}/paiement      { "reference": "MVOLA-…" }
POST /reservations/{numero}/annuler       { "motif": "…" }

Codes : 400 données invalides · 401 clé invalide · 403 clé suspendue ou IP refusée
        404 introuvable · 409 siège déjà pris / départ fermé · 429 limite atteinte
En-têtes de réponse : X-RateLimit-Limit, X-RateLimit-Remaining, X-Quota-Restant`;

/** Console de test : appelle l'API publique avec une clé saisie, comme le ferait le site tiers. */
export function Console() {
  const [cle, setCle] = useState("");
  const [route, setRoute] = useState<"moi" | "cooperatives" | "lignes" | "villes" | "trajets" | "disponibilites" | "chauffeurs" | "vehicules" | "reservations">("disponibilites");
  const [req, setReq] = useState({ depart: "TNR", arrivee: "WFI", date: isoDay(new Date(Date.now() + 2 * 86400000)), cooperativeId: "", typeChauffeur: "CHAUFFEUR", page: 1, taille: 20 });
  const coops = useQuery({ queryKey: ["api-console-cooperatives"], queryFn: () => api<{ id: string; name: string }[]>("coop-v2/cooperatives"), staleTime: Infinity });
  const [res, setRes] = useState<{ status: number; ms: number; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const url = () => {
    if (route === "trajets") return `trajets?depart=${encodeURIComponent(req.depart)}`;
    if (route === "disponibilites") return `disponibilites?depart=${encodeURIComponent(req.depart)}&arrivee=${encodeURIComponent(req.arrivee)}&date=${req.date}`;
    if (route === "lignes") return `cooperatives/${encodeURIComponent(req.cooperativeId)}/lignes`;
    if (route === "chauffeurs") return `chauffeurs?type=${req.typeChauffeur}${req.cooperativeId ? `&cooperativeId=${encodeURIComponent(req.cooperativeId)}` : ""}&page=${req.page}&taille=${req.taille}`;
    if (route === "vehicules") return `vehicules${req.cooperativeId ? `?cooperativeId=${encodeURIComponent(req.cooperativeId)}&page=${req.page}&taille=${req.taille}` : `?page=${req.page}&taille=${req.taille}`}`;
    return route;
  };
  async function tester() {
    setBusy(true);
    const t = performance.now();
    try {
      const r = await fetch(`/api/public/v1/${url()}`, { headers: { "X-API-Key": cle.trim() }, credentials: "omit" });
      const body = await r.text();
      let pretty = body;
      try { pretty = JSON.stringify(JSON.parse(body), null, 2); } catch { /* texte brut */ }
      setRes({ status: r.status, ms: Math.round(performance.now() - t), body: pretty });
    } catch (e) {
      setRes({ status: 0, ms: 0, body: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card p-5">
      <h3 className="mb-2 font-semibold">Console de test</h3>
      <p className="mb-2 text-xs text-neutral-500">Les appels de la console sont journalisés et comptés comme ceux du tiers.</p>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); tester(); }}>
        <input className="input font-mono text-xs" placeholder="X-API-Key : cpp_…" aria-label="Clé d'API" value={cle} onChange={(e) => setCle(e.target.value)} required />
        <select className="input" aria-label="Point d'accès" value={route} onChange={(e) => setRoute(e.target.value as typeof route)}>
          <option value="moi">GET /moi</option>
          <option value="cooperatives">GET /cooperatives</option>
          <option value="lignes">GET /cooperatives/&#123;id&#125;/lignes</option>
          <option value="villes">GET /villes</option>
          <option value="trajets">GET /trajets</option>
          <option value="disponibilites">GET /disponibilites</option>
          <option value="chauffeurs">GET /chauffeurs</option>
          <option value="vehicules">GET /vehicules</option>
          <option value="reservations">GET /reservations</option>
        </select>
        {(route === "trajets" || route === "disponibilites") && (
          <div className="grid grid-cols-3 gap-2">
            <input className="input" aria-label="Ville de départ (code)" value={req.depart} onChange={(e) => setReq({ ...req, depart: e.target.value })} />
            {route === "disponibilites" && <input className="input" aria-label="Ville d'arrivée (code)" value={req.arrivee} onChange={(e) => setReq({ ...req, arrivee: e.target.value })} />}
            {route === "disponibilites" && <input type="date" className="input" aria-label="Date" value={req.date} onChange={(e) => setReq({ ...req, date: e.target.value })} />}
          </div>
        )}
        {route === "lignes" && <input className="input font-mono text-xs" aria-label="Identifiant de la coopérative" placeholder="ID de la coopérative" value={req.cooperativeId} onChange={(e) => setReq({ ...req, cooperativeId: e.target.value })} required />}
        {(route === "chauffeurs" || route === "vehicules") && (
          <div className="grid grid-cols-3 gap-2">
            {route === "chauffeurs" && <label className="text-xs text-neutral-500">Type de personne<select className="input mt-1" aria-label="Type de personne" value={req.typeChauffeur} onChange={(e) => setReq({ ...req, typeChauffeur: e.target.value })}><option value="CHAUFFEUR">Chauffeurs</option><option value="RECEVEUR">Receveurs</option></select></label>}
            <label className="text-xs text-neutral-500">Coopérative<select className="input mt-1" aria-label="Coopérative" value={req.cooperativeId} onChange={(e) => setReq({ ...req, cooperativeId: e.target.value, page: 1 })}>
              <option value="">Toutes les coopératives</option>
              {coops.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
            <label className="text-xs text-neutral-500">Numéro de page<input type="number" min={1} className="input mt-1" aria-label="Page" value={req.page} onChange={(e) => setReq({ ...req, page: Math.max(1, Number(e.target.value) || 1) })} /></label>
            <label className="text-xs text-neutral-500">Éléments par page<input type="number" min={1} max={100} className="input mt-1" aria-label="Taille de page" value={req.taille} onChange={(e) => setReq({ ...req, taille: Math.min(100, Math.max(1, Number(e.target.value) || 1)), page: 1 })} /></label>
          </div>
        )}
        <button className="btn-primary w-full" disabled={busy}><Play className="h-4 w-4" /> Envoyer GET /{url().split("?")[0]}</button>
      </form>
      {res && (
        <div className="mt-3">
          <p className={`text-sm font-semibold ${couleurStatut(res.status)}`}>HTTP {res.status} · {res.ms} ms</p>
          <pre className="mt-1 max-h-72 overflow-auto rounded-lg bg-neutral-900 p-3 text-[11px] text-neutral-100">{res.body}</pre>
        </div>
      )}
    </section>
  );
}
