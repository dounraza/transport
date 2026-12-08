import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CalendarDays, MapPin, Plus, Store, X } from "lucide-react";
import { api, post } from "../../api";
import { Badge, Modal, QueryState } from "../../components/ui";
import { ar, fmtDate } from "../services/types";
import { STATUT_LOCATION, type Location, type OffreGare, type TypePiece } from "./types";
import { DUREES, EtatContrat, PiecesLocation, TYPES_PIECE, libelleDuree } from "./Contrat";
import { upload } from "../vehiculesV2/upload";

/**
 * Locaux en gare d'une coopérative, d'un partenaire ou d'une organisation : demandes de location et locations,
 * et points de vente créés par les locaux attribués. « Demander un local » ouvre le formulaire de demande.
 */
export function MesLocauxView({ titre = "Locaux en gare" }: { titre?: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["locaux", "mes-locations"], queryFn: () => api<Location[]>("locaux/mes-locations") });
  const [demande, setDemande] = useState(false);
  const [err, setErr] = useState("");
  const annuler = useMutation({
    mutationFn: (id: string) => post(`locaux/demandes/${id}/annuler`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["locaux"] }),
    onError: (e: Error) => setErr(e.message),
  });
  const items = q.data ?? [];
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <div>
          <h2 className="font-semibold">{titre}</h2>
          <p className="text-xs text-neutral-500">Box, boutique, restaurant, vitrine ou stand loué dans une gare : un local attribué devient votre point de vente.</p>
        </div>
        <button className="btn-primary" onClick={() => setDemande(true)}><Plus className="h-4 w-4" /> Demander un local</button>
      </div>
      {err && <p className="mx-5 mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={items.length === 0} emptyText="Aucun local demandé ni loué.">
        <ul className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((l) => (
            <li key={l.id} className="rounded-xl p-4 ring-1 ring-neutral-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-semibold"><span className="h-3 w-3 rounded-full" style={{ background: l.typeLocal.couleur }} />{l.typeLocal.libelle}{l.local ? ` ${l.local.numero}` : ""}</span>
                <Badge className={STATUT_LOCATION[l.statut][1]}>{STATUT_LOCATION[l.statut][0]}</Badge>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-neutral-600"><Building2 className="h-3.5 w-3.5" aria-hidden /> {l.gare.nom}</p>
              {l.local && <p className="flex items-center gap-1.5 text-xs text-neutral-500"><MapPin className="h-3.5 w-3.5" aria-hidden /> {[l.local.zone && `Zone ${l.local.zone}`, l.local.niveau].filter(Boolean).join(" · ") || "Emplacement à préciser"}</p>}
              <p className="mt-1 text-sm font-semibold text-brand">{ar(l.loyerMensuel ?? l.typeLocal.loyerMensuel)} / mois</p>
              {l.dateDebut && <p className="flex items-center gap-1.5 text-xs text-neutral-500"><CalendarDays className="h-3.5 w-3.5" aria-hidden /> {l.statut === "DEMANDEE" ? "Début souhaité le" : "Depuis le"} {fmtDate(l.dateDebut)}{l.dateFin ? ` · jusqu'au ${fmtDate(l.dateFin)}` : ""}</p>}
              <p className="mt-1 text-xs text-neutral-600">Durée : {libelleDuree(l.dureeMois)}{l.dateFin ? ` · fin le ${fmtDate(l.dateFin)}` : ""}{l.referenceContrat ? ` · contrat ${l.referenceContrat}` : ""}</p>
              <EtatContrat l={l} />
              {l.pointVente && <p className="mt-1 flex items-center gap-1.5 text-xs text-green-700"><Store className="h-3.5 w-3.5" aria-hidden /> Point de vente : {l.pointVente.nom}{l.pointVente.actif ? "" : " (inactif)"}</p>}
              {l.motifRefus && <p className="mt-1 rounded bg-red-50 px-2 py-1 text-xs text-red-700">Motif du refus : {l.motifRefus}</p>}
              <p className="mt-1 text-[11px] text-neutral-400">{l.numero} · demandé le {fmtDate(l.createdAt)}</p>
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer font-semibold text-brand">Pièces jointes ({l.pieces?.length ?? 0})</summary>
                <div className="mt-2"><PiecesLocation l={l} peutDeposer={l.statut === "DEMANDEE" || l.statut === "ACCEPTEE"} peutRetirer={l.statut === "DEMANDEE"} /></div>
              </details>
              {l.statut === "DEMANDEE" && <button className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-red-700 hover:underline" disabled={annuler.isPending} onClick={() => { setErr(""); annuler.mutate(l.id); }}><X className="h-3.5 w-3.5" /> Annuler la demande</button>}
            </li>
          ))}
        </ul>
      </QueryState>
      {demande && <DemandeLocalModal onClose={() => setDemande(false)} />}
    </section>
  );
}

