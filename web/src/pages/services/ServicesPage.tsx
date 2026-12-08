import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CheckCircle2, CreditCard, ExternalLink, FileSignature, Mail, MessageSquare, Paperclip, Plus, Upload } from "lucide-react";
import { DemandeLocalModal } from "../locaux/MesLocaux";
import { api, post } from "../../api";
import { Badge, Modal, PageHeader, QueryState, TexteLong } from "../../components/ui";
import { AdhesionsView, DeclarationsView, DemandesTable, envoyer, OffresView, PartenaireBadge, RevenusView, Visuel } from "./shared";
import { AGREMENT, prerequisOk } from "./types";
import { ADHESION, ar, CATEGORIE, CIBLE, com, commissionsOffre, fichierUrl, fmtCom, fmtDate, MODE_PAIEMENT_OP, OP_COLOR, OP_TYPE, PERIODICITE, prixOp, prixPublic, tarifUsage, type Categorie, type ModePaiementOp, type Operation, type Partenaire } from "./types";
import { RelevesView } from "./Distribution";
import { PointsVenteView } from "./PointsVente";
import { CreneauPicker } from "./Prestation";
import { libelleDisponibilite } from "./ChoixPointsVente";
import { CagnotteView, envoyerPieces, PiecesDemande, piecesManquantes, type PiecesSaisie } from "./Pieces";

const usePartenaires = () => useQuery({ queryKey: ["services", "partenaires"], queryFn: () => api<Partenaire[]>("services/partenaires") });

/* ================================================================== */
/* Catalogue : cartes des services                                      */
/* ================================================================== */

export function ServicesPage() {
  const q = usePartenaires();
  const navigate = useNavigate();
  const [cat, setCat] = useState<Categorie | "">("");
  const list = (q.data ?? []).filter((p) => !cat || p.categorie === cat);
  const cats = [...new Set((q.data ?? []).map((p) => p.categorie))];
  return (
    <>
      <PageHeader title="Services" subtitle="Carburant, assurance, banque, santé, démarches administratives, loisirs… : adhérez et gérez les services pour vos membres et vos véhicules" />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Catégorie">
        <button aria-pressed={!cat} className={!cat ? "btn-primary px-3 py-1.5" : "btn-ghost px-3 py-1.5"} onClick={() => setCat("")}>Tous</button>
        {cats.map((c) => <button key={c} aria-pressed={cat === c} className={cat === c ? "btn-primary px-3 py-1.5" : "btn-ghost px-3 py-1.5"} onClick={() => setCat(c)}>{CATEGORIE[c]}</button>)}
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={list.length === 0} emptyText="Aucun service disponible.">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => {
            const st = p.adhesion?.statut;
            const offres = p.offres.filter((o) => o.enCours).length;
            return (
              <button key={p.id} onClick={() => navigate(`/services/${p.id}`)} className="card group flex flex-col overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-brand">
                <div className="relative">
                  <Visuel p={p} />
                  <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-neutral-800">{CATEGORIE[p.categorie]}</span>
                  {offres > 0 && <span className="absolute right-3 top-3 rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white">🎁 {offres} offre{offres > 1 ? "s" : ""}</span>}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h2 className="font-semibold">{p.nom}</h2>
                  <p className="mt-1 line-clamp-3 flex-1 text-sm text-neutral-500">{p.description ?? "—"}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {st ? <Badge className={ADHESION[st][1]}>{ADHESION[st][0]}</Badge> : <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">Non adhérent</Badge>}
                    <span className="text-sm font-semibold text-brand group-hover:underline">{st === "ACTIVE" ? "Gérer le service →" : st ? "Voir mon dossier →" : "Découvrir et adhérer →"}</span>
                  </div>
                  {st === "ACTIVE" && !p.adhesion!.conditionsAJour && <p className="mt-2 text-xs font-semibold text-amber-700">Nouvelles conditions à signer</p>}
                </div>
              </button>
            );
          })}
        </div>
      </QueryState>
    </>
  );
}

/* ================================================================== */
/* Page d'un service : adhésion guidée ou espace du service             */
/* ================================================================== */

const ONGLETS = [
  ["operations", "Opérations"],
  ["offres", "Offres"],
  ["demandes", "Demandes"],
  ["declarations", "Déclarations"],
  ["adhesion", "Adhésion et membres"],
  ["points", "Points de vente"],
  ["cagnotte", "Cagnotte"],
  ["revenus", "Revenus"],
] as const;

/** Onglets utiles pour ce partenaire (pas d'onglet vide). */
const ongletsUtiles = (p: Partenaire) =>
  ONGLETS.filter(([k]) =>
    k === "offres" ? p.offres.length > 0
      : k === "declarations" ? p.operations.some((o) => o.type === "DECLARATION")
        : k === "points" ? p.pointsVente.length > 0
          : k === "cagnotte" ? p.offres.some((o) => (o.cashbackPourcent ?? 0) > 0)
            : true,
  );

/** Prix d'une offre : prix barré, prix public (commissions ajoutées comprises) et origine du prix. */
function PrixOffre({ o }: { o: Operation }) {
  if (o.locationLocal) return <span className="font-semibold">Loyer mensuel selon le local</span>;
  if (o.gratuit || o.prixVariable || o.quantiteVariable) return <span className="font-semibold">{prixOp(o)}</span>;
  return (
    <span className="font-semibold">
      {o.prixReference ? <s className="mr-1 text-xs font-normal text-neutral-400">{ar(o.prixReference)}</s> : null}
      {ar(prixPublic(o))}
      {o.modeCalcul === "AJOUTEES" && <span className="block text-[11px] font-normal text-neutral-500">dont {ar(o.prix)} pour le partenaire</span>}
    </span>
  );
}

