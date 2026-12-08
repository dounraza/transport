import { PiecesDemandeDetail } from "./Pieces";
import { ChoixPointsVente, libelleDisponibilite } from "./ChoixPointsVente";
import { LienQuitusDemande } from "../departs/DepartsPages";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleDot, FileText, Lock, Paperclip, Search, Send } from "lucide-react";
import { api, ApiError, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, QueryState, useDebounced, TexteLong } from "../../components/ui";
import { isoDay } from "../planning/types";
import {
  ADHESION, ar, CATEGORIE, CATEGORIE_ICONE, CIBLE, fichierUrl, fmtDate, fmtDuree, fmtRdv, localMg, modePaiementLabel, OP_COLOR, OP_TYPE, PAIEMENT, STATUT,
  type Adhesion, type Categorie, type Demande, type DemandeDetail, type Offre, type OpType, type Operation, type Partenaire, prerequisOk, souscriptionsCoop,
} from "./types";

/** Envoi multipart (POST ou PUT). */
export async function envoyer<T>(method: "POST" | "PUT", path: string, form: FormData): Promise<T> {
  const res = await fetch(`/api/${path}`, { method, credentials: "include", body: form });
  const body = await res.json().catch(() => ({ error: `Le serveur n'est pas disponible (HTTP ${res.status}).` }));
  if (!res.ok) throw new ApiError(res.status, body.error ?? "Une erreur est survenue.");
  return body as T;
}

export function PartenaireBadge({ p }: { p: { nom: string; couleur: string } }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: p.couleur }} aria-hidden />
      {p.nom}
    </span>
  );
}

/** Photo du service, ou visuel par défaut (couleur du partenaire + pictogramme de la catégorie). */
export function Visuel({ p, className = "h-36" }: { p: { nom: string; couleur: string; photo: string | null; logo?: string | null; categorie?: Categorie }; className?: string }) {
  if (p.logo) return (
    <div className={`${className} relative flex w-full items-center justify-center overflow-hidden bg-white px-6 py-5`} style={{ borderBottom: `4px solid ${p.couleur}` }}>
      {/* Logo contenu dans son cadre, quel que soit son format (carré, large) */}
      <img src={fichierUrl(p.logo)} alt={`Logo ${p.nom}`} className="h-full w-full object-contain" loading="lazy" />
    </div>
  );
  if (p.photo) return <img src={fichierUrl(p.photo)} alt={`Service ${p.nom}`} className={`${className} w-full object-cover`} loading="lazy" />;
  return (
    <div className={`${className} relative grid w-full place-items-center overflow-hidden`} style={{ background: `linear-gradient(135deg, ${p.couleur}, ${p.couleur}cc 55%, #111)` }} aria-hidden>
      <span className="text-5xl drop-shadow">{p.categorie ? CATEGORIE_ICONE[p.categorie] : "🤝"}</span>
      <span className="absolute bottom-2 right-3 text-[11px] font-semibold uppercase tracking-widest text-white/70">{p.categorie ? CATEGORIE[p.categorie] : ""}</span>
    </div>
  );
}

/* ================================================================== */
/* Demandes                                                             */
/* ================================================================== */