/** Formulaire de demande de location : gare, type de local (loyer, locaux libres), local souhaité, date, usage. */
export function DemandeLocalModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["locaux", "offre"], queryFn: () => api<OffreGare[]>("locaux/offre") });
  const [gareId, setGareId] = useState("");
  const gare = q.data?.find((g) => g.id === gareId) ?? q.data?.[0];
  const [typeId, setTypeId] = useState("");
  const type = gare?.types.find((t) => t.id === typeId);
  const [f, setF] = useState({ localId: "", dateDebut: new Date().toISOString().slice(0, 10), activite: "", occupantContact: "", message: "", dureeMois: "12", nomCommercial: "", nif: "", stat: "", rcs: "", occupantAdresse: "" });
  const [fichiers, setFichiers] = useState<Partial<Record<TypePiece, File>>>({});
  const [err, setErr] = useState("");
  const libres = useMemo(() => gare?.libres.filter((l) => l.typeLocalId === typeId) ?? [], [gare, typeId]);
  const m = useMutation({
    mutationFn: async () => {
      const n = (v: string) => v.trim() || null;
      const loc = await post<{ id: string }>("locaux/demandes", { gareId: gare!.id, typeLocalId: typeId, localId: f.localId || null, dateDebut: f.dateDebut || null, activite: n(f.activite), occupantContact: n(f.occupantContact), message: n(f.message), dureeMois: f.dureeMois ? Number(f.dureeMois) : null, nomCommercial: n(f.nomCommercial), nif: n(f.nif), stat: n(f.stat), rcs: n(f.rcs), occupantAdresse: n(f.occupantAdresse) });
      // pièces jointes déposées après la création de la demande
      for (const [type, fichier] of Object.entries(fichiers)) {
        if (!fichier) continue;
        const fd = new FormData();
        fd.append("type", type);
        fd.append("fichier", fichier);
        await upload(`locaux/locations/${loc.id}/pieces`, fd);
      }
      return loc;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["locaux"] }); onClose(); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title="Demander un local en gare" onClose={onClose}>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucune gare ne propose de local pour le moment.">
        {gare && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setErr(""); if (!typeId) return setErr("Choisissez le type de local."); m.mutate(); }}>
            {(q.data?.length ?? 0) > 1 && (
              <div><label className="label" htmlFor="dl-g">Gare</label>
                <select id="dl-g" className="input" value={gare.id} onChange={(e) => { setGareId(e.target.value); setTypeId(""); setF({ ...f, localId: "" }); }}>
                  {q.data!.map((g) => <option key={g.id} value={g.id}>{g.nom}{g.ville ? ` — ${g.ville}` : ""}</option>)}
                </select>
              </div>
            )}
            <fieldset>
              <legend className="label">Type de local</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {gare.types.map((t) => (
                  <label key={t.id} className={`cursor-pointer rounded-xl p-3 ring-1 ${typeId === t.id ? "ring-2 ring-brand" : "ring-neutral-200 hover:ring-brand/40"}`}>
                    <input type="radio" name="type" className="sr-only" checked={typeId === t.id} onChange={() => { setTypeId(t.id); setF({ ...f, localId: "" }); }} />
                    <span className="flex items-center gap-2 font-semibold"><span className="h-3 w-3 rounded-full" style={{ background: t.couleur }} />{t.libelle}</span>
                    <span className="block text-sm font-semibold text-brand">{ar(t.loyerMensuel)} / mois</span>
                    <span className={`block text-xs ${t.libres ? "text-green-700" : "text-amber-700"}`}>{t.libres ? `${t.libres} libre(s)` : "Aucun libre : liste d'attente"}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {type && libres.length > 0 && (
              <div><label className="label" htmlFor="dl-l">Local souhaité (facultatif)</label>
                <select id="dl-l" className="input" value={f.localId} onChange={(e) => setF({ ...f, localId: e.target.value })}>
                  <option value="">Laisser la gare attribuer</option>
                  {libres.map((l) => <option key={l.id} value={l.id}>{l.numero}{l.zone ? ` · zone ${l.zone}` : ""}{l.niveau ? ` · ${l.niveau}` : ""}{l.loyerMensuel !== type.loyerMensuel ? ` · ${ar(l.loyerMensuel)}` : ""}</option>)}
                </select>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="dl-d">Début souhaité</label><input id="dl-d" type="date" className="input" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} /></div>
              <div><label className="label" htmlFor="dl-c">Contact</label><input id="dl-c" className="input" placeholder="Nom, téléphone" value={f.occupantContact} onChange={(e) => setF({ ...f, occupantContact: e.target.value })} /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="dl-u">Durée de la location</label>
                <select id="dl-u" className="input" value={f.dureeMois} onChange={(e) => setF({ ...f, dureeMois: e.target.value })}>
                  <option value="">À convenir avec la gare</option>
                  {DUREES.map((d) => <option key={d} value={d}>{libelleDuree(d)}</option>)}
                </select>
              </div>
              <div><label className="label" htmlFor="dl-nc">Nom commercial</label><input id="dl-nc" className="input" value={f.nomCommercial} onChange={(e) => setF({ ...f, nomCommercial: e.target.value })} /></div>
              <div><label className="label" htmlFor="dl-nif">NIF</label><input id="dl-nif" className="input" value={f.nif} onChange={(e) => setF({ ...f, nif: e.target.value })} /></div>
              <div><label className="label" htmlFor="dl-st">STAT</label><input id="dl-st" className="input" value={f.stat} onChange={(e) => setF({ ...f, stat: e.target.value })} /></div>
              <div><label className="label" htmlFor="dl-rc">RCS</label><input id="dl-rc" className="input" value={f.rcs} onChange={(e) => setF({ ...f, rcs: e.target.value })} /></div>
              <div><label className="label" htmlFor="dl-ad">Adresse</label><input id="dl-ad" className="input" value={f.occupantAdresse} onChange={(e) => setF({ ...f, occupantAdresse: e.target.value })} /></div>
            </div>
            <fieldset className="rounded-xl bg-neutral-50 p-3">
              <legend className="px-1 text-sm font-semibold">Pièces jointes</legend>
              <p className="mb-2 text-xs text-neutral-500">Contrat signé (s'il l'est déjà), CIN, NIF / STAT, RCS… PDF ou image. Vous pourrez en ajouter après l'envoi.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {TYPES_PIECE.filter(([k]) => k !== "AUTRE").map(([k, l]) => (
                  <label key={k} className="block text-xs">{l}
                    <input type="file" className="mt-0.5 block w-full text-xs" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFichiers({ ...fichiers, [k]: e.target.files?.[0] })} />
                  </label>
                ))}
              </div>
            </fieldset>
            <div><label className="label" htmlFor="dl-a">Usage prévu</label><input id="dl-a" className="input" placeholder="Billetterie, restauration, exposition…" value={f.activite} onChange={(e) => setF({ ...f, activite: e.target.value })} /></div>
            <div><label className="label" htmlFor="dl-m">Message à la gare</label><textarea id="dl-m" className="input" rows={2} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
            <p className="text-xs text-neutral-500">La gare accepte la demande (local attribué, loyer fixé, point de vente créé) ou la refuse avec un motif.</p>
            {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={m.isPending}>Envoyer la demande</button></div>
          </form>
        )}
      </QueryState>
    </Modal>
  );
}

