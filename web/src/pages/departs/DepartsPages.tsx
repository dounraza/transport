import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Search } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, PageHeader, Pager, QueryState, useDebounced } from "../../components/ui";
import { Actions, ManifesteDoc, QuitusDoc } from "./Documents";
import { ar, lienPublic, QUITUS_STATUT, type Controle, type Manifeste, type Quitus } from "./types";

const fmtDate = (d: string) => new Date(d).toLocaleDateString("fr-FR");

/* ------------------------------------------------------------------ */
/* Manifestes                                                           */
/* ------------------------------------------------------------------ */

interface ManifesteLigne {
  id: string;
  numero: string;
  createdAt: string;
  manifoldDay: string;
  passengerCount: number;
  vehicule: { numero: string };
  chauffeur: { nom: string; prenom: string | null };
  ligne: { origine: { name: string }; destination: { name: string } };
  versement: { statut: "A_VERSER" | "VERSE" } | null;
  quitus: { statut: Quitus["statut"] } | null;
}

export function ManifestesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const s = useDebounced(search);
  useEffect(() => setPage(1), [s]);
  const q = useQuery({ queryKey: ["departs", "manifestes", page, s], queryFn: () => api<{ total: number; pageSize: number; items: ManifesteLigne[] }>(`manifestes?page=${page}&pageSize=20&search=${encodeURIComponent(s)}`), placeholderData: keepPreviousData });
  return (
    <>
      <PageHeader title="Manifestes" subtitle="Ordres de mission émis au départ imminent : passagers, destinations, arrêts intermédiaires" />
      <div className="card mb-4 p-3"><div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" /><input className="input pl-9" placeholder="N° de manifeste ou véhicule" aria-label="Rechercher" value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.items.length === 0} emptyText="Aucun manifeste : lancez un départ depuis le planning (bouton « Gérer »).">
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>N°</th><th>Départ</th><th>Trajet</th><th>Véhicule</th><th>Chauffeur</th><th className="text-right">Passagers</th><th>Versement</th><th>Quitus</th></tr></thead>
            <tbody>
              {q.data?.items.map((m) => (
                <tr key={m.id}>
                  <td><Link className="font-mono text-sm font-semibold text-brand hover:underline" to={`/departs/manifestes/${m.id}`}>{m.numero}</Link></td>
                  <td>{fmtDate(m.manifoldDay)}</td>
                  <td>{m.ligne.origine.name} → {m.ligne.destination.name}</td>
                  <td>{m.vehicule.numero}</td>
                  <td>{m.chauffeur.prenom ?? ""} {m.chauffeur.nom}</td>
                  <td className="text-right">{m.passengerCount}</td>
                  <td>{m.versement ? (m.versement.statut === "VERSE" ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Versé</Badge> : <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20">À verser</Badge>) : "—"}</td>
                  <td>{m.quitus ? <Badge className={QUITUS_STATUT[m.quitus.statut][1]}>{QUITUS_STATUT[m.quitus.statut][0]}</Badge> : <span className="text-xs text-neutral-400">non demandé</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {q.data && <Pager page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
        </div>
      </QueryState>
    </>
  );
}

export function ManifestePage() {
  const { id = "" } = useParams();
  const q = useQuery({ queryKey: ["departs", "manifeste", id], queryFn: () => api<Manifeste & { jeton: string | null }>(`manifestes/${id}`) });
  const m = q.data;
  return (
    <>
      <Link to="/departs/manifestes" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-neutral-500 hover:text-brand print:hidden"><ArrowLeft className="h-4 w-4" /> Manifestes</Link>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {m && (
          <>
            <Actions telephone={m.chauffeur.telephone} texte={`Manifeste ${m.numero} — ${m.trajet.origine} → ${m.trajet.destination}, ${m.vehicule.numero}${m.jeton ? ` : ${lienPublic("manifeste", m.jeton)}` : ""}`} />
            <div className="card print:shadow-none print:ring-0"><ManifesteDoc m={m} jeton={m.jeton} /></div>
          </>
        )}
      </QueryState>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Versements                                                           */
/* ------------------------------------------------------------------ */

interface Versement {
  id: string;
  numero: string;
  statut: "A_VERSER" | "VERSE";
  payeur: string;
  modeleNom: string | null;
  nbPassagers: number;
  recette: number;
  reference: string | null;
  verseLe: string | null;
  versePar: string | null;
  createdAt: string;
  repartition: { systeme: number; gains: { cooperative: number; chauffeur: number; proprietaire: number }; aReglerParProprietaire: number; versements: { beneficiaire: string; montant: number; detail: string }[] };
  departure: { id: string; date: string; heure: string | null; clotureLe: string | null; ligne: { origine: { name: string }; destination: { name: string } }; vehicule: { numero: string } | null };
  manifest: { numero: string } | null;
}
const BENEF: Record<string, string> = { PLATEFORME: "Plateforme", COOPERATIVE: "Coopérative", CHAUFFEUR: "Chauffeur", PROPRIETAIRE: "Propriétaire" };

export function VersementsPage() {
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const qc = useQueryClient();
  const [statut, setStatut] = useState("A_VERSER");
  const [page, setPage] = useState(1);
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  useEffect(() => setPage(1), [statut]);
  const q = useQuery({ queryKey: ["departs", "versements", statut, page], queryFn: () => api<{ total: number; pageSize: number; aVerser: { nombre: number; recette: number }; items: Versement[] }>(`versements?statut=${statut}&page=${page}&pageSize=20`), placeholderData: keepPreviousData });
  const verser = useMutation({ mutationFn: (id: string) => put(`versements/${id}/verser`, { reference: refs[id] ?? "" }), onSuccess: () => { setErr(""); qc.invalidateQueries({ queryKey: ["departs"] }); }, onError: (e: Error) => setErr(e.message) });
  return (
    <>
      <PageHeader title="Versements" subtitle="Demandes de versement créées avec chaque manifeste, selon les règles de versement du véhicule (coopérative ou gare)" />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {([["A_VERSER", "À verser"], ["VERSE", "Versés"], ["", "Tous"]] as const).map(([k, l]) => <button key={k || "tous"} aria-pressed={statut === k} onClick={() => setStatut(k)} className={statut === k ? "btn-primary px-3 py-1.5" : "btn-ghost px-3 py-1.5"}>{l}</button>)}
        {q.data && <span className="ml-auto text-sm text-neutral-500">{q.data.aVerser.nombre} versement(s) à faire · recette {ar(q.data.aVerser.recette)}</span>}
      </div>
      {err && <p role="alert" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.items.length === 0} emptyText="Aucun versement.">
        <div className="grid gap-3 lg:grid-cols-2">
          {q.data?.items.map((v) => (
            <article key={v.id} className="card p-4 text-sm">
              <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono font-semibold">{v.numero}</p>
                  <p className="text-neutral-500">{v.departure.ligne.origine.name} → {v.departure.ligne.destination.name} · {fmtDate(v.departure.date)} {v.departure.heure ?? ""} · {v.departure.vehicule?.numero}{v.manifest ? ` · ${v.manifest.numero}` : ""}</p>
                </div>
                {v.statut === "VERSE" ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Versé</Badge> : <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20">À verser</Badge>}
              </div>
              <p className="mb-2">{v.nbPassagers} passager(s) · recette <strong>{ar(v.recette)}</strong> · versements par <strong>{v.payeur}</strong>{v.modeleNom ? ` · modèle « ${v.modeleNom} »` : ""}</p>
              <ul className="space-y-0.5 rounded-lg bg-neutral-50 p-2">
                {v.repartition.versements.map((x) => <li key={x.beneficiaire} className="flex justify-between gap-2"><span>{BENEF[x.beneficiaire] ?? x.beneficiaire}<span className="block text-[11px] text-neutral-500">{x.detail}</span></span><strong>{ar(x.montant)}</strong></li>)}
                {v.repartition.aReglerParProprietaire > 0 && <li className="text-xs text-neutral-500">Commissions réglées ensuite par le propriétaire : {ar(v.repartition.aReglerParProprietaire)}</li>}
              </ul>
              {v.statut === "VERSE" ? (
                <p className="mt-2 text-xs text-neutral-500">Versé le {fmtDate(v.verseLe!)}{v.versePar ? ` par ${v.versePar}` : ""} · réf. {v.reference}{v.departure.clotureLe ? " · véhicule clôturé" : " · clôture à faire depuis « Gérer »"}</p>
              ) : canEdit && (
                <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); verser.mutate(v.id); }}>
                  <input className="input flex-1 py-1" placeholder="Référence (MVola, virement, reçu…)" aria-label={`Référence du versement ${v.numero}`} value={refs[v.id] ?? ""} onChange={(e) => setRefs({ ...refs, [v.id]: e.target.value })} required />
                  <button className="btn-primary py-1" disabled={verser.isPending}>Marquer versé</button>
                </form>
              )}
            </article>
          ))}
        </div>
        {q.data && <div className="card mt-4"><Pager page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} /></div>}
      </QueryState>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Quitus                                                               */
/* ------------------------------------------------------------------ */

export function QuitusListePage() {
  const { user } = useAuth();
  const [statut, setStatut] = useState(user?.role === "PARTENAIRE" ? "A_CONTROLER" : "");
  const q = useQuery({ queryKey: ["departs", "quitus", statut], queryFn: () => api<Quitus[]>(`quitus?statut=${statut}`) });
  return (
    <>
      <PageHeader title="Quitus" subtitle={user?.role === "PARTENAIRE" ? "Demandes de quitus des coopératives : contrôles visuels et validation par l'opérateur ATT" : "Demandes de quitus envoyées à l'ATT à la clôture des véhicules"} />
      <div className="mb-4 flex gap-2">
        {([["A_CONTROLER", "À contrôler"], ["VALIDE", "Validés"], ["REFUSE", "Refusés"], ["", "Tous"]] as const).map(([k, l]) => <button key={k || "tous"} aria-pressed={statut === k} onClick={() => setStatut(k)} className={statut === k ? "btn-primary px-3 py-1.5" : "btn-ghost px-3 py-1.5"}>{l}</button>)}
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun quitus.">
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>N°</th><th>Coopérative</th><th>Véhicule</th><th>Départ</th><th>Papiers</th><th>Contrôles</th><th>Statut</th></tr></thead>
            <tbody>
              {q.data?.map((x) => (
                <tr key={x.id}>
                  <td><Link className="font-mono text-sm font-semibold text-brand hover:underline" to={`/departs/quitus/${x.id}`}>{x.numero}</Link><span className="block text-xs text-neutral-500">{x.demande?.numero}</span></td>
                  <td>{x.depart.cooperative}</td>
                  <td>{x.depart.vehicule}</td>
                  <td className="text-sm">{x.depart.trajet.origine} → {x.depart.trajet.destination}<span className="block text-xs text-neutral-500">{fmtDate(x.depart.date)} {x.depart.heure ?? ""}</span></td>
                  <td className="text-sm">{x.papiers.filter((p) => p.statut === "OK").length} / {x.papiers.length} OK</td>
                  <td className="text-sm">{x.controles.filter((p) => p.statut === "OK").length} / {x.controles.length} OK{x.controles.some((c) => c.statut === "A_FAIRE") ? <span className="block text-xs text-amber-700">à faire</span> : null}</td>
                  <td><Badge className={QUITUS_STATUT[x.statut][1]}>{QUITUS_STATUT[x.statut][0]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </>
  );
}

export function QuitusPage() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const operateur = user?.role === "PARTENAIRE" || user?.role === "ADMIN";
  const q = useQuery({ queryKey: ["departs", "quitus", "detail", id], queryFn: () => api<Quitus>(`quitus/${id}`) });
  const x = q.data;
  return (
    <>
      <Link to={user?.role === "PARTENAIRE" ? "/espace/demandes?onglet=demandes" : "/departs/quitus"} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-neutral-500 hover:text-brand print:hidden"><ArrowLeft className="h-4 w-4" /> Quitus</Link>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {x && (
          <div className={`grid gap-4 ${operateur && x.statut === "A_CONTROLER" ? "xl:grid-cols-[1fr_400px]" : ""}`}>
            <div>
              {x.statut === "VALIDE" && <Actions telephone={x.depart.telephoneChauffeur} texte={`Quitus ${x.numero} — ${x.depart.vehicule}, ${x.depart.trajet.origine} → ${x.depart.trajet.destination}${x.jeton ? ` : ${lienPublic("quitus", x.jeton)}` : ""}`} />}
              <div className="card print:shadow-none print:ring-0"><QuitusDoc q={x} /></div>
            </div>
            {operateur && x.statut === "A_CONTROLER" && <ControleQuitus q={x} />}
          </div>
        )}
      </QueryState>
    </>
  );
}

/** Opérateur ATT : saisie des contrôles visuels, puis validation (QR) ou refus motivé. */
export function ControleQuitus({ q }: { q: Quitus }) {
  const qc = useQueryClient();
  const [ctl, setCtl] = useState<Controle[]>(q.controles);
  const [motif, setMotif] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["departs"] }); qc.invalidateQueries({ queryKey: ["services"] }); };
  const save = useMutation({ mutationFn: () => put<Quitus>(`quitus/${q.id}/controles`, { controles: ctl.map((c) => ({ code: c.code, statut: c.statut, observation: c.observation ?? null })) }), onSuccess: () => { setMsg({ ok: true, text: "Contrôles enregistrés." }); refresh(); }, onError: (e: Error) => setMsg({ ok: false, text: e.message }) });
  const decision = useMutation({
    mutationFn: async (d: "VALIDER" | "REFUSER") => {
      await put(`quitus/${q.id}/controles`, { controles: ctl.map((c) => ({ code: c.code, statut: c.statut, observation: c.observation ?? null })) });
      return post<Quitus>(`quitus/${q.id}/decision`, { decision: d, motif: motif || undefined });
    },
    onSuccess: (r) => { setMsg({ ok: true, text: r.statut === "VALIDE" ? "Quitus validé : QR généré, prêt à imprimer et partager." : "Quitus refusé." }); refresh(); },
    onError: (e: Error) => setMsg({ ok: false, text: e.message }),
  });
  const papiersKo = q.papiers.filter((p) => p.statut !== "OK");
  return (
    <section className="card h-fit p-5 print:hidden">
      <h2 className="mb-1 font-semibold">Contrôle du véhicule (opérateur ATT)</h2>
      {papiersKo.length > 0 && <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Papiers non conformes : {papiersKo.map((p) => p.libelle).join(", ")} — le quitus ne peut pas être validé.</p>}
      <ul className="space-y-3">
        {ctl.map((c, i) => (
          <li key={c.code}>
            <p className="text-sm font-semibold">{c.libelle}</p>
            <div className="mt-1 flex gap-1" role="group" aria-label={c.libelle}>
              {(["A_FAIRE", "OK", "KO"] as const).map((s) => (
                <button key={s} type="button" aria-pressed={c.statut === s} onClick={() => setCtl(ctl.map((x, j) => (j === i ? { ...x, statut: s } : x)))} className={`flex-1 rounded-lg px-2 py-1 text-xs font-semibold ring-1 ${c.statut === s ? (s === "OK" ? "bg-green-600 text-white ring-green-600" : s === "KO" ? "bg-red-600 text-white ring-red-600" : "bg-neutral-700 text-white ring-neutral-700") : "ring-neutral-200"}`}>
                  {s === "A_FAIRE" ? "À faire" : s === "OK" ? "Conforme" : "Non conforme"}
                </button>
              ))}
            </div>
            <input className="input mt-1 py-1 text-xs" placeholder="Observation" aria-label={`Observation ${c.libelle}`} value={c.observation ?? ""} onChange={(e) => setCtl(ctl.map((x, j) => (j === i ? { ...x, observation: e.target.value } : x)))} />
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-2">
        <button className="btn-ghost w-full" disabled={save.isPending} onClick={() => save.mutate()}>Enregistrer les contrôles</button>
        <button className="btn-primary w-full" disabled={decision.isPending || papiersKo.length > 0 || ctl.some((c) => c.statut !== "OK")} onClick={() => decision.mutate("VALIDER")}>Valider le quitus</button>
        <div className="flex gap-2">
          <input className="input flex-1 py-1" placeholder="Motif du refus" aria-label="Motif du refus" value={motif} onChange={(e) => setMotif(e.target.value)} />
          <button className="btn-ghost text-brand" disabled={decision.isPending || motif.trim().length < 3} onClick={() => window.confirm("Refuser ce quitus ?") && decision.mutate("REFUSER")}>Refuser</button>
        </div>
      </div>
      {msg && <p role="alert" className={`mt-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-brand-soft text-brand-dark"}`}>{msg.text}</p>}
    </section>
  );
}

/** Dans une demande de service « Quitus » : lien vers le contrôle. */
export function LienQuitusDemande({ demandeId }: { demandeId: string }) {
  const q = useQuery({ queryKey: ["departs", "quitus", "demande", demandeId], queryFn: () => api<Quitus[]>(`quitus?demandeId=${demandeId}`) });
  const x = q.data?.[0];
  if (!x) return null;
  return (
    <Link to={`/departs/quitus/${x.id}`} className="flex items-center justify-between gap-2 rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-800 hover:ring-1 hover:ring-blue-300">
      <span>Quitus <span className="font-mono">{x.numero}</span> — {x.controles.filter((c) => c.statut === "OK").length}/{x.controles.length} contrôles visuels conformes</span>
      <Badge className={QUITUS_STATUT[x.statut][1]}>{x.statut === "A_CONTROLER" ? "Ouvrir le contrôle" : QUITUS_STATUT[x.statut][0]}</Badge>
    </Link>
  );
}