export function DemandesTable({ partenaireId, typeFixe, typesExclus, onNouvelle, paiementInitial = "" }: { partenaireId?: string; typeFixe?: OpType; typesExclus?: OpType[]; onNouvelle?: () => void; paiementInitial?: string }) {
  const { user } = useAuth();
  const role = user?.role;
  const [f, setF] = useState({ partenaireId: partenaireId ?? "", type: typeFixe ?? "", statut: "", paiement: paiementInitial, search: "" });
  const search = useDebounced(f.search);
  const parts = useQuery({ queryKey: ["services", "partenaires"], queryFn: () => api<Partenaire[]>("services/partenaires"), enabled: !partenaireId && (role === "ADMIN" || role === "COOPERATIVE") });
  const qs = new URLSearchParams({ partenaireId: partenaireId ?? f.partenaireId, type: f.type, statut: f.statut, paiement: f.paiement, search }).toString();
  const q = useQuery({ queryKey: ["services", "demandes", qs], queryFn: () => api<Demande[]>(`services/demandes?${qs}`) });
  const [detail, setDetail] = useState<string | null>(null);
  const list = (q.data ?? []).filter((d) => !typesExclus?.includes(d.operation.type));
  const actives = list.filter((d) => d.statut !== "REJETEE" && d.statut !== "ANNULEE");
  const colCom = role === "COOPERATIVE" ? "comCoop" : role === "PARTENAIRE" ? "netPartenaire" : "comCpp";
  const libCom = role === "COOPERATIVE" ? "Com. coopérative" : role === "PARTENAIRE" ? "Net partenaire" : "Com. CPP";

  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 p-3">
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="N° ou bénéficiaire" aria-label="Rechercher" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} />
        </div>
        {!partenaireId && parts.data && (
          <select className="input w-auto" aria-label="Partenaire" value={f.partenaireId} onChange={(e) => setF({ ...f, partenaireId: e.target.value })}>
            <option value="">Tous les partenaires</option>
            {parts.data.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
          </select>
        )}
        {!typeFixe && (
          <select className="input w-auto" aria-label="Type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
            <option value="">Tous les types</option>
            {Object.entries(OP_TYPE).filter(([k]) => !typesExclus?.includes(k as OpType)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        )}
        <select className="input w-auto" aria-label="Statut" value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select className="input w-auto" aria-label="Paiement" value={f.paiement} onChange={(e) => setF({ ...f, paiement: e.target.value })}>
          <option value="">Tous les paiements</option>
          {Object.entries(PAIEMENT).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {onNouvelle && <button className="btn-primary" onClick={onNouvelle}>Nouvelle demande</button>}
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={list.length === 0} emptyText="Aucune demande pour ces critères.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>N°</th><th>Date</th>{role !== "COOPERATIVE" && <th>Coopérative</th>}{!partenaireId && <th>Partenaire</th>}<th>Opération</th><th>Bénéficiaire</th><th>Statut</th><th>Paiement</th><th className="text-right">Montant</th><th className="text-right">{libCom}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id} tabIndex={0} className="cursor-pointer hover:bg-neutral-50" onClick={() => setDetail(d.id)} onKeyDown={(e) => e.key === "Enter" && setDetail(d.id)}>
                  <td className="font-mono text-xs font-semibold">{d.numero}{d._count?.messages ? <span className="ml-1 rounded bg-neutral-100 px-1 font-sans text-[10px] text-neutral-500">💬 {d._count.messages}</span> : null}</td>
                  <td>{fmtDate(d.createdAt)}</td>
                  {role !== "COOPERATIVE" && <td>{d.cooperative.name}</td>}
                  {!partenaireId && <td><PartenaireBadge p={d.partenaire} /></td>}
                  <td><Badge className={OP_COLOR[d.operation.type]}>{OP_TYPE[d.operation.type]}</Badge><span className="ml-1.5">{d.operation.libelle}</span>{d.periode && <span className="ml-1 text-xs text-neutral-500">({d.periode})</span>}</td>
                  <td>{d.libelleCible} <span className="text-xs text-neutral-400">{CIBLE[d.cible]}</span></td>
                  <td><Badge className={STATUT[d.statut][1]}>{STATUT[d.statut][0]}</Badge>{d.dateFinPrestation && <p className="text-[11px] text-neutral-500">fin le {fmtDate(d.dateFinPrestation)}</p>}{d.statut === "VALIDEE" && d.operation.type === "RENDEZ_VOUS" && !d.realiseeLe && <p className="text-[11px] text-teal-700">à réaliser</p>}</td>
                  <td><Badge className={PAIEMENT[d.paiementStatut][1]}>{PAIEMENT[d.paiementStatut][0]}</Badge>{d.modePaiement && <span className="ml-1 text-xs text-neutral-500">{d.modePaiement === "EN_LIGNE" ? "en ligne" : d.modePaiement === "POINT_VENTE" ? `point de vente` : `caisse ${d.caisse?.sigle ?? ""}`}</span>}</td>
                  <td className="text-right font-semibold">{d.montant ? ar(d.montant) : "—"}</td>
                  <td className="text-right">{d[colCom] ? ar(d[colCom]) : "—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-neutral-50 font-semibold">
                <td colSpan={(role !== "COOPERATIVE" ? 1 : 0) + (!partenaireId ? 1 : 0) + 6} className="px-4 py-2 text-right text-sm">{list.length} demande(s) — totaux hors rejets et annulations</td>
                <td className="px-4 py-2 text-right">{ar(actives.reduce((s, d) => s + d.montant, 0))}</td>
                <td className="px-4 py-2 text-right">{ar(actives.reduce((s, d) => s + d[colCom], 0))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </QueryState>
      {detail && <DemandeModal id={detail} onClose={() => setDetail(null)} />}
    </section>
  );
}

export function DemandeModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { user } = useAuth();
  const role = user?.role;
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["services", "demande", id], queryFn: () => api<DemandeDetail>(`services/demandes/${id}`) });
  const [err, setErr] = useState("");
  const refresh = () => {
    setErr("");
    qc.invalidateQueries({ queryKey: ["services"] });
  };
  const onError = (e: unknown) => setErr((e as Error).message);
  const [ref, setRef] = useState("");
  const payer = useMutation({ mutationFn: (etape: "PAYE" | "REVERSE") => put(`services/demandes/${id}/paiement`, { etape, reference: ref || null }), onSuccess: refresh, onError });
  const annuler = useMutation({ mutationFn: () => post(`services/demandes/${id}/annuler`, {}), onSuccess: refresh, onError });
  const d = q.data;

  return (
    <Modal title={d ? `${d.numero} — ${d.operation.libelle}` : "Demande"} onClose={onClose}>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {d && (
          <div className="space-y-4 text-sm">
            {d.pieces?.length > 0 && (
              <>
                {d.piecesManquantes.length > 0 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">Pièces obligatoires manquantes : {d.piecesManquantes.join(", ")}. La demande ne peut pas être validée sans elles.</p>}
                <PiecesDemandeDetail demandeId={d.id} numero={d.numero} statut={d.statut} pieces={d.pieces} partenaire={d.partenaire} />
              </>
            )}
            {d.operation.code === "QUITUS" && <LienQuitusDemande demandeId={d.id} />}
            <div className="flex flex-wrap gap-2">
              <PartenaireBadge p={d.partenaire} />
              <Badge className={STATUT[d.statut][1]}>{STATUT[d.statut][0]}</Badge>
              <Badge className={PAIEMENT[d.paiementStatut][1]}>{PAIEMENT[d.paiementStatut][0]}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-2">
              <div><dt className="text-xs text-neutral-500">Coopérative</dt><dd className="font-medium">{d.cooperative.name}</dd></div>
              <div><dt className="text-xs text-neutral-500">Bénéficiaire</dt><dd className="font-medium">{d.libelleCible} ({CIBLE[d.cible]})</dd></div>
              {d.periode && <div><dt className="text-xs text-neutral-500">Période déclarée</dt><dd className="font-medium">{d.periode}</dd></div>}
              {d.modePaiement && <div><dt className="text-xs text-neutral-500">Paiement</dt><dd className="font-medium">{modePaiementLabel(d)}</dd></div>}
            </dl>
            {d.piecesFournies.length > 0 && <p><span className="text-xs text-neutral-500">Pièces fournies : </span>{d.piecesFournies.join(", ")}</p>}
            {(d.rdvDebut || d.creneauDemande) && (
              <p className={`rounded-lg px-3 py-2 ${d.rdvDebut ? "bg-teal-50 text-teal-800" : "bg-amber-50 text-amber-800"}`}>
                {d.rdvDebut ? <>Rendez-vous confirmé : <strong>{fmtRdv(d.rdvDebut)}</strong>{d.rdvLieu ? ` — ${d.rdvLieu}` : ""}. Inscrit dans les indisponibilités {d.cible === "VEHICULE" ? "du véhicule et de son chauffeur titulaire" : "de la personne"}.</> : <>Créneau demandé : <strong>{fmtRdv(d.creneauDemande!)}</strong> — en attente de confirmation par le prestataire.</>}
              </p>
            )}
            {d.mandataire && <p className="rounded-lg bg-indigo-50 px-3 py-2 text-indigo-800">Contrat établi par {d.mandataire.nom}, intermédiaire agréé de {d.partenaire.nom}.</p>}
            <FinPrestation d={d} gestion={!!d.peutTraiter} onDone={refresh} onError={onError} />
            {d.commentaire && <TexteLong texte={d.commentaire} lignes={3} className="rounded-lg bg-neutral-50 px-3 py-2 text-sm" />}
            {d.motif && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-800">Motif : {d.motif}</p>}
            {d.document && (
              <a href={d.document.fichier ? `/api/v2/files/${d.document.fichier}` : undefined} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-green-800 hover:underline">
                <FileText className="h-4 w-4" /> Document délivré : {d.operation.typeDocument?.libelle} v{d.document.version}{d.document.numero ? ` · n° ${d.document.numero}` : ""} · valide jusqu'au {fmtDate(d.document.dateValidite)}
              </a>
            )}

            {d.montant > 0 && <Repartition d={d} />}
            {d.montant > 0 && d.paiementStatut === "A_PAYER" && role === "COOPERATIVE" && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
                {d.modePaiement === "POINT_VENTE"
                  ? `À régler au point de vente ${d.pointVente?.nom ?? ""} (TPE CPP PAY) en indiquant le n° ${d.numero}.`
                  : d.modePaiement === "CAISSE_GARE"
                  ? `À régler à la caisse de ${d.caisse?.nom ?? "la gare"} en indiquant le n° ${d.numero}.`
                  : `À régler en ligne via CPP PAY avec la référence ${d.numero}. (Le paiement en ligne n'est pas encore branché : le paiement est enregistré par CPP ou le partenaire.)`}
              </p>
            )}

            <Fil d={d} />

            {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-brand-dark">{err}</p>}

            {/* Paiement : reçu (CPP, partenaire, gare de caisse), reversement (CPP) */}
            {d.paiementStatut === "A_PAYER" && d.statut !== "REJETEE" && d.statut !== "ANNULEE" && (role === "ADMIN" || role === "PARTENAIRE" || (role === "ORGANISATION" && d.modePaiement === "CAISSE_GARE")) && (
              <div className="flex gap-2 border-t border-neutral-100 pt-3">
                <input className="input flex-1" placeholder={d.modePaiement === "CAISSE_GARE" ? "N° du reçu de caisse" : d.modePaiement === "POINT_VENTE" ? "Référence du ticket TPE" : "Référence (CPP PAY, MVola…)"} aria-label="Référence du paiement" value={ref} onChange={(e) => setRef(e.target.value)} />
                <button className="btn-primary" disabled={payer.isPending} onClick={() => payer.mutate("PAYE")}>Paiement reçu</button>
              </div>
            )}
            {role === "ADMIN" && d.paiementStatut === "PAYE" && d.statut === "VALIDEE" && <button className="btn-primary w-full" disabled={payer.isPending} onClick={() => payer.mutate("REVERSE")}>Marquer les commissions reversées</button>}
            {d.peutTraiter && d.operation.code !== "QUITUS" && (d.statut === "SOUMISE" || d.statut === "EN_COURS") && <Traitement d={d} onDone={refresh} onError={onError} />}
            {role === "COOPERATIVE" && d.statut === "SOUMISE" && (d.paiementStatut === "A_PAYER" || d.paiementStatut === "GRATUIT") && (
              <div className="flex justify-end border-t border-neutral-100 pt-3"><button className="btn-ghost text-brand" onClick={() => annuler.mutate()}>Annuler la demande</button></div>
            )}
          </div>
        )}
      </QueryState>
    </Modal>
  );
}

function Repartition({ d }: { d: Demande }) {
  const etapes = [
    { label: "À payer", fait: true },
    { label: d.payeLe ? `Payé le ${fmtDate(d.payeLe)}` : "Paiement", fait: d.paiementStatut === "PAYE" || d.paiementStatut === "REVERSE" },
    { label: d.reverseLe ? `Reversé le ${fmtDate(d.reverseLe)}` : "Commissions reversées", fait: d.paiementStatut === "REVERSE" },
  ];
  return (
    <div className="rounded-xl bg-neutral-50 p-3">
      <ul className="space-y-0.5">
        <li className="flex justify-between"><span>Montant{d.quantite ? ` (quantité ${d.quantite})` : ""}</span><strong>{ar(d.montant)}</strong></li>
        <li className="flex justify-between text-neutral-600"><span>Commission CPP</span><span>{ar(d.comCpp)}</span></li>
        <li className="flex justify-between text-neutral-600"><span>Commission coopérative</span><span>{ar(d.comCoop)}</span></li>
        {d.comIntermediaire > 0 && <li className="flex justify-between text-neutral-600"><span>Commission intermédiaire ({d.intermediaire?.sigle ?? d.intermediaire?.nom})</span><span>{ar(d.comIntermediaire)}</span></li>}
        <li className="flex justify-between border-t border-neutral-200 pt-1 font-semibold"><span>Net partenaire</span><span>{ar(d.netPartenaire)}</span></li>
      </ul>
      <ol className="mt-3 flex flex-wrap items-center gap-2 text-xs" aria-label="Étapes de paiement">
        {etapes.map((e, i) => (
          <li key={i} className="flex items-center gap-2">
            {i > 0 && <span className={`h-px w-5 ${e.fait ? "bg-green-600" : "bg-neutral-300"}`} />}
            <span className={`flex items-center gap-1 rounded-full px-2 py-1 font-semibold ${e.fait ? "bg-green-50 text-green-700" : "bg-white text-neutral-400 ring-1 ring-neutral-200"}`}>{e.fait ? <Check className="h-3 w-3" /> : <CircleDot className="h-3 w-3" />} {e.label}</span>
          </li>
        ))}
      </ol>
      {d.paiementReference && <p className="mt-1 text-xs text-neutral-500">Référence : {d.paiementReference}</p>}
    </div>
  );
}

/** Fil de la demande : étapes et échanges (messages, notes internes, pièces jointes). */
function Fil({ d }: { d: DemandeDetail }) {
  const { user } = useAuth();
  const role = user?.role;
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [texte, setTexte] = useState("");
  const [interne, setInterne] = useState(false);
  const [err, setErr] = useState("");
  const peutEcrire = role === "COOPERATIVE" || role === "PARTENAIRE" || role === "ADMIN";
  const envoi = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.append("texte", texte);
      if (interne) form.append("interne", "true");
      for (const f of Array.from(fileRef.current?.files ?? [])) form.append("fichiers", f);
      return envoyer("POST", `services/demandes/${d.id}/messages`, form);
    },
    onSuccess: () => {
      setTexte("");
      setInterne(false);
      if (fileRef.current) fileRef.current.value = "";
      setErr("");
      qc.invalidateQueries({ queryKey: ["services", "demande", d.id] });
      qc.invalidateQueries({ queryKey: ["services", "demandes"] });
    },
    onError: (e) => setErr((e as Error).message),
  });
  const evenements = [
    ...d.etapes.map((e) => ({ type: "etape" as const, date: e.date, e })),
    ...d.messages.map((m) => ({ type: "message" as const, date: m.createdAt, m })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div>
      <p className="mb-2 font-semibold">Suivi et échanges</p>
      <ol className="space-y-2">
        {evenements.map((ev, i) =>
          ev.type === "etape" ? (
            <li key={i} className="flex items-start gap-2 text-xs text-neutral-500">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden />
              <span><strong className="text-neutral-800">{ev.e.libelle}</strong> · {new Date(ev.e.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} · {ev.e.auteur}</span>
            </li>
          ) : (
            <li key={i} className={`rounded-xl px-3 py-2 ${ev.m.interne ? "border border-dashed border-amber-400 bg-amber-50" : ev.m.auteurRole === "COOPERATIVE" ? "ml-8 bg-neutral-100" : "mr-8 bg-blue-50"}`}>
              <p className="text-xs text-neutral-500">
                {ev.m.interne && <span className="mr-1 inline-flex items-center gap-0.5 font-semibold text-amber-700"><Lock className="h-3 w-3" /> Note interne ·</span>}
                <strong className="text-neutral-700">{ev.m.auteurNom}</strong> · {new Date(ev.m.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
              </p>
              <p className="whitespace-pre-line">{ev.m.texte}</p>
              {ev.m.fichiers.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-2">
                  {ev.m.fichiers.map((f) => <a key={f.fichier} href={fichierUrl(f.fichier)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-xs font-semibold text-brand ring-1 ring-neutral-200 hover:underline"><Paperclip className="h-3 w-3" /> {f.nom}</a>)}
                </div>
              )}
            </li>
          ),
        )}
      </ol>
      {peutEcrire && (
        <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); setErr(""); envoi.mutate(); }}>
          <textarea className="input" rows={2} placeholder={role === "COOPERATIVE" ? "Écrire au partenaire…" : "Écrire à la coopérative…"} aria-label="Message" value={texte} onChange={(e) => setTexte(e.target.value)} />
          <div className="flex flex-wrap items-center gap-3">
            <input ref={fileRef} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" aria-label="Pièces jointes" className="text-xs file:mr-2 file:rounded file:border-0 file:bg-neutral-100 file:px-2 file:py-1" />
            {role !== "COOPERATIVE" && <label className="flex items-center gap-1 text-xs"><input type="checkbox" className="h-3.5 w-3.5 accent-amber-600" checked={interne} onChange={(e) => setInterne(e.target.checked)} /> Note interne (invisible pour la coopérative)</label>}
            <button className="btn-primary ml-auto px-3 py-1.5" disabled={!texte.trim() || envoi.isPending}><Send className="h-3.5 w-3.5" /> Envoyer</button>
          </div>
          {err && <p role="alert" className="text-xs text-brand-dark">{err}</p>}
        </form>
      )}
    </div>
  );
}

/**
 * Fin de prestation : date de fin calculée (réalisation + durée de l'opération), visible par la coopérative et le partenaire.
 * Pour un rendez-vous, le partenaire marque la prestation terminée (ex. contrôle passé).
 */
function FinPrestation({ d, gestion, onDone, onError }: { d: DemandeDetail; gestion: boolean; onDone: () => void; onError: (e: unknown) => void }) {
  const duree = fmtDuree(d.operation);
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(() => { const r = (d.rdvFin ?? d.rdvDebut ?? "").slice(0, 10); return r && r < aujourdhui ? r : aujourdhui; });
  const rdvAVenir = !!d.rdvDebut && d.rdvDebut.slice(0, 10) > aujourdhui;
  const m = useMutation({ mutationFn: () => put(`services/demandes/${d.id}/terminer`, { date }), onSuccess: onDone, onError });
  if (d.realiseeLe)
    return (
      <p className="rounded-lg bg-green-50 px-3 py-2 text-green-800">
        Prestation terminée le <strong>{fmtDate(d.realiseeLe)}</strong>
        {d.dateFinPrestation ? <> — fin de prestation le <strong>{fmtDate(d.dateFinPrestation)}</strong>{duree ? ` (durée ${duree})` : ""}.</> : "."}
      </p>
    );
  if (d.statut !== "VALIDEE") return duree ? <p className="text-xs text-neutral-500">Durée de la prestation : {duree} — la date de fin sera calculée quand la prestation sera terminée.</p> : null;
  if (!gestion) return duree || d.operation.type === "RENDEZ_VOUS" ? <p className="rounded-lg bg-neutral-50 px-3 py-2 text-neutral-600">Prestation en attente de réalisation{duree ? ` — durée ${duree} à partir de la date de réalisation` : ""}.</p> : null;
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-lg bg-teal-50 px-3 py-2">
      <p className="w-full text-teal-800">{rdvAVenir ? `Rendez-vous à venir : vous pourrez marquer la prestation terminée une fois réalisée${duree ? ` (la date de fin sera calculée : durée ${duree})` : ""}.` : <>Prestation réalisée ? {duree ? `La date de fin sera calculée (durée ${duree}).` : "L'opération n'a pas de durée : seule la date de réalisation sera enregistrée."}</>}</p>
      <label className="text-xs text-teal-900">Réalisée le<input type="date" className="input py-1 text-xs" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} /></label>
      <button className="btn-primary py-1.5" disabled={m.isPending || !date || rdvAVenir} onClick={() => m.mutate()}>Marquer la prestation terminée</button>
    </div>
  );
}

/** Traitement par le partenaire / CPP : prise en charge, validation avec confirmation, justificatifs et document délivré. */
function Traitement({ d, onDone, onError }: { d: DemandeDetail; onDone: () => void; onError: (e: unknown) => void }) {
  const justifRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ motif: "", confirmation: "", docNumero: "", docDateDebut: "", docDateValidite: "", rdvDebut: d.creneauDemande ? localMg(d.creneauDemande) : "", rdvDureeMinutes: "", rdvLieu: "" });
  const rdv = d.operation.type === "RENDEZ_VOUS";
  const produit = !!d.operation.typeDocument && d.cible === "VEHICULE";
  const m = useMutation({
    mutationFn: (statut: string) => {
      const form = new FormData();
      form.append("statut", statut);
      if (f.motif) form.append("motif", f.motif);
      if (statut === "VALIDEE") {
        if (f.confirmation) form.append("confirmation", f.confirmation);
        if (rdv) for (const k of ["rdvDebut", "rdvDureeMinutes", "rdvLieu"] as const) if (f[k]) form.append(k, f[k]);
        for (const x of Array.from(justifRef.current?.files ?? [])) form.append("justificatifs", x);
        if (produit) {
          const doc = docRef.current?.files?.[0];
          if (doc) form.append("document", doc);
          for (const k of ["docNumero", "docDateDebut", "docDateValidite"] as const) if (f[k]) form.append(k, f[k]);
        }
      }
      return envoyer("PUT", `services/demandes/${d.id}/traitement`, form);
    },
    onSuccess: onDone,
    onError,
  });
  return (
    <div className="space-y-2 border-t border-neutral-100 pt-3">
      <p className="font-semibold">Traitement</p>
      <textarea className="input" rows={2} placeholder="Confirmation envoyée à la coopérative (validation)" aria-label="Confirmation" value={f.confirmation} onChange={(e) => setF({ ...f, confirmation: e.target.value })} />
      <label className="block text-xs text-neutral-600">Justificatifs joints à la confirmation <input ref={justifRef} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" className="mt-1 block text-xs" /></label>
      {rdv && (
        <fieldset className="rounded-lg bg-teal-50 p-3">
          <legend className="px-1 text-xs font-semibold text-teal-800">Rendez-vous à confirmer</legend>
          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-3 text-xs sm:col-span-1">Date et heure<input type="datetime-local" className="input py-1 text-xs" value={f.rdvDebut} onChange={(e) => setF({ ...f, rdvDebut: e.target.value })} /></label>
            <label className="text-xs">Durée (min)<input type="number" min={5} className="input py-1 text-xs" placeholder="selon modèle" value={f.rdvDureeMinutes} onChange={(e) => setF({ ...f, rdvDureeMinutes: e.target.value })} /></label>
            <label className="text-xs">Lieu<input className="input py-1 text-xs" placeholder="selon modèle" value={f.rdvLieu} onChange={(e) => setF({ ...f, rdvLieu: e.target.value })} /></label>
          </div>
          <p className="mt-1 text-xs text-teal-800">À la validation, le rendez-vous est inscrit dans les indisponibilités {d.cible === "VEHICULE" ? "du véhicule et de son chauffeur titulaire" : "de la personne"}.</p>
        </fieldset>
      )}
      {produit && (
        <fieldset className="rounded-lg bg-green-50 p-3">
          <legend className="px-1 text-xs font-semibold text-green-800">Nouveau document : {d.operation.typeDocument!.libelle} — {d.libelleCible}</legend>
          <p className="mb-2 text-xs text-green-800">Il remplacera la version en vigueur dans la fiche du véhicule.</p>
          <input ref={docRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" aria-label="Fichier du document" className="mb-2 block text-xs" />
          <div className="grid grid-cols-3 gap-2">
            <input className="input py-1 text-xs" placeholder="N° du document" aria-label="N° du document" value={f.docNumero} onChange={(e) => setF({ ...f, docNumero: e.target.value })} />
            <label className="text-xs">Début<input type="date" className="input py-1 text-xs" value={f.docDateDebut} onChange={(e) => setF({ ...f, docDateDebut: e.target.value })} /></label>
            <label className="text-xs">Fin de validité<input type="date" className="input py-1 text-xs" value={f.docDateValidite} onChange={(e) => setF({ ...f, docDateValidite: e.target.value })} /></label>
          </div>
        </fieldset>
      )}
      <input className="input" placeholder="Motif (obligatoire pour un rejet)" aria-label="Motif" value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })} />
      <div className="flex flex-wrap justify-end gap-2">
        {d.statut === "SOUMISE" && <button className="btn-ghost" disabled={m.isPending} onClick={() => m.mutate("EN_COURS")}>Prendre en charge</button>}
        <button className="btn-ghost text-brand" disabled={m.isPending} onClick={() => m.mutate("REJETEE")}>Rejeter</button>
        <button className="btn-primary" disabled={m.isPending} onClick={() => m.mutate("VALIDEE")}>Valider et envoyer la confirmation</button>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Adhésions (suivi et validation)                                      */