interface MonPointVente {
  id: string;
  nom: string;
  adresse: string | null;
  ville: string | null;
  actif: boolean;
  lieu: string;
  gare: { nom: string } | null;
  local: { numero: string; zone: string | null; niveau: string | null; typeLocal: { libelle: string; couleur: string } } | null;
}

/** Points de vente d'une coopérative ou d'une organisation (locaux loués dans les gares). */
export function MesPointsVenteView() {
  const q = useQuery({ queryKey: ["locaux", "mes-points-vente"], queryFn: () => api<MonPointVente[]>("locaux/mes-points-vente") });
  const items = q.data ?? [];
  return (
    <section className="card">
      <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Mes points de vente</h2>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={items.length === 0} emptyText="Aucun point de vente : demandez un local en gare.">
        <ul className="divide-y divide-neutral-100">
          {items.map((p) => (
            <li key={p.id} className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3 ${p.actif ? "" : "opacity-60"}`}>
              <div>
                <p className="flex items-center gap-2 font-semibold"><Store className="h-4 w-4 text-neutral-400" aria-hidden /> {p.nom}</p>
                <p className="text-xs text-neutral-500">{[p.local && [p.local.zone && `Zone ${p.local.zone}`, p.local.niveau].filter(Boolean).join(" · "), p.adresse, p.ville].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="flex gap-1">
                {p.local && <Badge className="bg-neutral-100 text-neutral-700 ring-neutral-300">{p.local.typeLocal.libelle}</Badge>}
                {!p.actif && <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactif</Badge>}
              </div>
            </li>
          ))}
        </ul>
      </QueryState>
    </section>
  );
}