/** Étiquettes : offre réservée (accord de distribution), livraison, assurance voyageur. */
function EtiquettesOffre({ o }: { o: Operation }) {
  return (
    <>
      {o.accord && <Badge className="ml-1 bg-emerald-50 text-emerald-700 ring-emerald-600/20">Offre spéciale {o.accord.organisation.sigle ?? o.accord.organisation.nom}</Badge>}
      {o.optionVoyage && <Badge className="ml-1 bg-teal-50 text-teal-700 ring-teal-600/20">{ar(o.optionVoyage.prixPartenaire + o.optionVoyage.partCooperative + o.optionVoyage.partGare + o.optionVoyage.partCpp)} / passager</Badge>}
    </>
  );
}

/** Page d'un service (partenaire) ; intégrable dans un autre écran avec partenaireId (sans lien de retour). */
export function ServicePage({ partenaireId, integree = false }: { partenaireId?: string; integree?: boolean } = {}) {
  const params0 = useParams();
  const id = partenaireId ?? params0.id ?? "";
  const [params, setParams] = useSearchParams();
  const q = usePartenaires();
  const p = q.data?.find((x) => x.id === id);
  const cppCredit = Boolean(p && [p.code, p.nom].some((value) => String(value ?? "").trim().toUpperCase().replace(/[\s_]+/g, "-") === "CPP-CREDIT"));
  const credit = useQuery({
    queryKey: ["sms", "credit"],
    queryFn: () => api<{ solde: number; idAdelya: string | null; adherente: boolean }>("sms/credit"),
    enabled: cppCredit && p?.adhesion?.statut === "ACTIVE",
  });
  const [demande, setDemande] = useState<{ operationId?: string; refId?: string; periode?: string } | null>(null);
  const ongletDemande = params.get("onglet") === "membres" ? "adhesion" : params.get("onglet") === "releves" ? "revenus" : params.get("onglet");
  const onglet = ONGLETS.find(([k]) => k === ongletDemande)?.[0] ?? "operations";

  // Ouverture directe d'une demande (depuis « Gestion des documents »)
  useEffect(() => {
    const op = params.get("operation");
    if (op && p?.adhesion?.statut === "ACTIVE") {
      setDemande({ operationId: op, refId: params.get("ref") ?? undefined });
      setParams({ onglet: "demandes" }, { replace: true });
    }
  }, [params, p, setParams]);

  return (
    <>
      {!integree && <Link to="/services" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-neutral-500 hover:text-brand"><ArrowLeft className="h-4 w-4" /> Tous les services</Link>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={!!q.data && !p} emptyText="Service introuvable.">
        {p && (
          <>
            <header className="card mb-4 flex flex-wrap items-center gap-4 overflow-hidden p-0">
              <div className="w-full shrink-0 sm:w-48"><Visuel p={p} className="h-28" /></div>
              <div className="min-w-0 flex-1 px-5 py-3 sm:px-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand">{CATEGORIE[p.categorie]}</p>
                <h1 className="text-2xl font-bold">{p.nom}</h1>
                <TexteLong texte={p.description} className="text-sm text-neutral-500" />
              </div>
              <div className="px-5 pb-3 sm:pb-0">{p.adhesion ? <Badge className={ADHESION[p.adhesion.statut][1]}>{ADHESION[p.adhesion.statut][0]}</Badge> : <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">Non adhérent</Badge>}</div>
            </header>
            {p.adhesion?.statut === "ACTIVE" ? (
              <>
                {!p.adhesion.conditionsAJour && <Resignature p={p} />}
                {p.siteExterne && (
                  <a href={p.siteExterne} target="_blank" rel="noreferrer" className="card mb-4 flex items-center justify-between gap-3 p-4 hover:ring-brand/40">
                    <span className="text-sm"><strong>Définissez vos prestations</strong> (tarifs, zones, horaires) sur la plateforme du partenaire : <span className="text-brand">{p.siteExterne.replace(/^https?:\/\//, "")}</span></span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-brand" aria-hidden />
                  </a>
                )}
                {cppCredit && <section className="card mb-4 flex items-center justify-between gap-4 border-brand/20 bg-brand/5 p-4">
                  <div>
                    <p className="text-sm font-semibold">Crédit SMS CPP-CREDIT</p>
                    <p className="text-xs text-neutral-500">Solde disponible pour votre coopérative</p>
                  </div>
                  <strong className="text-2xl text-brand">{credit.isLoading ? "…" : `${(credit.data?.solde ?? 0).toLocaleString("fr-FR")} SMS`}</strong>
                </section>}
                <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
                  <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
                    {ongletsUtiles(p).map(([k, l]) => <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setParams({ onglet: k }, { replace: true })} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>)}
                  </div>
                </nav>
                {onglet === "operations" && <OperationsListe p={p} onDemander={(operationId) => setDemande({ operationId })} />}
                {onglet === "adhesion" && (
                  <div className="space-y-4">
                    <AdhesionsView partenaireId={p.id} />
                    <DemandesTable partenaireId={p.id} typeFixe="SOUSCRIPTION" />
                    <DemandesTable partenaireId={p.id} typeFixe="RESILIATION" />
                  </div>
                )}
                {onglet === "demandes" && <DemandesTable partenaireId={p.id} typesExclus={["DECLARATION"]} onNouvelle={() => setDemande({})} />}
                {onglet === "declarations" && (
                  <div className="space-y-4">
                    <DeclarationsView partenaireId={p.id} onDeclarer={(operationId, refId, periode) => setDemande({ operationId, refId, periode })} />
                    <DemandesTable partenaireId={p.id} typeFixe="DECLARATION" onNouvelle={() => setDemande({})} />
                  </div>
                )}
                {onglet === "offres" && <OffresView partenaireId={p.id} offres={p.offres} canEdit={false} partenaire={p} onDemander={(operationId) => setDemande({ operationId })} />}
                {onglet === "points" && <PointsVenteView p={p} canEdit={false} />}
                {onglet === "cagnotte" && <CagnotteView p={p} />}
                {onglet === "revenus" && <div className="space-y-4"><RevenusView partenaireId={p.id} /><RelevesView partenaireId={p.id} /></div>}
              </>
            ) : (
              <AdhesionWizard p={p} />
            )}
            {demande && (p.operations.find((o) => o.id === demande.operationId)?.locationLocal
              ? <DemandeLocalModal onClose={() => setDemande(null)} />
              : <NouvelleDemande p={p} prefill={demande} onClose={() => setDemande(null)} />)}
          </>
        )}
      </QueryState>
    </>
  );
}

function OperationsListe({ p, onDemander }: { p: Partenaire; onDemander?: (operationId: string) => void }) {
  const details = (o: Partenaire["operations"][number]) => [o.delaiJours ? `traitement ${o.delaiJours} j` : "", o.typeDocument ? `délivre : ${o.typeDocument.libelle}` : "", o.livraison ? "livraison gare ou agence" : "", p.pointsVente.length && o.tousPointsVente === false ? libelleDisponibilite(false, p.pointsVente.filter((pv) => o.pointVenteIds?.includes(pv.id)).map((pv) => pv.nom)) : ""].filter(Boolean).join(" · ");
  // Colonnes affichées seulement si au moins une opération les renseigne
  const avecUsage = p.operations.some((o) => tarifUsage(o) || o.lienExterne);
  const avecPieces = p.operations.some((o) => o.piecesRequises.length > 0);
  const avecActivation = p.operations.some((o) => o.dateDebut || o.dateFin);
  // Rubriques en onglets (ex. services de la gare : cartes, activités, équipements, locaux)
  const rubriques = [...new Set(p.operations.map((o) => o.rubrique).filter((r): r is string => !!r))];
  const [rubrique, setRubrique] = useState("");
  const [local, setLocal] = useState(false);
  const ops = rubrique ? p.operations.filter((o) => (rubrique === "__autres__" ? !o.rubrique : o.rubrique === rubrique)) : p.operations;
  const demander = onDemander && ((id: string) => (p.operations.find((o) => o.id === id)?.locationLocal ? setLocal(true) : onDemander(id)));
  return (
    <>
    {rubriques.length > 1 && (
      <div role="tablist" aria-label="Rubriques" className="mb-3 flex flex-wrap gap-2">
        {[["", `Toutes (${p.operations.length})`], ...rubriques.map((r) => [r, `${r} (${p.operations.filter((o) => o.rubrique === r).length})`]), ...(p.operations.some((o) => !o.rubrique) ? [["__autres__", "Autres"]] : [])].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={rubrique === k} onClick={() => setRubrique(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ring-1 ${rubrique === k ? "bg-brand text-white ring-brand" : "bg-white text-neutral-600 ring-neutral-300 hover:ring-brand/50"}`}>{l}</button>
        ))}
      </div>
    )}
    {local && <DemandeLocalModal onClose={() => setLocal(false)} />}
    {/* Mobile : une carte par opération */}
    <div className="space-y-3 md:hidden">
      {ops.map((o) => (
        <article key={o.id} className={`card p-4 ${o.disponible ? "" : "opacity-60"}`}>
          <div className="mb-1 flex flex-wrap items-center gap-1"><Badge className={OP_COLOR[o.type]}>{OP_TYPE[o.type]}</Badge><Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">{CIBLE[o.cible]}</Badge>{o.obligatoire && <Badge className="bg-red-50 text-red-700 ring-red-600/20">Obligatoire</Badge>}</div>
          <h3 className="font-semibold">{o.libelle}</h3>
          <div className="flex flex-wrap"><EtiquettesOffre o={o} /></div>
          <p className="text-sm text-brand"><PrixOffre o={o} /></p>
          <p className="text-xs text-neutral-500">{details(o)}</p>
          <TexteLong texte={o.conditionsCommerciales} />
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <dt className="text-neutral-500">Votre commission</dt><dd>{fmtCom(o.comCoopMode, o.comCoop)}</dd>
            {tarifUsage(o) && <><dt className="text-neutral-500">Tarif à l'usage</dt><dd className={o.sensUsage === "REVENU" ? "text-green-700" : ""}>{tarifUsage(o)}{o.sensUsage === "REVENU" ? " (revenu)" : ""}</dd></>}
            <dt className="text-neutral-500">Activation</dt><dd>{o.dateDebut || o.dateFin ? `${fmtDate(o.dateDebut)} → ${fmtDate(o.dateFin)}` : "Permanente"}</dd>
            {o.piecesRequises.length > 0 && <><dt className="text-neutral-500">Pièces</dt><dd>{o.piecesRequises.join(", ")}</dd></>}
          </dl>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {o.lienExterne ? <a href={o.lienExterne} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-brand hover:underline">Paramétrer <ExternalLink className="h-3 w-3" aria-hidden /></a> : <span />}
            {demander && o.disponible && (prerequisOk(o, p) ? <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => demander(o.id)}><Plus className="h-3.5 w-3.5" /> Demander</button> : <span className="text-xs text-amber-700">Après « {p.operations.find((x) => x.id === o.prerequisId)?.libelle ?? "souscription de la coopérative"} »</span>)}
          </div>
        </article>
      ))}
    </div>
    <section className="card hidden overflow-x-auto md:block">
      <table className="table-base">
        <thead><tr><th>Opération</th><th>Pour</th><th>Prix</th>{avecUsage && <th>Tarif à l'usage</th>}<th>Votre commission</th>{avecPieces && <th>Pièces</th>}{avecActivation && <th>Activation</th>}{demander && <th />}</tr></thead>
        <tbody>
          {ops.map((o) => (
            <tr key={o.id} className={o.disponible ? "" : "text-neutral-400"}>
              <td className="min-w-[220px] max-w-[340px] whitespace-normal">
                <Badge className={OP_COLOR[o.type]}>{OP_TYPE[o.type]}</Badge> <span className="font-semibold">{o.libelle}</span>
                {o.obligatoire && <Badge className="ml-1 bg-red-50 text-red-700 ring-red-600/20">Obligatoire</Badge>}
                <EtiquettesOffre o={o} />
                <p className="text-xs text-neutral-500">{details(o)}</p>
                <TexteLong texte={o.conditionsCommerciales} />
              </td>
              <td>{CIBLE[o.cible]}</td>
              <td><PrixOffre o={o} /></td>
              {avecUsage && <td className="text-xs">
                {tarifUsage(o) ? <span className={o.sensUsage === "REVENU" ? "font-semibold text-green-700" : "font-semibold text-neutral-700"} title={o.sensUsage === "REVENU" ? "Revenu pour la coopérative" : "Coût facturé à l'usage"}>{tarifUsage(o)}{o.sensUsage === "REVENU" ? " (revenu)" : ""}</span> : "—"}
                {o.lienExterne && <a href={o.lienExterne} target="_blank" rel="noreferrer" className="mt-0.5 flex items-center gap-1 text-brand hover:underline">Paramétrer <ExternalLink className="h-3 w-3" aria-hidden /></a>}
              </td>}
              <td>{o.comCoop ? fmtCom(o.comCoopMode, o.comCoop) : "—"}</td>
              {avecPieces && <td className="min-w-[140px] max-w-[220px] whitespace-normal text-xs">{o.piecesRequises.join(", ") || "—"}</td>}
              {avecActivation && <td className="text-xs">{o.dateDebut || o.dateFin ? `${fmtDate(o.dateDebut)} → ${fmtDate(o.dateFin)}` : "Permanente"}</td>}
              {demander && <td className="text-right">{o.disponible && (prerequisOk(o, p) ? <button className="btn-primary px-3 py-1 text-xs" onClick={() => demander(o.id)}><Plus className="h-3.5 w-3.5" /> Demander</button> : <span className="block max-w-[160px] whitespace-normal text-xs text-amber-700">Après « {p.operations.find((x) => x.id === o.prerequisId)?.libelle ?? "souscription de la coopérative"} »</span>)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
    </>
  );
}

/* ================================================================== */
/* Adhésion guidée : présentation → pièces → signature → validation     */
/* ================================================================== */

function AdhesionWizard({ p }: { p: Partenaire }) {
  const qc = useQueryClient();
  const a = p.adhesion;
  const statut = a?.statut;
  const etapeInitiale = !a || statut === "REJETEE" || statut === "RESILIEE" ? 0 : statut === "BROUILLON" ? 1 : statut === "EN_ATTENTE_SIGNATURE" ? 2 : 3;
  const [etape, setEtape] = useState(etapeInitiale);
  const [err, setErr] = useState("");
  const ouvrir = useMutation({
    mutationFn: () => post<{ id: string }>("services/adhesions", { partenaireId: p.id }),
    onSuccess: () => { setErr(""); qc.invalidateQueries({ queryKey: ["services"] }); setEtape(1); },
    onError: (e) => setErr((e as Error).message),
  });
  const ETAPES = ["Présentation", "Pièces à fournir", "Signature", "Validation"];

  return (
    <div className="space-y-4">
      <ol className="flex flex-wrap gap-2" aria-label="Étapes de l'adhésion">
        {ETAPES.map((l, i) => (
          <li key={l} className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${i < etape ? "bg-green-50 text-green-700" : i === etape ? "bg-ink text-white" : "bg-white text-neutral-400 ring-1 ring-neutral-200"}`}>
            {i < etape ? <Check className="h-4 w-4" /> : <span className="grid h-5 w-5 place-items-center rounded-full bg-white/20 text-xs">{i + 1}</span>} {l}
          </li>
        ))}
      </ol>
      {statut === "REJETEE" && a?.motifRejet && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Votre précédente demande d'adhésion a été refusée : {a.motifRejet}. Vous pouvez compléter votre dossier et la renouveler.</p>}
      {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}

      {etape === 0 && (
        <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            {p.reglement && <section className="card p-5"><h2 className="mb-2 font-semibold">Règlement du service</h2><div className="max-h-64 overflow-y-auto whitespace-pre-line text-sm">{p.reglement}</div></section>}
            <section className="card p-5"><h2 className="mb-2 font-semibold">Conditions générales (version {p.conditionsVersion})</h2><div className="max-h-64 overflow-y-auto whitespace-pre-line text-sm">{p.conditionsGenerales}</div></section>
            <div><h2 className="mb-2 font-semibold">Opérations proposées</h2><OperationsListe p={p} /></div>
          </div>
          <div className="space-y-4">
            <section className="card p-5">
              <h2 className="mb-2 font-semibold">Offres</h2>
              {p.offres.filter((o) => o.enCours).length ? p.offres.filter((o) => o.enCours).map((o) => <div key={o.id} className="mb-2 rounded-lg bg-brand-soft/50 p-3 text-sm"><p className="font-semibold">🎁 {o.titre}</p><TexteLong texte={o.description} lignes={3} className="text-sm" /><TexteLong texte={o.conditions} /></div>) : <p className="text-sm text-neutral-500">Aucune offre en cours.</p>}
            </section>
            <section className="card p-5">
              <h2 className="mb-2 font-semibold">Pièces demandées pour l'adhésion</h2>
              <ul className="space-y-1 text-sm">{p.piecesAdhesion.map((x) => <li key={x.nom}>• {x.nom}{x.obligatoire ? "" : " (facultatif)"}{x.description && <span className="text-xs text-neutral-500"> — {x.description}</span>}</li>)}</ul>
              {p.piecesAdhesion.length === 0 && <p className="text-sm text-neutral-500">Aucune pièce demandée.</p>}
              {p.validationAdhesion && <p className="mt-2 text-xs text-neutral-500">Après signature, le partenaire vérifie votre dossier avant d'activer l'adhésion.</p>}
            </section>
            <button className="btn-primary w-full py-3" disabled={ouvrir.isPending} onClick={() => (a && statut !== "REJETEE" && statut !== "RESILIEE" ? setEtape(1) : ouvrir.mutate())}>
              <FileSignature className="h-4 w-4" /> Commencer mon adhésion
            </button>
          </div>
        </div>
      )}
      {etape === 1 && a && <EtapePieces p={p} onSuite={() => setEtape(2)} />}
      {etape === 2 && a && <EtapeSignature p={p} adhesionId={a.id} onSigne={() => setEtape(3)} />}
      {etape === 3 && (
        <section className="card flex flex-col items-center gap-3 p-8 text-center">
          <CheckCircle2 className="h-10 w-10 text-blue-600" />
          <p className="text-lg font-semibold">Adhésion signée — en attente de validation</p>
          <p className="max-w-md text-sm text-neutral-500">{p.nom} vérifie votre dossier. Vous serez adhérent dès sa validation ; l'espace du service s'ouvrira alors ici.</p>
          {a?.signeLe && <p className="text-xs text-neutral-500">Signée le {fmtDate(a.signeLe)}</p>}
        </section>
      )}
    </div>
  );
}

function EtapePieces({ p, onSuite }: { p: Partenaire; onSuite: () => void }) {
  const qc = useQueryClient();
  const a = p.adhesion!;
  const [err, setErr] = useState("");
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const envoi = useMutation({
    mutationFn: ({ nom, file }: { nom: string; file: File }) => {
      const form = new FormData();
      form.append("nom", nom);
      form.append("fichier", file);
      return envoyer("POST", `services/adhesions/${a.id}/pieces`, form);
    },
    onSuccess: () => { setErr(""); qc.invalidateQueries({ queryKey: ["services", "partenaires"] }); },
    onError: (e) => setErr((e as Error).message),
  });
  const manquantes = p.piecesAdhesion.filter((x) => x.obligatoire && !a.pieces.some((d) => d.nom === x.nom));
  return (
    <section className="card p-5">
      <h2 className="mb-3 font-semibold">Pièces à fournir</h2>
      <ul className="divide-y divide-neutral-100">
        {p.piecesAdhesion.map((x) => {
          const dep = a.pieces.find((d) => d.nom === x.nom);
          return (
            <li key={x.nom} className="flex flex-wrap items-center gap-3 py-3">
              <span className={`grid h-7 w-7 place-items-center rounded-full ${dep ? "bg-green-100 text-green-700" : "bg-neutral-100 text-neutral-400"}`}>{dep ? <Check className="h-4 w-4" /> : <Paperclip className="h-4 w-4" />}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{x.nom}{!x.obligatoire && <span className="ml-1 text-xs text-neutral-500">(facultatif)</span>}</p>
                <TexteLong texte={x.description} />
                {dep && <a href={fichierUrl(dep.fichier)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand hover:underline">{dep.original ?? "Fichier envoyé"} · {fmtDate(dep.createdAt)}</a>}
              </div>
              <input ref={(el) => { refs.current[x.nom] = el; }} type="file" className="hidden" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => { const file = e.target.files?.[0]; if (file) envoi.mutate({ nom: x.nom, file }); e.target.value = ""; }} />
              <button className="btn-ghost px-3 py-1.5 text-xs" disabled={envoi.isPending} onClick={() => refs.current[x.nom]?.click()}><Upload className="h-3.5 w-3.5" /> {dep ? "Remplacer" : "Envoyer"}</button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-neutral-500">PDF ou image, 8 Mo maximum par pièce.</p>
      {err && <p role="alert" className="mt-2 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      <div className="mt-4 flex justify-end"><button className="btn-primary" disabled={manquantes.length > 0} onClick={onSuite}>{manquantes.length ? `${manquantes.length} pièce(s) obligatoire(s) à fournir` : "Continuer vers la signature"}</button></div>
    </section>
  );
}

function EtapeSignature({ p, adhesionId, onSigne, resignature }: { p: Partenaire; adhesionId: string; onSigne: () => void; resignature?: boolean }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ canal: "SMS" as "SMS" | "EMAIL", destinataire: "", accepte: false });
  const [envoi, setEnvoi] = useState<{ destinataire: string; codeDemo?: string; validiteMinutes: number } | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const demander = useMutation({ mutationFn: () => post<{ destinataire: string; codeDemo?: string; validiteMinutes: number }>(`services/adhesions/${adhesionId}/signature`, f), onSuccess: (r) => { setEnvoi(r); setErr(""); }, onError: (e) => setErr((e as Error).message) });
  const renvoyer = useMutation({ mutationFn: () => post<{ codeDemo?: string }>(`services/adhesions/${adhesionId}/renvoyer`, {}), onSuccess: (r) => setEnvoi({ ...envoi!, codeDemo: r.codeDemo }), onError: (e) => setErr((e as Error).message) });
  const signer = useMutation({ mutationFn: () => post(`services/adhesions/${adhesionId}/signer`, { code }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onSigne(); }, onError: (e) => setErr((e as Error).message) });
  return (
    <section className="card max-w-xl p-5">
      {!envoi ? (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); demander.mutate(); }}>
          <h2 className="font-semibold">{resignature ? "Signer les nouvelles conditions" : "Signature de l'adhésion"}</h2>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={f.accepte} onChange={(e) => setF({ ...f, accepte: e.target.checked })} /> J'ai lu et j'accepte le règlement et les conditions générales de {p.nom} (version {p.conditionsVersion}) au nom de la coopérative.</label>
          <div className="flex gap-2">
            {(["SMS", "EMAIL"] as const).map((c) => (
              <button key={c} type="button" aria-pressed={f.canal === c} onClick={() => setF({ ...f, canal: c, destinataire: "" })} className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ring-1 ${f.canal === c ? "bg-ink text-white ring-ink" : "ring-neutral-200"}`}>
                {c === "SMS" ? <MessageSquare className="h-4 w-4" /> : <Mail className="h-4 w-4" />} Code par {c === "SMS" ? "SMS" : "email"}
              </button>
            ))}
          </div>
          <input className="input" aria-label={f.canal === "SMS" ? "Téléphone du signataire" : "Email du signataire"} placeholder={f.canal === "SMS" ? "+261 34 00 000 00" : "signataire@cooperative.mg"} value={f.destinataire} onChange={(e) => setF({ ...f, destinataire: e.target.value })} required />
          {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
          <button className="btn-primary w-full" disabled={!f.accepte || demander.isPending}>Recevoir le code de signature</button>
        </form>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); signer.mutate(); }}>
          <p className="text-sm">Code à 6 chiffres envoyé {f.canal === "SMS" ? "par SMS au" : "par email à"} <strong>{envoi.destinataire}</strong>, valable {envoi.validiteMinutes} minutes.</p>
          {envoi.codeDemo && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Mode démonstration : aucun {f.canal === "SMS" ? "SMS" : "email"} n'est réellement envoyé. Code : <strong className="font-mono tracking-widest">{envoi.codeDemo}</strong></p>}
          <input className="input text-center font-mono text-2xl tracking-[0.5em]" inputMode="numeric" maxLength={6} aria-label="Code de signature" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
          {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
          <div className="flex justify-between gap-2"><button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => renvoyer.mutate()}>Renvoyer un code</button><button className="btn-primary" disabled={code.length !== 6 || signer.isPending}>Signer</button></div>
        </form>
      )}
    </section>
  );
}

function Resignature({ p }: { p: Partenaire }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
      <p className="font-semibold">{p.nom} a mis à jour son règlement ou ses conditions (version {p.conditionsVersion}).</p>
      <p>Signez la nouvelle version pour continuer à faire des demandes.</p>
      {!open ? <button className="btn-primary mt-2" onClick={() => setOpen(true)}>Lire et signer</button> : (
        <div className="mt-3 space-y-3">
          <div className="max-h-48 overflow-y-auto whitespace-pre-line rounded-lg bg-white p-3 text-neutral-800">{p.reglement ? `${p.reglement}\n\n` : ""}{p.conditionsGenerales}</div>
          <EtapeSignature p={p} adhesionId={p.adhesion!.id} resignature onSigne={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/* Nouvelle demande (paiement en ligne ou en caisse de gare)            */
/* ================================================================== */

function NouvelleDemande({ p, prefill, onClose }: { p: Partenaire; prefill: { operationId?: string; refId?: string; periode?: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const ops = p.operations.filter((o) => o.disponible);
  const [opId, setOpId] = useState(prefill.operationId ?? "");
  const op = ops.find((o) => o.id === opId) as Operation | undefined;
  const cibles = useQuery({ queryKey: ["services", "cibles"], queryFn: () => api<Record<string, { id: string; libelle: string; rattachee?: boolean; epass?: boolean }[]>>("services/cibles") });
  const caisseDefaut = cibles.data?.caisses?.find((c) => c.rattachee)?.id ?? "";
  const [f, setF] = useState({ refId: prefill.refId ?? "", periode: prefill.periode ?? new Date().toISOString().slice(0, 7), montant: "", quantite: "1", pieces: [] as string[], commentaire: "", modePaiement: "EN_LIGNE" as ModePaiementOp, caisseId: "", pointVenteId: "", livraisonLieu: "GARE" as "GARE" | "POINT_VENTE", livraisonId: "" });
  const points = op ? p.pointsVente.filter((pv) => pv.actif && pv.operations.some((x) => x.id === op.id)) : [];
  const pv = points.find((x) => x.id === f.pointVenteId);
  const refId = op?.cible === "COOPERATIVE" ? cibles.data?.COOPERATIVE?.[0]?.id : f.refId;
  const beneficiaire = op ? cibles.data?.[op.cible]?.find((c) => c.id === refId) : undefined;
  const [err, setErr] = useState("");
  const [saisie, setSaisie] = useState<PiecesSaisie>({ fichiers: {}, formulaires: {} });
  const [creneau, setCreneau] = useState<string | null>(null);
  const [pvRdv, setPvRdv] = useState<string | null>(null);
  // Demande, déclaration, rendez-vous : seulement pour les membres inscrits (si le partenaire propose une souscription pour cette cible)
  const reserveMembres = !!op && !(op.cible === "COOPERATIVE" && op.prerequisId) && ["DEMANDE", "DECLARATION", "RENDEZ_VOUS"].includes(op.type) && p.operations.some((o) => o.type === "SOUSCRIPTION" && o.cible === op.cible);
  const inscrits = new Set((p.adhesion?.membres ?? []).filter((m) => m.cible === op?.cible).map((m) => m.refId));
  const nouvelles = !!op?.pieces?.length;
  const base = op ? (op.gratuit ? 0 : op.prixVariable ? Number(f.montant || 0) : op.quantiteVariable ? op.prix * Number(f.quantite || 0) : op.prix) : 0;
  const montant = op && base > 0 ? prixPublic(op, base) : base;
  const payant = !!op && !op.gratuit;
  // Modes de paiement proposés par l'offre (agence seulement s'il existe un point de vente pour cette offre)
  const modes = ((op?.modesPaiement ?? ["EN_LIGNE", "CAISSE_GARE", "POINT_VENTE"]) as ModePaiementOp[]).filter((m) => m !== "POINT_VENTE" || points.length > 0);
  const mode: ModePaiementOp = modes.includes(f.modePaiement) ? f.modePaiement : modes[0] ?? "EN_LIGNE";
  // Caisses : gares, et le bureau de l'intermédiaire désigné (ex. G2TP)
  const caisses = [...(op?.beneficiaireOrganisation ? [{ id: op.beneficiaireOrganisation.id, libelle: `${op.beneficiaireOrganisation.nom} (bureau)`, rattachee: false }] : []), ...(cibles.data?.caisses ?? [])];
  const agences = p.pointsVente.filter((x) => x.actif);
  const save = useMutation({
    mutationFn: async () => {
      if (nouvelles) {
        const manque = piecesManquantes(op, saisie);
        if (manque.length) throw new Error(`Pièces à fournir : ${manque.join(", ")}.`);
      }
      const d = await post<{ id: string }>("services/demandes", {
        formulaires: Object.entries(saisie.formulaires).filter(([, v]) => v).map(([pieceId, valeurs]) => ({ pieceId, valeurs })),
        operationId: opId,
        refId,
        creneau: op?.type === "RENDEZ_VOUS" ? creneau : null,
        quantite: op?.quantiteVariable ? Number(f.quantite) : null,
        pointVenteId: payant && mode === "POINT_VENTE" ? f.pointVenteId : op?.type === "RENDEZ_VOUS" ? pvRdv : null,
        livraisonLieu: op?.livraison ? f.livraisonLieu : null,
        livraisonId: op?.livraison ? f.livraisonId || (f.livraisonLieu === "GARE" ? caisseDefaut : "") : null,
        periode: op?.type === "DECLARATION" && op.periodicite !== "UNIQUE" ? f.periode : null,
        montant: op?.prixVariable ? Number(f.montant) : null,
        piecesFournies: f.pieces,
        commentaire: f.commentaire || null,
        modePaiement: payant ? mode : null,
        caisseId: payant && mode === "CAISSE_GARE" ? f.caisseId || caisseDefaut : null,
      });
      await envoyerPieces(d.id, saisie);
      return d;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); },
    onError: (e) => setErr((e as Error).message),
  });

  return (
    <Modal title={`Nouvelle demande — ${p.nom}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div>
          <label className="label" htmlFor="d-op">Opération</label>
          <select id="d-op" className="input" value={opId} onChange={(e) => { setOpId(e.target.value); setF({ ...f, refId: prefill.refId ?? "", pieces: [] }); setSaisie({ fichiers: {}, formulaires: {} }); }} required>
            <option value="">— Choisir —</option>
            {ops.map((o) => <option key={o.id} value={o.id} disabled={!prerequisOk(o, p)}>{OP_TYPE[o.type]} — {o.libelle}{prerequisOk(o, p) ? "" : " (souscription de la coopérative requise)"}</option>)}
          </select>
        </div>
        {op && (
          <>
            <div className="flex flex-wrap gap-2 text-xs"><PartenaireBadge p={p} /><Badge className={OP_COLOR[op.type]}>{OP_TYPE[op.type]}</Badge><span className="text-neutral-500">pour : {CIBLE[op.cible]}{op.typeDocument ? ` · délivre : ${op.typeDocument.libelle}` : ""}</span></div>
            {reserveMembres && (
              <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
                Réservé aux membres inscrits au service ({p.operations.filter((o) => o.type === "SOUSCRIPTION" && o.cible === op.cible).map((o) => o.libelle).join(" ou ")}).
                {inscrits.size === 0 ? " Aucun membre inscrit pour le moment : faites d'abord la souscription." : ""}
              </p>
            )}
            {op.cible !== "COOPERATIVE" && (
              <div><label className="label" htmlFor="d-cible">{CIBLE[op.cible]}</label>
                <select id="d-cible" className="input" value={f.refId} onChange={(e) => setF({ ...f, refId: e.target.value })} required>
                  <option value="">— Choisir —</option>
                  {cibles.data?.[op.cible]?.map((c) => {
                    const exclu = reserveMembres && !inscrits.has(c.id);
                    return <option key={c.id} value={c.id} disabled={exclu}>{c.libelle}{exclu ? " — non inscrit au service" : ""}</option>;
                  })}
                </select>
              </div>
            )}
            {op.type === "DECLARATION" && op.periodicite === "UNIQUE" && <p className="text-xs text-neutral-500">Remplissez le formulaire et joignez les pièces.</p>}
            {op.type === "DECLARATION" && op.periodicite !== "UNIQUE" && <div><label className="label" htmlFor="d-per">Période déclarée</label><input id="d-per" type="month" className="input" value={f.periode} onChange={(e) => setF({ ...f, periode: e.target.value })} required /></div>}
            {op.quantiteVariable && <div><label className="label" htmlFor="d-qte">Quantité{op.unite ? ` (${op.unite})` : ""}</label><input id="d-qte" type="number" min={1} max={10000} className="input" value={f.quantite} onChange={(e) => setF({ ...f, quantite: e.target.value })} required /><p className="mt-1 text-xs text-neutral-500">{ar(op.prix)} l'unité</p></div>}
            {op.prixVariable && !op.gratuit && <div><label className="label" htmlFor="d-mt">Montant (Ar)</label><input id="d-mt" type="number" min={1} className="input" value={f.montant} onChange={(e) => setF({ ...f, montant: e.target.value })} required /></div>}
            {op.type === "RENDEZ_VOUS" && <CreneauPicker operationId={op.id} value={creneau} pointVenteId={pvRdv} onChange={(v, pv) => { setCreneau(v); setPvRdv(pv ?? null); }} />}
            {op.accord?.mandataire && (
              <p className="text-xs text-neutral-500">Contrat établi par {op.accord.mandataire.nom} pour {p.nom}{op.accord.agrementStatut && op.accord.agrementStatut !== "AGREE" ? ` (${AGREMENT[op.accord.agrementStatut]})` : ""}.</p>
            )}
            {op.optionVoyage && (
              <p className="rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-800">Après validation, « {op.optionVoyage.libelle} » ({ar(op.optionVoyage.prixPartenaire + op.optionVoyage.partCooperative + op.optionVoyage.partGare + op.optionVoyage.partCpp)} par passager) sera ajoutée à vos options de voyage.</p>
            )}
            {op.livraison && (
              <fieldset><legend className="label">Livraison du document</legend>
                <div className="flex gap-2">
                  {([["GARE", "À une gare"], ["POINT_VENTE", "Dans une agence"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={f.livraisonLieu === k} onClick={() => setF({ ...f, livraisonLieu: k, livraisonId: "" })} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ring-1 ${f.livraisonLieu === k ? "bg-ink text-white ring-ink" : "ring-neutral-200"}`}>{l}</button>)}
                </div>
                <select className="input mt-2" aria-label="Lieu de livraison" value={f.livraisonId || (f.livraisonLieu === "GARE" ? caisseDefaut : "")} onChange={(e) => setF({ ...f, livraisonId: e.target.value })} required>
                  <option value="">— Choisir —</option>
                  {f.livraisonLieu === "GARE" ? cibles.data?.caisses?.map((c) => <option key={c.id} value={c.id}>{c.libelle}{c.rattachee ? " · votre gare" : ""}</option>) : [...new Set(agences.map((x) => x.ville ?? "Autres"))].sort().map((v) => <optgroup key={v} label={v}>{agences.filter((x) => (x.ville ?? "Autres") === v).map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</optgroup>)}
                </select>
              </fieldset>
            )}
            {nouvelles && <PiecesDemande op={op} refId={op.cible === "COOPERATIVE" ? undefined : f.refId || undefined} partenaire={p} saisie={saisie} setSaisie={setSaisie} />}
            {!nouvelles && op.piecesRequises.length > 0 && (
              <fieldset className="rounded-xl bg-neutral-50 p-3"><legend className="px-1 text-sm font-semibold">Pièces fournies (toutes obligatoires)</legend>
                {op.piecesRequises.map((x) => <label key={x} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.pieces.includes(x)} onChange={(e) => setF({ ...f, pieces: e.target.checked ? [...f.pieces, x] : f.pieces.filter((y) => y !== x) })} /> {x}</label>)}
                <p className="mt-1 text-xs text-neutral-500">Vous pourrez joindre les fichiers dans les échanges de la demande.</p>
              </fieldset>
            )}
            {payant && (
              <fieldset><legend className="label">Paiement</legend>
                <div className="flex flex-wrap gap-2">
                  {modes.map((k) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setF({ ...f, modePaiement: k })} className={`min-w-[120px] flex-1 rounded-lg px-3 py-2 text-sm font-semibold ring-1 ${mode === k ? "bg-ink text-white ring-ink" : "ring-neutral-200"}`}>{MODE_PAIEMENT_OP[k]}</button>)}
                </div>
                {modes.length === 1 && modes[0] === "POINT_VENTE" && <p className="mt-1 text-xs text-neutral-500">Paiement uniquement en agence {p.nom}, au rendez-vous.</p>}
                {mode === "CAISSE_GARE" && (
                  <select className="input mt-2" aria-label="Caisse de paiement" value={f.caisseId || caisseDefaut} onChange={(e) => setF({ ...f, caisseId: e.target.value })} required>
                    <option value="">— Choisir la caisse —</option>
                    {caisses.map((c) => <option key={c.id} value={c.id}>{c.libelle}{c.rattachee ? " · votre gare" : ""}</option>)}
                  </select>
                )}
                {mode === "POINT_VENTE" && (
                  <>
                    <select className="input mt-2" aria-label="Point de vente" value={f.pointVenteId} onChange={(e) => setF({ ...f, pointVenteId: e.target.value })} required>
                      <option value="">— Choisir le point de vente —</option>
                      {[...new Set(points.map((x) => x.ville ?? "Autres"))].sort().map((v) => (
                        <optgroup key={v} label={v}>
                          {points.filter((x) => (x.ville ?? "Autres") === v).map((x) => <option key={x.id} value={x.id}>{x.nom}{x.tpeCppPay ? " · TPE CPP PAY" : ""}{x.epassObligatoire ? " · carte EPASS exigée" : ""}</option>)}
                        </optgroup>
                      ))}
                    </select>
                    {pv?.epassObligatoire && (
                      <p className={`mt-2 flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs ${beneficiaire && !beneficiaire.epass ? "bg-brand-soft text-brand-dark" : "bg-neutral-50 text-neutral-600"}`}>
                        <CreditCard className="h-4 w-4 shrink-0" aria-hidden />
                        {beneficiaire && !beneficiaire.epass ? `${beneficiaire.libelle} n'a pas de carte CPP EPASS active : commandez-la depuis sa fiche (menu Membres ou Véhicules).` : "Carte CPP EPASS du bénéficiaire exigée à ce point de vente."}
                      </p>
                    )}
                  </>
                )}
              </fieldset>
            )}
            <textarea className="input" rows={2} placeholder="Commentaire (facultatif)" value={f.commentaire} onChange={(e) => setF({ ...f, commentaire: e.target.value })} />
            <div className="rounded-lg bg-neutral-50 px-3 py-2 text-sm">
              {op.prixReference && !op.gratuit && <div className="flex justify-between text-neutral-500"><span>Prix habituel</span><s>{ar(op.prixReference)}</s></div>}
              <div className="flex justify-between"><span>Montant à payer</span><strong>{op.gratuit ? "Gratuit" : ar(montant)}</strong></div>
              {base > 0 && <div className="flex justify-between text-neutral-600"><span>Votre rémunération</span><span>{ar(com(op.comCoopMode, op.comCoop, base))}</span></div>}
            </div>
          </>
        )}
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={!op || save.isPending}>Envoyer la demande</button></div>
      </form>
    </Modal>
  );
}