/* ================================================================== */

export function AdhesionsView({ partenaireId }: { partenaireId?: string }) {
  const { user } = useAuth();
  const role = user?.role;
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["services", "adhesions", partenaireId ?? ""], queryFn: () => api<Adhesion[]>(`services/adhesions${partenaireId ? `?partenaireId=${partenaireId}` : ""}`) });
  const [motif, setMotif] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const decision = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "VALIDER" | "REJETER" }) => put(`services/adhesions/${id}/decision`, { decision, motif: motif[id] || null }),
    onSuccess: () => { setErr(""); qc.invalidateQueries({ queryKey: ["services"] }); },
    onError: (e) => setErr((e as Error).message),
  });
  const roleNormalise = String(role ?? "").toUpperCase().replace(/^ROLE[_-]/, "");
  const peutDecider = ["ADMIN", "PARTENAIRE"].includes(roleNormalise) || Boolean(user?.partenaireId);
  const enAttente = (statut: string) => statut.trim().toUpperCase().replace(/[ -]/g, "_") === "EN_ATTENTE_VALIDATION";
  const list = [...(q.data ?? [])].sort((a, b) => Number(enAttente(b.statut)) - Number(enAttente(a.statut)));
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={list.length === 0} emptyText="Aucune adhésion.">
      {err && <p role="alert" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      <div className="space-y-3">
        {list.map((a) => (
          <section key={a.id} className={`card p-4 ${enAttente(a.statut) ? "ring-2 ring-blue-300" : ""}`}>
            <div className="flex flex-wrap items-center gap-3">
              {role !== "COOPERATIVE" && <span className="font-semibold">{a.cooperative.name}</span>}
              {!partenaireId && <PartenaireBadge p={a.partenaire} />}
              <Badge className={ADHESION[a.statut][1]}>{ADHESION[a.statut][0]}</Badge>
              {!a.conditionsAJour && a.statut === "ACTIVE" && <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20">Conditions à re-signer</Badge>}
              <span className="ml-auto text-xs text-neutral-500">
                {a.signeLe ? `Signée le ${fmtDate(a.signeLe)} par ${a.signePar} (code ${a.canal === "EMAIL" ? "email" : "SMS"} ${a.destinataire ?? ""}) · v${a.conditionsVersion}` : "Non signée"}
                {a.valideeLe ? ` · validée le ${fmtDate(a.valideeLe)} (${a.valideePar})` : ""}
              </span>
            </div>
            {a.motifRejet && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Motif du refus : {a.motifRejet}</p>}
            {a.pieces.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="text-neutral-500">Pièces :</span>
                {a.pieces.map((p) => <a key={p.id} href={fichierUrl(p.fichier)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded bg-neutral-100 px-2 py-0.5 font-semibold text-brand hover:underline"><Paperclip className="h-3 w-3" /> {p.nom}</a>)}
              </div>
            )}
            {peutDecider && enAttente(a.statut) && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-neutral-100 pt-3">
                <input className="input min-w-[200px] flex-1" placeholder="Motif (obligatoire pour un refus)" aria-label="Motif" value={motif[a.id] ?? ""} onChange={(e) => setMotif({ ...motif, [a.id]: e.target.value })} />
                <button className="btn-ghost text-brand" onClick={() => decision.mutate({ id: a.id, decision: "REJETER" })}>Refuser</button>
                <button className="btn-primary" onClick={() => decision.mutate({ id: a.id, decision: "VALIDER" })}>Valider l'adhésion</button>
              </div>
            )}
            {a.membres.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Membre inscrit</th><th>Type</th><th>Offre</th><th>Depuis</th></tr></thead>
                  <tbody>{a.membres.map((m) => <tr key={m.id}><td className="font-medium">{m.libelle}</td><td>{CIBLE[m.cible]}</td><td>{m.operation.libelle}</td><td>{fmtDate(m.depuis)}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>
    </QueryState>
  );
}

/* ================================================================== */
/* Déclarations attendues                                               */
/* ================================================================== */

interface Attendues {
  periode: string;
  manquantes: number;
  lignes: { cooperative: { id: string; name: string }; partenaire: { id: string; nom: string; couleur: string }; operation: { id: string; libelle: string; cible: string; prixVariable: boolean }; cible: { refId: string; libelle: string }; deposee: { numero: string; statut: string } | null }[];
}

export function DeclarationsView({ partenaireId, onDeclarer }: { partenaireId?: string; onDeclarer?: (operationId: string, refId: string, periode: string) => void }) {
  const { user } = useAuth();
  const [periode, setPeriode] = useState(isoDay(new Date()).slice(0, 7));
  const q = useQuery({ queryKey: ["services", "declarations", periode, partenaireId ?? ""], queryFn: () => api<Attendues>(`services/declarations/attendues?periode=${periode}${partenaireId ? `&partenaireId=${partenaireId}` : ""}`) });
  const lignes = (q.data?.lignes ?? []).filter((l) => !partenaireId || l.partenaire.id === partenaireId);
  const manquantes = lignes.filter((l) => !l.deposee).length;
  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-3 border-b border-neutral-100 p-3">
        <label className="text-sm font-semibold" htmlFor="per">Période</label>
        <input id="per" type="month" className="input w-auto" value={periode} onChange={(e) => setPeriode(e.target.value || periode)} />
        <span className={`ml-auto text-sm font-semibold ${manquantes ? "text-amber-700" : "text-green-700"}`}>{manquantes ? `${manquantes} déclaration(s) obligatoire(s) manquante(s)` : "Toutes les déclarations obligatoires sont déposées"}</span>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={lignes.length === 0} emptyText="Aucune déclaration obligatoire mensuelle.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr>{user?.role !== "COOPERATIVE" && <th>Coopérative</th>}{!partenaireId && <th>Partenaire</th>}<th>Déclaration</th><th>Déclarant</th><th>État</th><th /></tr></thead>
            <tbody>
              {lignes.map((l, i) => (
                <tr key={i} className={l.deposee ? "" : "bg-amber-50/50"}>
                  {user?.role !== "COOPERATIVE" && <td>{l.cooperative.name}</td>}
                  {!partenaireId && <td><PartenaireBadge p={l.partenaire} /></td>}
                  <td>{l.operation.libelle}</td>
                  <td>{l.cible.libelle}</td>
                  <td>{l.deposee ? <span className="text-green-700">Déposée · {l.deposee.numero}</span> : <span className="font-semibold text-amber-700">À déposer</span>}</td>
                  <td className="text-right">{!l.deposee && onDeclarer && <button className="btn-primary px-3 py-1 text-xs" onClick={() => onDeclarer(l.operation.id, l.cible.refId, periode)}>Déclarer</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </section>
  );
}

/* ================================================================== */
/* Offres                                                               */
/* ================================================================== */

export function OffresView({ partenaireId, offres, canEdit, partenaire, onDemander }: { partenaireId: string; offres: Offre[]; canEdit: boolean; partenaire?: Partenaire; onDemander?: (operationId: string) => void }) {
  const [edit, setEdit] = useState<Offre | "new" | null>(null);
  const ops = partenaire?.operations ?? [];
  return (
    <section className="space-y-3">
      {canEdit && <div className="flex justify-end"><button className="btn-primary" onClick={() => setEdit("new")}>Nouvelle offre</button></div>}
      {offres.length === 0 ? (
        <p className="card p-8 text-center text-sm text-neutral-500">Aucune offre en cours.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {offres.map((o) => (
            <article key={o.id} className={`card p-5 ${o.actif && o.enCours !== false ? "" : "opacity-60"}`}>
              {(o.cashbackPourcent ?? 0) > 0 && <span className="mb-1 inline-block rounded-full bg-green-600 px-2 py-0.5 text-xs font-bold text-white">{o.cashbackPourcent} % cashback sur la cagnotte</span>}
              <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">🎁 {o.titre}</h3>{canEdit && <button className="text-sm font-semibold text-brand hover:underline" onClick={() => setEdit(o)}>Modifier</button>}</div>
              <TexteLong texte={o.description} lignes={3} className="mt-1 text-sm" />
              {o.noteInterne && <p className="mt-1 text-xs italic text-purple-700">Note interne : {o.noteInterne}</p>}
              {o.conditions && (
                <div className="mt-2 rounded-lg bg-neutral-50 px-3 py-2">
                  <p className="text-xs font-semibold text-neutral-600">Conditions</p>
                  <TexteLong texte={o.conditions} lignes={4} className="text-xs text-neutral-600" />
                </div>
              )}
              <p className="mt-2 text-xs text-neutral-500">{o.dateDebut || o.dateFin ? `Du ${fmtDate(o.dateDebut)} au ${fmtDate(o.dateFin)}` : "Offre permanente"}{!o.actif ? " · inactive" : ""} · {libelleDisponibilite(o.tousPointsVente, (o.pointsVente ?? []).map((x) => x.nom))}</p>
              {(o.operationIds ?? []).length > 0 && (
                <ul className="mt-3 divide-y divide-neutral-100 rounded-lg ring-1 ring-neutral-200">
                  {(o.operationIds ?? []).map((id) => ops.find((x) => x.id === id)).filter((x): x is Operation => !!x).map((op) => {
                    const ok = !partenaire || prerequisOk(op, partenaire);
                    const souscrite = op.type === "SOUSCRIPTION" && op.cible === "COOPERATIVE" && !!partenaire && souscriptionsCoop(partenaire).has(op.id);
                    const prerequis = op.prerequisId ? ops.find((x) => x.id === op.prerequisId) : null;
                    return (
                      <li key={op.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                        <span className="min-w-0 flex-1">
                          <Badge className={OP_COLOR[op.type]}>{OP_TYPE[op.type]}</Badge> <span className="font-medium">{op.libelle}</span>
                          <span className="block text-xs text-neutral-500">{op.gratuit ? "Gratuit" : `${op.prixReference ? `au lieu de ${ar(op.prixReference)} · ` : ""}${ar(op.prix)}`}{!ok && prerequis ? ` · après « ${prerequis.libelle} »` : ""}</span>
                        </span>
                        {onDemander && (souscrite ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Souscrite</Badge> : <button className="btn-primary px-3 py-1 text-xs" disabled={!ok || op.disponible === false} title={!ok ? "Souscription de la coopérative requise" : undefined} onClick={() => onDemander(op.id)}>{op.type === "DECLARATION" ? "Déclarer" : "Faire la demande"}</button>)}
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}
      {edit && <OffreForm partenaireId={partenaireId} o={edit === "new" ? null : edit} operations={ops} onClose={() => setEdit(null)} />}
    </section>
  );
}

function OffreForm({ partenaireId, o, operations, onClose }: { partenaireId: string; o: Offre | null; operations: Operation[]; onClose: () => void }) {
  const [opIds, setOpIds] = useState<string[]>(o?.operationIds ?? []);
  const [dispo, setDispo] = useState({ tous: o?.tousPointsVente ?? true, ids: (o?.pointsVente ?? []).map((x) => x.id) });
  const pvs = useQuery({ queryKey: ["services", "points-vente", partenaireId], queryFn: () => api<{ id: string; nom: string; ville: string | null }[]>(`services/partenaires/${partenaireId}/points-vente`) });
  const { user } = useAuth();
  const [note, setNote] = useState(o?.noteInterne ?? "");
  const qc = useQueryClient();
  const [f, setF] = useState({ titre: o?.titre ?? "", description: o?.description ?? "", conditions: o?.conditions ?? "", dateDebut: o?.dateDebut?.slice(0, 10) ?? "", dateFin: o?.dateFin?.slice(0, 10) ?? "", actif: o?.actif ?? true, cashbackPourcent: String(o?.cashbackPourcent ?? ""), produits: (o?.produits ?? []).join(", ") });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => { const b = { ...f, conditions: f.conditions || null, dateDebut: f.dateDebut || null, dateFin: f.dateFin || null, cashbackPourcent: f.cashbackPourcent ? Number(f.cashbackPourcent) : null, produits: f.produits.split(",").map((x) => x.trim().toUpperCase().replace(/[\s-]+/g, "_")).filter(Boolean), operationIds: opIds, tousPointsVente: dispo.tous, pointVenteIds: dispo.tous ? undefined : dispo.ids, ...(user?.role === "ADMIN" ? { noteInterne: note.trim() || null } : {}) }; return o ? put(`services/offres/${o.id}`, b) : post(`services/partenaires/${partenaireId}/offres`, b); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); },
    onError: (e) => setErr((e as Error).message),
  });
  return (
    <Modal title={o ? "Modifier l'offre" : "Nouvelle offre"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <input className="input" placeholder="Titre" aria-label="Titre" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} required />
        <textarea className="input" rows={3} placeholder="Description" aria-label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} required />
        <textarea className="input" rows={3} placeholder="Conditions (pièces, délais, rémunération…)" aria-label="Conditions" value={f.conditions} onChange={(e) => setF({ ...f, conditions: e.target.value })} />
        {user?.role === "ADMIN" && <label className="block text-xs text-purple-800">Note interne (super admin uniquement)<textarea className="input mt-1" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>}
        {operations.length > 0 && (
          <fieldset className="rounded-xl bg-neutral-50 p-3">
            <legend className="px-1 text-sm font-semibold">Opérations à demander depuis l'offre</legend>
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {operations.map((x) => <label key={x.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={opIds.includes(x.id)} onChange={() => setOpIds(opIds.includes(x.id) ? opIds.filter((y) => y !== x.id) : [...opIds, x.id])} /><Badge className={OP_COLOR[x.type]}>{OP_TYPE[x.type]}</Badge> {x.libelle}</label>)}
            </div>
          </fieldset>
        )}
        <ChoixPointsVente pointsVente={pvs.data ?? []} tous={dispo.tous} ids={dispo.ids} onChange={(tous, ids) => setDispo({ tous, ids })} objet="l'offre" />
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">Du<input type="date" className="input" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} /></label>
          <label className="text-sm">Au<input type="date" className="input" value={f.dateFin} onChange={(e) => setF({ ...f, dateFin: e.target.value })} /></label>
        </div>
        <div className="grid grid-cols-[120px_1fr] gap-3">
          <label className="text-sm">Cashback (%)<input type="number" min={0} max={100} step={0.5} className="input" value={f.cashbackPourcent} onChange={(e) => setF({ ...f, cashbackPourcent: e.target.value })} /></label>
          <label className="text-sm">Produits concernés<input className="input" placeholder="LUBRIFIANT, LAVE_GLACE…" value={f.produits} onChange={(e) => setF({ ...f, produits: e.target.value })} /></label>
        </div>
        <p className="text-xs text-neutral-500">Avec un cashback, le montant est crédité sur la cagnotte de la carte du client à chaque achat, utilisable pour ses achats futurs.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Offre active</label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Revenus (coopérative) et rapport (CPP, partenaire)                   */
/* ================================================================== */

interface Revenus {
  annee: number;
  totaux: { acquis: number; enAttente: number; montantServices: number };
  mois: { mois: string; acquis: number; enAttente: number }[];
  parPartenaire: { partenaire: string; couleur: string; demandes: number; montant: number; commission: number }[];
}

export function RevenusView({ partenaireId }: { partenaireId?: string }) {
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const q = useQuery({ queryKey: ["services", "revenus", annee, partenaireId ?? ""], queryFn: () => api<Revenus>(`services/revenus?annee=${annee}${partenaireId ? `&partenaireId=${partenaireId}` : ""}`) });
  const r = q.data;
  const max = Math.max(1, ...(r?.mois.map((m) => m.acquis + m.enAttente) ?? [1]));
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      {r && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button className="btn-ghost px-3" onClick={() => setAnnee(annee - 1)} aria-label="Année précédente">‹</button>
            <span className="font-semibold">{annee}</span>
            <button className="btn-ghost px-3" onClick={() => setAnnee(annee + 1)} aria-label="Année suivante">›</button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card p-4"><p className="text-2xl font-bold text-green-700">{ar(r.totaux.acquis)}</p><p className="text-xs text-neutral-500">Commissions acquises (reversées)</p></div>
            <div className="card p-4"><p className="text-2xl font-bold text-amber-700">{ar(r.totaux.enAttente)}</p><p className="text-xs text-neutral-500">En attente de paiement ou de reversement</p></div>
            <div className="card p-4"><p className="text-2xl font-bold">{ar(r.totaux.montantServices)}</p><p className="text-xs text-neutral-500">Montant des services demandés</p></div>
          </div>
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Commissions de la coopérative par mois</h2>
            <div className="flex h-44 items-end gap-2" role="img" aria-label="Commissions par mois">
              {r.mois.map((m) => (
                <div key={m.mois} className="flex flex-1 flex-col items-center gap-1" title={`${m.mois} : acquis ${ar(m.acquis)}, en attente ${ar(m.enAttente)}`}>
                  <div className="flex w-full flex-col justify-end" style={{ height: 130 }}>
                    <div className="w-full rounded-t-sm bg-amber-300" style={{ height: `${(m.enAttente / max) * 130}px` }} />
                    <div className="w-full bg-green-600" style={{ height: `${(m.acquis / max) * 130}px` }} />
                  </div>
                  <span className="text-[11px] capitalize text-neutral-500">{new Date(`${m.mois}-15`).toLocaleDateString("fr-FR", { month: "short" })}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-neutral-500"><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-green-600" /> acquises · <span className="mx-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-300" /> en attente</p>
          </section>
          {!partenaireId && (
            <section className="card overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Partenaire</th><th className="text-right">Demandes</th><th className="text-right">Montant</th><th className="text-right">Votre commission</th></tr></thead>
                <tbody>{r.parPartenaire.map((p) => <tr key={p.partenaire}><td><PartenaireBadge p={{ nom: p.partenaire, couleur: p.couleur }} /></td><td className="text-right">{p.demandes}</td><td className="text-right">{ar(p.montant)}</td><td className="text-right font-semibold">{ar(p.commission)}</td></tr>)}</tbody>
              </table>
            </section>
          )}
        </div>
      )}
    </QueryState>
  );
}

type Agg = { demandes: number; montant: number; encaisse: number; aEncaisser: number; comCpp: number; comCoop: number; comIntermediaire: number; netPartenaire: number; reverse: number; aReverser: number };
interface Rapport {
  total: Agg;
  parPartenaire: (Agg & { nom: string; couleur: string })[];
  parCooperative: (Agg & { nom: string })[];
  parIntermediaire: { nom: string; commission: number }[];
}

export function RapportView({ partenaireId }: { partenaireId?: string }) {
  const y = new Date().getFullYear();
  const [from, setFrom] = useState(`${y}-01-01`);
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const q = useQuery({ queryKey: ["services", "rapport", from, to, partenaireId ?? ""], queryFn: () => api<Rapport>(`services/rapport?from=${from}&to=${to}${partenaireId ? `&partenaireId=${partenaireId}` : ""}`) });
  const r = q.data;
  const ligne = (a: Agg) => [a.demandes, ar(a.montant), ar(a.encaisse), ar(a.aEncaisser), ar(a.comCpp), ar(a.comCoop), ar(a.comIntermediaire), ar(a.netPartenaire), ar(a.aReverser)];
  const entete = ["Demandes", "Montant", "Encaissé", "À encaisser", "Com. CPP", "Com. coop.", "Com. interm.", "Net partenaire", "À reverser"];
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-end gap-3 p-3">
        <label className="text-xs">Du<input type="date" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-xs">Au<input type="date" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <p className="text-xs text-neutral-500">Demandes hors rejets et annulations, selon leur date de dépôt.</p>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {r && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {([["Montant des prestations", r.total.montant, ""], ["Encaissé", r.total.encaisse, "text-green-700"], ["À encaisser", r.total.aEncaisser, "text-amber-700"], ["Commissions CPP", r.total.comCpp, "text-brand"], ["À reverser", r.total.aReverser, "text-amber-700"]] as const).map(([l, v, c]) => (
                <div key={l} className="card p-4"><p className={`text-xl font-bold ${c}`}>{ar(v)}</p><p className="text-xs text-neutral-500">{l}</p></div>
              ))}
            </div>
            {!partenaireId && (
              <section className="card overflow-x-auto">
                <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Par partenaire</h2>
                <table className="table-base"><thead><tr><th>Partenaire</th>{entete.map((h) => <th key={h} className="text-right">{h}</th>)}</tr></thead>
                  <tbody>{r.parPartenaire.map((p) => <tr key={p.nom}><td><PartenaireBadge p={p} /></td>{ligne(p).map((v, i) => <td key={i} className="text-right">{v}</td>)}</tr>)}</tbody></table>
              </section>
            )}
            <section className="card overflow-x-auto">
              <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Par coopérative</h2>
              <table className="table-base"><thead><tr><th>Coopérative</th>{entete.map((h) => <th key={h} className="text-right">{h}</th>)}</tr></thead>
                <tbody>{r.parCooperative.map((c) => <tr key={c.nom}><td className="font-semibold">{c.nom}</td>{ligne(c).map((v, i) => <td key={i} className="text-right">{v}</td>)}</tr>)}</tbody></table>
            </section>
            {r.parIntermediaire.length > 0 && (
              <section className="card p-5">
                <h2 className="mb-2 font-semibold">Commissions des intermédiaires (gares)</h2>
                <ul className="text-sm">{r.parIntermediaire.map((i) => <li key={i.nom} className="flex justify-between border-b border-neutral-100 py-1"><span>{i.nom}</span><strong>{ar(i.commission)}</strong></li>)}</ul>
              </section>
            )}
          </>
        )}
      </QueryState>
    </div>
  );
}
