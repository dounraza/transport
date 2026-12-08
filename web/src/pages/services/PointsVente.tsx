import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, CreditCard, MapPin, Phone, Plus, Search, Store } from "lucide-react";
import { api, post, put } from "../../api";
import { Badge, Modal, QueryState, useDebounced } from "../../components/ui";
import { Carte } from "../reseau/Carte";
import { modePaiementLabel, PAIEMENT, STATUT, ar, fmtDate, type Demande, type Partenaire, type PointVente } from "./types";

/**
 * Points de vente d'un partenaire : lieux où payer ou traiter les dossiers (TPE CPP PAY),
 * boutique CPP PAY, groupe Adelya (fidélité) et carte CPP EPASS obligatoire ou non.
 */
export function PointsVenteView({ p, canEdit }: { p: Partenaire; canEdit: boolean }) {
  // Filtre par ville et recherche (côté serveur)
  const [ville, setVille] = useState("");
  const [texte, setTexte] = useState("");
  const recherche = useDebounced(texte);
  const params = new URLSearchParams({ ...(ville ? { ville } : {}), ...(recherche ? { q: recherche } : {}) });
  const q = useQuery({ queryKey: ["services", "points-vente", p.id, params.toString()], queryFn: () => api<PointVente[]>(`services/partenaires/${p.id}/points-vente?${params}`), placeholderData: (prev) => prev });
  const villes = useQuery({ queryKey: ["services", "points-vente", p.id, "villes"], queryFn: () => api<{ ville: string | null; nombre: number }[]>(`services/partenaires/${p.id}/points-vente/villes`) });
  const total = (villes.data ?? []).reduce((s, v) => s + v.nombre, 0);
  const [edit, setEdit] = useState<PointVente | "new" | null>(null);
  const [dossiers, setDossiers] = useState<PointVente | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const items = q.data ?? [];
  return (
    <div className="space-y-4">
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
          <div>
            <h2 className="font-semibold">Points de vente</h2>
            <p className="text-xs text-neutral-500">Lieux où régler ou traiter les dossiers du service ; la carte CPP EPASS peut y être exigée.</p>
          </div>
          {canEdit && <button className="btn-primary" onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Nouveau point de vente</button>}
        </div>
        {total > 1 && (
          <div className="flex flex-wrap gap-2 border-b border-neutral-100 px-5 py-3">
            <select className="input w-auto" aria-label="Filtrer par ville" value={ville} onChange={(e) => { setVille(e.target.value); setSel(null); }}>
              <option value="">Toutes les villes ({total})</option>
              {villes.data?.map((v) => <option key={v.ville ?? "__aucune__"} value={v.ville ?? "__aucune__"}>{v.ville ?? "Ville non renseignée"} ({v.nombre})</option>)}
            </select>
            <label className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
              <input className="input pl-9" placeholder="Nom ou adresse" aria-label="Rechercher un point de vente" value={texte} onChange={(e) => setTexte(e.target.value)} />
            </label>
          </div>
        )}
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={items.length === 0} emptyText={ville || recherche ? "Aucun point de vente pour ce filtre." : "Aucun point de vente déclaré."}>
          <div className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <ul className="space-y-3">
              {items.map((x) => (
                <li key={x.id}>
                  <div role="button" tabIndex={0} onClick={() => setSel(x.id)} onKeyDown={(e) => e.key === "Enter" && setSel(x.id)} className={`rounded-xl p-4 ring-1 transition ${sel === x.id ? "ring-2 ring-brand" : "ring-neutral-200 hover:ring-brand/40"} ${x.actif ? "" : "opacity-60"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="flex items-center gap-2 font-semibold"><Store className="h-4 w-4 text-neutral-400" aria-hidden /> {x.nom}</p>
                      <div className="flex flex-wrap gap-1">
                        {x.lieu === "LOCAL" && <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/20">Local en gare</Badge>}
                        {x.lieu === "GARE" && <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/20">En gare</Badge>}
                        {x.lieu === "RESEAU_CPP" && <Badge className="bg-violet-50 text-violet-700 ring-violet-600/20">Réseau CPP (hébergé)</Badge>}
                        {x.reseauCpp && <Badge className="bg-violet-50 text-violet-700 ring-violet-600/20">Point du réseau CPP</Badge>}
                        {x.tpeCppPay && <Badge className="bg-blue-50 text-blue-700 ring-blue-600/20">TPE CPP PAY</Badge>}
                        {x.epassObligatoire ? <Badge className="bg-brand-soft text-brand-dark ring-brand/20"><CreditCard className="mr-1 h-3 w-3" aria-hidden /> EPASS obligatoire</Badge> : <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-400/20">EPASS facultative</Badge>}
                        {!x.actif && <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactif</Badge>}
                      </div>
                    </div>
                    <div className="mt-2 space-y-0.5 text-xs text-neutral-600">
                      {(x.adresse || x.ville) && <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" aria-hidden /> {[x.adresse, x.ville && !x.adresse?.includes(x.ville) ? x.ville : null].filter(Boolean).join(", ")}</p>}
                      {x.horaires && <p className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" aria-hidden /> {x.horaires}</p>}
                      {x.telephone && <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" aria-hidden /> {x.telephone}</p>}
                      {(x.boutiqueCppPay || x.groupeAdelya || x.tpeNumero) && (
                        <p className="text-neutral-500">
                          {[x.boutiqueCppPay && `Boutique CPP PAY : ${x.boutiqueCppPay}`, x.tpeNumero && `TPE n° ${x.tpeNumero}`, x.groupeAdelya && `Groupe Adelya : ${x.groupeAdelya}`].filter(Boolean).join(" · ")}
                        </p>
                      )}
                      <p className="text-neutral-500">Opérations : {x.operations.map((o) => o.libelle).join(", ") || "aucune"}</p>
                    </div>
                    {canEdit && (
                      <div className="mt-2 flex gap-3 text-sm">
                        <button className="font-semibold text-brand hover:underline" onClick={(e) => { e.stopPropagation(); setEdit(x); }}>Modifier</button>
                        <button className="font-semibold text-brand hover:underline" onClick={(e) => { e.stopPropagation(); setDossiers(x); }}>Dossiers du point</button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="lg:sticky lg:top-4 lg:self-start">
              <Carte points={items.map((x) => ({ id: x.id, lat: x.lat, lng: x.lng, label: x.nom, color: x.id === sel ? "#111827" : p.couleur, big: x.id === sel }))} height={420} />
            </div>
          </div>
        </QueryState>
      </section>
      {edit && <PointVenteForm p={p} pv={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
      {dossiers && <DossiersPoint pv={dossiers} onClose={() => setDossiers(null)} />}
    </div>
  );
}

interface Lieux { gares: { id: string; nom: string; ville: string | null }[]; reseau: { id: string; nom: string; partenaire: string | null; ville: string | null }[] }

function PointVenteForm({ p, pv, onClose }: { p: Partenaire; pv: PointVente | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    nom: pv?.nom ?? "", adresse: pv?.adresse ?? "", ville: pv?.ville ?? "", horaires: pv?.horaires ?? "", telephone: pv?.telephone ?? "",
    lat: pv?.lat ?? null as number | null, lng: pv?.lng ?? null as number | null,
    tpeCppPay: pv?.tpeCppPay ?? false, tpeNumero: pv?.tpeNumero ?? "", boutiqueCppPay: pv?.boutiqueCppPay ?? "", groupeAdelya: pv?.groupeAdelya ?? p.code,
    epassObligatoire: pv?.epassObligatoire ?? false, actif: pv?.actif ?? true, operationIds: pv?.operations.map((o) => o.id) ?? ([] as string[]),
    lieu: (pv?.lieu === "LOCAL" ? "LOCAL" : pv?.lieu ?? "LIBRE") as "LIBRE" | "GARE" | "RESEAU_CPP" | "LOCAL", gareId: pv?.gareId ?? "", hoteId: pv?.hoteId ?? "",
  });
  const lieux = useQuery({ queryKey: ["locaux", "lieux"], queryFn: () => api<Lieux>("locaux/lieux") });
  const situe = f.lieu === "GARE" || f.lieu === "RESEAU_CPP";
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => {
      const n = (v: string) => v.trim() || null;
      const body = { ...f, lieu: f.lieu === "LOCAL" ? undefined : f.lieu, gareId: f.gareId || null, hoteId: f.hoteId || null, lat: f.lat ?? 0, lng: f.lng ?? 0, ville: n(f.ville), adresse: n(f.adresse), horaires: n(f.horaires), telephone: n(f.telephone), tpeNumero: n(f.tpeNumero), boutiqueCppPay: n(f.boutiqueCppPay), groupeAdelya: n(f.groupeAdelya) };
      return pv ? put(`services/points-vente/${pv.id}`, body) : post(`services/partenaires/${p.id}/points-vente`, body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); },
    onError: (e) => setErr((e as Error).message),
  });
  const ops = p.operations.filter((o) => o.actif && !o.gratuit);
  return (
    <Modal title={pv ? `Modifier « ${pv.nom} »` : "Nouveau point de vente"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); if (!situe && f.lieu !== "LOCAL" && (f.lat == null || f.lng == null)) return setErr("Placez le point de vente sur la carte."); if (f.lieu === "GARE" && !f.gareId) return setErr("Choisissez la gare."); if (f.lieu === "RESEAU_CPP" && !f.hoteId) return setErr("Choisissez le point du réseau CPP."); save.mutate(); }}>
        <div><label className="label" htmlFor="pv-n">Nom</label><input id="pv-n" className="input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} required /></div>
        {f.lieu === "LOCAL" ? (
          <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">Local loué en gare : l'emplacement est géré par la gare (Locaux et locations).</p>
        ) : (
          <fieldset>
            <legend className="label">Lieu du point de vente</legend>
            <div className="flex flex-wrap gap-4 text-sm">
              {([["LIBRE", "Adresse libre"], ["GARE", "Dans une gare"], ["RESEAU_CPP", "Point du réseau CPP"]] as const).map(([k, l]) => <label key={k} className="flex items-center gap-1.5"><input type="radio" name="pv-lieu" checked={f.lieu === k} onChange={() => setF({ ...f, lieu: k })} /> {l}</label>)}
            </div>
            {f.lieu === "GARE" && (
              <select className="input mt-2" aria-label="Gare" value={f.gareId} onChange={(e) => setF({ ...f, gareId: e.target.value })}>
                <option value="">Choisir la gare…</option>
                {lieux.data?.gares.map((g) => <option key={g.id} value={g.id}>{g.nom}{g.ville ? ` — ${g.ville}` : ""}</option>)}
              </select>
            )}
            {f.lieu === "RESEAU_CPP" && (
              <select className="input mt-2" aria-label="Point du réseau CPP" value={f.hoteId} onChange={(e) => setF({ ...f, hoteId: e.target.value })}>
                <option value="">Choisir le point du réseau CPP…</option>
                {lieux.data?.reseau.filter((r) => r.id !== pv?.id).map((r) => <option key={r.id} value={r.id}>{r.nom}{r.partenaire ? ` (${r.partenaire})` : ""}{r.ville ? ` — ${r.ville}` : ""}</option>)}
              </select>
            )}
            {situe && <p className="mt-1 text-xs text-neutral-500">Adresse et position reprises {f.lieu === "GARE" ? "de la gare (pour louer un local, faites une demande de location)" : "du point du réseau CPP qui vous accueille"}.</p>}
          </fieldset>
        )}
        {!situe && f.lieu !== "LOCAL" && <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <div><label className="label" htmlFor="pv-a">Adresse</label><input id="pv-a" className="input" value={f.adresse} onChange={(e) => setF({ ...f, adresse: e.target.value })} /></div>
          <div><label className="label" htmlFor="pv-v">Ville</label><input id="pv-v" className="input" list="pv-villes" value={f.ville} onChange={(e) => setF({ ...f, ville: e.target.value })} /></div>
        </div>}
        <datalist id="pv-villes">{[...new Set(p.pointsVente.map((x) => x.ville).filter(Boolean))].map((v) => <option key={v!} value={v!} />)}</datalist>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="pv-h">Horaires</label><input id="pv-h" className="input" placeholder="Lun-Sam 7h-18h" value={f.horaires} onChange={(e) => setF({ ...f, horaires: e.target.value })} /></div>
          <div><label className="label" htmlFor="pv-t">Téléphone</label><input id="pv-t" className="input" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} /></div>
        </div>
        {!situe && f.lieu !== "LOCAL" && <div>
          <p className="label">Position GPS (cliquez sur la carte)</p>
          <Carte pick={f.lat != null && f.lng != null ? { lat: f.lat, lng: f.lng } : null} onPick={(lat, lng) => setF({ ...f, lat, lng })} height={220} />
          <p className="mt-1 text-xs text-neutral-500">{f.lat != null ? `${f.lat}, ${f.lng}` : "Aucune position"}</p>
        </div>}
        <fieldset className="space-y-2 rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Encaissement et fidélité</legend>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.tpeCppPay} onChange={(e) => setF({ ...f, tpeCppPay: e.target.checked })} /> Équipé d'un TPE CPP PAY (paiement et récupération des demandes)</label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs">Boutique CPP PAY{f.tpeCppPay && " *"}<input className="input" value={f.boutiqueCppPay} required={f.tpeCppPay} onChange={(e) => setF({ ...f, boutiqueCppPay: e.target.value })} /></label>
            <label className="text-xs">N° du TPE<input className="input" value={f.tpeNumero} disabled={!f.tpeCppPay} onChange={(e) => setF({ ...f, tpeNumero: e.target.value })} /></label>
          </div>
          <label className="block text-xs">Groupe du partenaire dans Adelya (fidélisation)<input className="input" value={f.groupeAdelya} onChange={(e) => setF({ ...f, groupeAdelya: e.target.value })} /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.epassObligatoire} onChange={(e) => setF({ ...f, epassObligatoire: e.target.checked })} /> Carte CPP EPASS obligatoire pour être servi ici</label>
        </fieldset>
        <fieldset className="rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Opérations traitées à ce point</legend>
          {ops.length === 0 && <p className="text-sm text-neutral-500">Aucune opération payante.</p>}
          {ops.map((o) => (
            <label key={o.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-brand" checked={f.operationIds.includes(o.id)} onChange={(e) => setF({ ...f, operationIds: e.target.checked ? [...f.operationIds, o.id] : f.operationIds.filter((x) => x !== o.id) })} /> {o.libelle}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Point de vente actif</label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

/** Dossiers à récupérer / encaisser au point de vente (vue TPE). */
function DossiersPoint({ pv, onClose }: { pv: PointVente; onClose: () => void }) {
  const q = useQuery({ queryKey: ["services", "points-vente", "demandes", pv.id], queryFn: () => api<Demande[]>(`services/points-vente/${pv.id}/demandes`) });
  return (
    <Modal title={`Dossiers — ${pv.nom}`} onClose={onClose}>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucune demande rattachée à ce point de vente.">
        <ul className="divide-y divide-neutral-100 text-sm">
          {q.data?.map((d) => (
            <li key={d.id} className="py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold">{d.numero}</span>
                <span className="flex gap-1"><Badge className={STATUT[d.statut][1]}>{STATUT[d.statut][0]}</Badge><Badge className={PAIEMENT[d.paiementStatut][1]}>{PAIEMENT[d.paiementStatut][0]}</Badge></span>
              </div>
              <p className="text-neutral-600">{d.operation.libelle} · {d.libelleCible} · {d.cooperative.name}</p>
              <p className="text-xs text-neutral-500">{fmtDate(d.createdAt)} · {ar(d.montant)}{d.quantite ? ` (× ${d.quantite})` : ""} · {modePaiementLabel(d)}</p>
            </li>
          ))}
        </ul>
      </QueryState>
      <p className="mt-3 text-xs text-neutral-500">Le paiement se saisit depuis la demande (onglet Demandes) avec la référence du ticket TPE.</p>
    </Modal>
  );
}
