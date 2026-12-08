import { useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CalendarClock, Camera, CarFront, Clock, Coins, Handshake, Inbox, Printer, Search, TrendingUp, UserPlus, Users, Wallet } from "lucide-react";
import { api, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, PageHeader, Pager, QueryState, useDebounced, TexteLong } from "../../components/ui";
import { PaiementFields, paiementPayload, type MoyenPaiement } from "../../components/Paiement";
import { envoyer } from "../services/shared";
import { ar, CATEGORIE, CIBLE, fichierUrl, fmtDate, fmtDuree, OP_COLOR, OP_TYPE, PAIEMENT, prixOp, type Categorie, type Operation, type OpType } from "../services/types";
import { PersonnelListe } from "../membres/PersonnelListe";
import { OrganisationPage } from "../organisations/OrganisationPage";
import { AccordsView, BordereauView, RelevesView } from "../services/Distribution";
import { DemandesRetourGare } from "../reseau/Retour";
import { DemandesTable } from "../services/shared";
import { PartenaireAdminPage } from "../services/AdminPages";
import { PointsVenteView } from "../services/PointsVente";
import { MesLocauxView, MesPointsVenteView } from "../locaux/MesLocaux";
import { Reseau } from "../locaux/LocauxGarePage";
import { PlanningPrestation } from "../services/Prestation";
import { CommandesVue } from "../materiel/vues";
import type { Partenaire } from "../services/types";
import { TYPE_LIGNE, type LigneType } from "../reseau/types";

/* ================================================================== */
/* Types                                                                */
/* ================================================================== */

interface Profil extends MoyenPaiement {
  type: "PARTENAIRE" | "ORGANISATION";
  typesActivite: LigneType[];
  arret: { nom: string; ville: string; lat: number; lng: number } | null;
  id: string;
  nom: string;
  code: string | null;
  categorie: string;
  couleur: string;
  logo: string | null;
  description: string | null;
  contact: string | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  siteWeb: string | null;
  facebookUrl: string | null;
  nif: string | null;
  stat: string | null;
  responsableNom: string | null;
  responsableTelephone: string | null;
  conditionsVersion: number | null;
  actif: boolean;
  createdAt: string;
  comptes: { id: string; username: string; displayName: string | null; actif: boolean; derniereConnexion: string | null; mustChangePassword: boolean }[];
}

interface Tableau {
  type: "PARTENAIRE" | "ORGANISATION";
  kpi: {
    operations: number; offres: number; parType: Record<string, number>; membresActifs: number; nouveauxMembres: number; parCible: Record<string, number>;
    cooperatives: number; nouvellesCooperatives: number; vehiculesGare?: number; caMois: number; ca12: number; netMois: number; aEncaisser: number;
    transactionsMois: number; enAttente: number; aTerminer: number; echeances30j: number;
  };
  serie: { mois: string; ca: number; encaisse: number; transactions: number; nouveauxMembres: number }[];
  top: { libelle: string; type: OpType | null; ca: number }[];
}

const ORG_TYPE: Record<string, string> = { GARE: "Gare routière", REGULATEUR: "Régulateur", COLLECTIF: "Collectif", AUTRE: "Organisation" };
const nomMois = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });
const nomMoisLong = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
const moisCourant = () => new Date().toISOString().slice(0, 7);
const logoUrl = (p: Pick<Profil, "type" | "logo">) => (p.logo ? (p.type === "PARTENAIRE" ? fichierUrl(p.logo) : `/api/espace/logos/${p.logo}`) : null);

function useEspace() {
  const { user } = useAuth();
  return { estPartenaire: user?.role === "PARTENAIRE", estOrg: user?.role === "ORGANISATION" };
}

function Onglets<K extends string>({ onglets, actif, onChange }: { onglets: readonly (readonly [K, string])[]; actif: K; onChange: (k: K) => void }) {
  return (
    <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
      <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
        {onglets.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={actif === k} onClick={() => onChange(k)} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${actif === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>
        ))}
      </div>
    </nav>
  );
}

function Kpi({ icon: Icon, label, value, sub, tone = "text-neutral-900" }: { icon: typeof Users; label: string; value: string | number; sub?: string; tone?: string }) {
  return (
    <div className="card p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500"><Icon className="h-3.5 w-3.5" aria-hidden /> {label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
      {sub && <p className="text-xs text-neutral-500">{sub}</p>}
    </div>
  );
}

/** Barres verticales simples (12 mois). */
function Barres({ data, valeur, format, couleur = "bg-brand" }: { data: { mois: string }[]; valeur: (d: never) => number; format: (n: number) => string; couleur?: string }) {
  const vals = data.map((d) => valeur(d as never));
  const max = Math.max(1, ...vals);
  return (
    <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Évolution sur 12 mois">
      {data.map((d, i) => (
        <div key={d.mois} className="group flex flex-1 flex-col items-center justify-end gap-1" title={`${nomMoisLong(d.mois)} : ${format(vals[i])}`}>
          <span className="text-[10px] font-semibold text-neutral-500 opacity-0 group-hover:opacity-100">{format(vals[i])}</span>
          <div className={`w-full rounded-t ${vals[i] ? couleur : "bg-neutral-200"}`} style={{ height: `${Math.max(2, Math.round((vals[i] / max) * 112))}px` }} />
          <span className="text-[10px] text-neutral-400">{nomMois(d.mois)}</span>
        </div>
      ))}
    </div>
  );
}

/* ================================================================== */
/* Tableau de bord                                                      */
/* ================================================================== */

export function EspaceDashboardPage() {
  const { estPartenaire } = useEspace();
  const q = useQuery({ queryKey: ["espace", "tableau"], queryFn: () => api<Tableau>("espace/tableau-de-bord") });
  const p = useQuery({ queryKey: ["espace", "profil"], queryFn: () => api<Profil>("espace/profil") });
  const k = q.data?.kpi;
  return (
    <>
      <PageHeader title="Tableau de bord" subtitle={p.data ? `${p.data.nom} — ${estPartenaire ? "opérations proposées, membres et chiffre d'affaires" : "coopératives rattachées, commissions et versements"}` : undefined} />
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {k && q.data && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi icon={Handshake} label={estPartenaire ? "Opérations proposées" : "Commissions actives"} value={k.operations} sub={estPartenaire ? `${k.offres} offre(s) active(s)` : "fixées par le super admin CPP"} />
              <Kpi icon={Users} label={estPartenaire ? "Membres actifs" : "Coopératives rattachées"} value={k.membresActifs} sub={estPartenaire ? `${k.cooperatives} coopérative(s) adhérente(s)` : `${k.parCible.VEHICULE ?? 0} véhicules · ${k.parCible.CHAUFFEUR ?? 0} chauffeurs`} />
              <Kpi icon={UserPlus} label="Nouveaux ce mois" value={k.nouveauxMembres} sub={estPartenaire ? `${k.nouvellesCooperatives} nouvelle(s) coopérative(s)` : "rattachement(s)"} tone="text-green-700" />
              <Kpi icon={TrendingUp} label={estPartenaire ? "CA du mois" : "Commissions du mois"} value={ar(k.caMois)} sub={`${k.transactionsMois} transaction(s) · 12 mois : ${ar(k.ca12)}`} tone="text-brand" />
              <Kpi icon={Coins} label={estPartenaire ? "Net partenaire (mois)" : "Commissions versées (mois)"} value={ar(k.netMois)} />
              <Kpi icon={Wallet} label={estPartenaire ? "À encaisser" : "Commissions à recevoir"} value={ar(k.aEncaisser)} tone={k.aEncaisser ? "text-amber-700" : undefined} sub={estPartenaire ? "demandes en attente de paiement" : "versements des départs non soldés"} />
              <Kpi icon={Inbox} label={estPartenaire ? "Demandes à traiter" : "Encaissements en caisse"} value={k.enAttente} sub={estPartenaire ? "soumises ou en cours" : "services à encaisser dans la gare"} tone={k.enAttente ? "text-amber-700" : undefined} />
              {estPartenaire ? (
                <Kpi icon={CalendarClock} label="Prestations à terminer" value={k.aTerminer} sub={`${k.echeances30j} fin(s) de prestation dans les 30 jours`} />
              ) : (
                <Kpi icon={CarFront} label="Véhicules versant à la gare" value={k.vehiculesGare ?? 0} sub="entité de versement : la gare" />
              )}
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <section className="card p-5 lg:col-span-2">
                <h2 className="mb-3 font-semibold">{estPartenaire ? "Chiffre d'affaires généré par le système" : "Commissions générées par le système"} — 12 mois</h2>
                <Barres data={q.data.serie} valeur={(d: Tableau["serie"][number]) => d.ca} format={ar} />
              </section>
              <section className="card p-5">
                <h2 className="mb-3 font-semibold">{estPartenaire ? "Nouveaux membres" : "Nouvelles coopératives"} — 12 mois</h2>
                <Barres data={q.data.serie} valeur={(d: Tableau["serie"][number]) => d.nouveauxMembres} format={(n) => String(n)} couleur="bg-green-600" />
              </section>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="card p-5">
                <h2 className="mb-2 font-semibold">{estPartenaire ? "Membres actifs par type" : "Périmètre"}</h2>
                <ul className="divide-y divide-neutral-100 text-sm">
                  {Object.entries(k.parCible).map(([c, n]) => <li key={c} className="flex justify-between py-1.5"><span>{CIBLE[c as keyof typeof CIBLE] ?? c}</span><strong>{n}</strong></li>)}
                  {Object.keys(k.parCible).length === 0 && <li className="py-2 text-neutral-500">Aucun membre actif.</li>}
                </ul>
                {estPartenaire && (
                  <div className="mt-3 flex flex-wrap gap-1">{Object.entries(k.parType).map(([t, n]) => <Badge key={t} className={OP_COLOR[t as OpType] ?? "bg-neutral-100 text-neutral-600 ring-neutral-300"}>{n} {(OP_TYPE[t as OpType] ?? t).toLowerCase()}</Badge>)}</div>
                )}
              </section>
              <section className="card p-5">
                <h2 className="mb-2 font-semibold">{estPartenaire ? "Opérations les plus vendues (12 mois)" : "Coopératives les plus contributrices (12 mois)"}</h2>
                {q.data.top.length === 0 ? <p className="text-sm text-neutral-500">Aucune transaction sur la période.</p> : (
                  <ol className="space-y-2 text-sm">
                    {q.data.top.map((t, i) => {
                      const max = q.data!.top[0].ca || 1;
                      return (
                        <li key={i}>
                          <div className="flex justify-between"><span className="truncate">{t.type && <Badge className={`${OP_COLOR[t.type]} mr-1`}>{OP_TYPE[t.type]}</Badge>}{t.libelle}</span><strong>{ar(t.ca)}</strong></div>
                          <div className="mt-1 h-1.5 rounded bg-neutral-100"><div className="h-1.5 rounded bg-brand" style={{ width: `${(t.ca / max) * 100}%` }} /></div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            </div>
          </div>
        )}
      </QueryState>
    </>
  );
}

/* ================================================================== */
/* Mon espace                                                           */
/* ================================================================== */

const ONGLETS_ESPACE = [["profil", "Profil"], ["caracteristiques", "Caractéristiques"], ["comptes", "Comptes d'accès"]] as const;
type OngletEspace = (typeof ONGLETS_ESPACE)[number][0];

/** Mon espace : onglets Profil, Caractéristiques et Comptes d'accès (comme Ma coopérative). */
export function MonEspacePage() {
  const q = useQuery({ queryKey: ["espace", "profil"], queryFn: () => api<Profil>("espace/profil") });
  const [sp, setSp] = useSearchParams();
  const onglet = ONGLETS_ESPACE.find(([k]) => k === sp.get("onglet"))?.[0] ?? "profil";
  return (
    <>
      <PageHeader title="Mon espace" subtitle="Profil, caractéristiques, moyen de paiement et comptes d'accès" />
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {q.data && (
          <>
            <Onglets onglets={ONGLETS_ESPACE} actif={onglet} onChange={(k) => setSp({ onglet: k }, { replace: true })} />
            <FicheEspace key={onglet} p={q.data} onglet={onglet} />
          </>
        )}
      </QueryState>
    </>
  );
}

function FicheEspace({ p, onglet }: { p: Profil; onglet: OngletEspace }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    description: p.description ?? "", contact: p.contact ?? "", telephone: p.telephone ?? "", email: p.email ?? "", adresse: p.adresse ?? "", siteWeb: p.siteWeb ?? "", facebookUrl: p.facebookUrl ?? "",
    nif: p.nif ?? "", stat: p.stat ?? "", responsableNom: p.responsableNom ?? "", responsableTelephone: p.responsableTelephone ?? "",
  });
  const [paiement, setPaiement] = useState<MoyenPaiement>({ paiementMode: p.paiementMode, paiementOperateur: p.paiementOperateur, paiementNumero: p.paiementNumero, paiementTitulaire: p.paiementTitulaire });
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const save = useMutation({
    mutationFn: () => put<Profil>("espace/profil", { ...f, ...paiementPayload(paiement) }),
    onSuccess: () => { setMsg({ ok: true, t: "Informations enregistrées." }); qc.invalidateQueries({ queryKey: ["espace"] }); },
    onError: (e: Error) => setMsg({ ok: false, t: e.message }),
  });
  const logoRef = useRef<HTMLInputElement>(null);
  const logo = useMutation({
    mutationFn: (file: File) => { const form = new FormData(); form.append("fichier", file); return envoyer("POST", "espace/logo", form); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["espace"] }); qc.invalidateQueries({ queryKey: ["services"] }); },
    onError: (e: Error) => setMsg({ ok: false, t: e.message }),
  });
  const champ = (k: keyof typeof f, label: string, props: Record<string, unknown> = {}) => (
    <label className="text-sm">{label}<input className="input mt-1" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></label>
  );
  const url = logoUrl(p);
  const pied = (
    <>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-brand-soft text-brand-dark"}`}>{msg.t}</p>}
      <div className="flex justify-end"><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
    </>
  );
  const enregistrer = (e: { preventDefault: () => void }) => { e.preventDefault(); setMsg(null); save.mutate(); };

  if (onglet === "comptes")
    return (
      <section className="card p-5">
        <h2 className="mb-2 font-semibold">Comptes d'accès</h2>
        <ul className="divide-y divide-neutral-100 text-sm">
            {p.comptes.map((u) => (
              <li key={u.id} className="py-2">
                <div className="flex items-center justify-between gap-2"><span className="font-mono">{u.username}</span>{u.actif ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Actif</Badge> : <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Désactivé</Badge>}</div>
                <p className="text-xs text-neutral-500">{u.displayName ?? ""}{u.derniereConnexion ? ` · dernière connexion ${new Date(u.derniereConnexion).toLocaleString("fr-FR")}` : " · jamais connecté"}{u.mustChangePassword ? " · mot de passe temporaire" : ""}</p>
              </li>
            ))}
          </ul>
        <p className="mt-2 text-xs text-neutral-500">Création et réinitialisation des comptes : super admin CPP. Votre personnel (planning d'équipe) se gère dans Membres → Personnel.</p>
      </section>
    );

  if (onglet === "caracteristiques")
    return (
      <form className="grid gap-4 lg:grid-cols-3" onSubmit={enregistrer}>
        <section className="card p-5">
          <h2 className="mb-2 font-semibold">Identité</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">Type</dt><dd className="text-right">{p.type === "PARTENAIRE" ? `Partenaire · ${CATEGORIE[p.categorie as Categorie] ?? p.categorie}` : ORG_TYPE[p.categorie] ?? "Organisation"}</dd></div>
            {p.code && <div className="flex justify-between gap-2"><dt className="text-neutral-500">{p.type === "PARTENAIRE" ? "Code" : "Sigle"}</dt><dd className="font-mono">{p.code}</dd></div>}
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">Activités</dt><dd className="text-right">{p.typesActivite.length ? p.typesActivite.map((t) => TYPE_LIGNE[t]).join(", ") : "Toutes"}</dd></div>
            {p.arret && <div className="flex justify-between gap-2"><dt className="text-neutral-500">Gare</dt><dd className="text-right">{p.arret.nom}, {p.arret.ville}</dd></div>}
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">Statut</dt><dd>{p.actif ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Actif</Badge> : <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactif</Badge>}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-neutral-500">Sur la plateforme depuis</dt><dd>{fmtDate(p.createdAt)}</dd></div>
            {p.conditionsVersion != null && <div className="flex justify-between gap-2"><dt className="text-neutral-500">Conditions générales</dt><dd>version {p.conditionsVersion}</dd></div>}
          </dl>
          <p className="mt-3 text-xs text-neutral-500">Le type, les activités{p.type === "PARTENAIRE" ? ", les conditions, les opérations" : ""} et les commissions sont gérés par le super admin CPP.</p>
        </section>
        <section className="card space-y-4 p-5 lg:col-span-2">
          <h2 className="font-semibold">Informations administratives et paiement</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {champ("nif", "NIF")}
            {champ("stat", "STAT")}
            {champ("responsableNom", "Responsable")}
            {champ("responsableTelephone", "Téléphone du responsable", { type: "tel" })}
          </div>
          <PaiementFields value={paiement} onChange={setPaiement} />
          {pied}
        </section>
      </form>
    );

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card p-5 text-center">
        <div className="mx-auto mb-3 grid h-28 w-28 place-items-center overflow-hidden rounded-2xl bg-neutral-50 ring-1 ring-neutral-200">
          {url ? <img src={url} alt={`Logo ${p.nom}`} className="max-h-full max-w-full object-contain" /> : <Building2 className="h-10 w-10 text-neutral-300" aria-hidden />}
        </div>
        <input ref={logoRef} type="file" className="hidden" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const x = e.target.files?.[0]; if (x) logo.mutate(x); e.target.value = ""; }} />
        <button className="btn-ghost" onClick={() => logoRef.current?.click()} disabled={logo.isPending}><Camera className="h-4 w-4" /> {p.logo ? "Changer le logo" : "Ajouter le logo"}</button>
        <h2 className="mt-3 text-lg font-bold">{p.nom}</h2>
        <p className="text-sm text-neutral-500">{p.type === "PARTENAIRE" ? `Partenaire · ${CATEGORIE[p.categorie as Categorie] ?? p.categorie}` : ORG_TYPE[p.categorie] ?? "Organisation"}{p.code ? ` · ${p.code}` : ""}</p>
      </section>
      <form className="card space-y-4 p-5 lg:col-span-2" onSubmit={enregistrer}>
        <h2 className="font-semibold">Présentation et coordonnées</h2>
        <label className="block text-sm">Présentation<textarea className="input mt-1" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          {champ("telephone", "Téléphone", { type: "tel" })}
          {champ("email", "Email", { type: "email" })}
          {champ("adresse", "Adresse")}
          {p.type === "PARTENAIRE" ? champ("contact", "Contact affiché aux coopératives") : <span />}
          {champ("siteWeb", "Site web", { type: "url", placeholder: "https://…" })}
          {champ("facebookUrl", "Page Facebook", { type: "url", placeholder: "https://facebook.com/…" })}
        </div>
        {pied}
      </form>
    </div>
  );
}

/* ================================================================== */
/* Mes services                                                         */
/* ================================================================== */

type OpStat = Operation & { demandes: number; ca: number; membresActifs: number; typeDocument: { libelle: string } | null; _count: { pieces: number } };
interface ServicesPartenaire { type: "PARTENAIRE"; operations: OpStat[]; offres: { id: string; titre: string; description: string; conditions: string | null; dateDebut: string | null; dateFin: string | null; cashbackPourcent: number | null; actif: boolean }[] }
interface ServicesOrg { type: "ORGANISATION"; prestations: ServicesPartenaire | null; commissions: { id: string; libelle: string; mode: "POURCENTAGE" | "MONTANT_FIXE"; valeur: number; canal: string; actif: boolean; obligatoire: boolean; cooperative: { name: string } | null }[]; intermediaire: { id: string; libelle: string; type: OpType; comIntermediaireMode: "POURCENTAGE" | "MONTANT_FIXE"; comIntermediaire: number; partenaire: { nom: string; couleur: string } }[] }

const GROUPES: { cle: string; titre: string; types: OpType[]; aide: string }[] = [
  { cle: "adhesion", titre: "Souscriptions et résiliations", types: ["SOUSCRIPTION", "RESILIATION"], aide: "Inscrire ou retirer un membre (véhicule, personne, coopérative)." },
  { cle: "demande", titre: "Demandes", types: ["DEMANDE"], aide: "Réservées aux membres inscrits." },
  { cle: "declaration", titre: "Déclarations", types: ["DECLARATION"], aide: "Périodiques ou ponctuelles, réservées aux membres inscrits." },
  { cle: "rdv", titre: "Rendez-vous", types: ["RENDEZ_VOUS"], aide: "Créneaux du planning de prestation ; la fin de prestation est calculée quand le rendez-vous est terminé." },
];

type OngletServices = { cle: string; titre: string; aide?: string; ops?: OpStat[]; offres?: boolean };

/** Prestations d'un partenaire (ou des services de la gare) en onglets : par rubrique, sinon par type ; offres. */
function PrestationsOnglets({ d }: { d: ServicesPartenaire }) {
  const avecRubriques = d.operations.some((o) => o.rubrique);
  const onglets: OngletServices[] = ((avecRubriques
    ? [...new Set(d.operations.map((o) => o.rubrique ?? "Autres"))].map((r) => ({ cle: r, titre: r, ops: d.operations.filter((o) => (o.rubrique ?? "Autres") === r) }))
    : GROUPES.map((g) => ({ cle: g.cle, titre: g.titre, aide: g.aide, ops: d.operations.filter((o) => g.types.includes(o.type)) })).filter((g) => g.ops.length > 0)
  ) as OngletServices[]).concat(d.offres.length ? [{ cle: "offres", titre: "Offres", aide: "Promotions et cashback proposés aux adhérents.", offres: true }] : []);
  const [cle, setCle] = useState("");
  const actif = onglets.find((o) => o.cle === cle) ?? onglets[0];
  if (!actif) return <p className="card p-5 text-sm text-neutral-500">Aucune prestation : le super admin CPP paramètre vos opérations.</p>;
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Rubriques des prestations" className="flex flex-wrap gap-2">
        {onglets.map((o) => (
          <button key={o.cle} role="tab" aria-selected={actif.cle === o.cle} onClick={() => setCle(o.cle)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ring-1 ${actif.cle === o.cle ? "bg-brand text-white ring-brand" : "bg-white text-neutral-600 ring-neutral-300 hover:ring-brand/50"}`}>
            {o.titre} <span className={actif.cle === o.cle ? "text-white/80" : "text-neutral-400"}>({o.offres ? d.offres.length : o.ops!.length})</span>
          </button>
        ))}
      </div>
      {actif.aide && <p className="text-sm text-neutral-500">{actif.aide}{actif.offres && <> <Link to="/espace/demandes?onglet=offres" className="font-semibold text-brand hover:underline">Gérer les offres</Link></>}</p>}
      {actif.offres ? (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {d.offres.map((o) => (
                    <article key={o.id} className={`card p-4 ${o.actif ? "" : "opacity-60"}`}>
                      <div className="mb-1 flex gap-1"><Badge className="bg-pink-50 text-pink-700 ring-pink-600/20">Offre</Badge>{o.cashbackPourcent ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">{o.cashbackPourcent} % cashback</Badge> : null}</div>
                      <h3 className="font-semibold">{o.titre}</h3>
                      <TexteLong texte={o.description} lignes={3} className="text-sm text-neutral-600" />
                      {(o.dateDebut || o.dateFin) && <p className="mt-1 text-xs text-neutral-500">Du {fmtDate(o.dateDebut)} au {fmtDate(o.dateFin)}</p>}
                    </article>
                  ))}
                </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {actif.ops!.map((o) => (
                      <article key={o.id} className={`card p-4 ${o.actif ? "" : "opacity-60"}`}>
                        <div className="mb-1 flex flex-wrap items-center gap-1"><Badge className={OP_COLOR[o.type]}>{OP_TYPE[o.type]}</Badge><Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">{CIBLE[o.cible]}</Badge>{!o.actif && <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactive</Badge>}</div>
                        <h3 className="font-semibold">{o.libelle}</h3>
                        <p className="text-sm font-semibold text-brand">{o.locationLocal ? "Loyer mensuel selon le local" : prixOp(o)}</p>
                        <ul className="mt-2 space-y-0.5 text-xs text-neutral-600">
                          {fmtDuree(o) && <li className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Durée de la prestation : <strong>{fmtDuree(o)}</strong></li>}
                          {o.delaiJours > 0 && <li>Délai de traitement : {o.delaiJours} jour(s)</li>}
                          {o.typeDocument && <li>Document délivré : {o.typeDocument.libelle}</li>}
                          {o._count.pieces > 0 && <li>{o._count.pieces} pièce(s) jointe(s) paramétrée(s)</li>}
                        </ul>
                        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-neutral-100 pt-2 text-center text-xs">
                          <div><p className="text-base font-bold">{o.type === "SOUSCRIPTION" ? o.membresActifs : "—"}</p><p className="text-neutral-500">membres</p></div>
                          <div><p className="text-base font-bold">{o.demandes}</p><p className="text-neutral-500">demandes</p></div>
                          <div><p className="text-base font-bold">{o.ca ? ar(o.ca) : "—"}</p><p className="text-neutral-500">CA</p></div>
                        </div>
                      </article>
                    ))}
        </div>
      )}
    </div>
  );
}

const ONGLETS_ORG = [["prestations", "Prestations de la gare"], ["commissions", "Commissions"], ["offres", "Offres distribuées"], ["intermediation", "Intermédiation"]] as const;

export function MesServicesPage() {
  const { estPartenaire } = useEspace();
  const [params, setParams] = useSearchParams();
  const q = useQuery({ queryKey: ["espace", "services"], queryFn: () => api<ServicesPartenaire | ServicesOrg>("espace/services") });
  if (!estPartenaire) {
    const d = q.data as ServicesOrg | undefined;
    const onglets = ONGLETS_ORG.filter(([k]) => k !== "prestations" || !!d?.prestations);
    const onglet = onglets.find(([k]) => k === params.get("onglet"))?.[0] ?? onglets[0][0];
    return (
      <>
        <PageHeader title="Mes services" subtitle={d?.prestations ? "Prestations proposées aux coopératives (comme un partenaire), commissions et offres distribuées" : "Commissions de l'organisation, offres distribuées et intermédiation"} actions={d?.prestations && <Link to="/espace/demandes" className="btn-primary"><Inbox className="h-4 w-4" /> Traiter les demandes</Link>} />
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
          <div className="card mb-4">
            <div role="tablist" className="flex gap-1 overflow-x-auto overflow-y-hidden px-3">
              {onglets.map(([k, l]) => <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setParams({ onglet: k }, { replace: true })} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>)}
            </div>
          </div>
          {onglet === "prestations" && d?.prestations && <PrestationsOnglets d={d.prestations} />}
          {onglet === "commissions" && <OrganisationPage />}
          {onglet === "offres" && <AccordsView titre="Offres partenaires distribuées par votre organisation" />}
          {onglet === "intermediation" && (
            <section className="card">
              <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Services partenaires avec commission d'intermédiation</h2>
              <QueryState isLoading={false} error={null} onRetry={() => q.refetch()} empty={d?.intermediaire.length === 0} emptyText="Aucun service ne rémunère l'intermédiation.">
                <div className="overflow-x-auto">
                  <table className="table-base">
                    <thead><tr><th>Partenaire</th><th>Opération</th><th className="text-right">Commission</th></tr></thead>
                    <tbody>{d?.intermediaire.map((o) => <tr key={o.id}><td><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: o.partenaire.couleur }} />{o.partenaire.nom}</td><td><Badge className={OP_COLOR[o.type]}>{OP_TYPE[o.type]}</Badge> {o.libelle}</td><td className="text-right font-semibold">{o.comIntermediaireMode === "POURCENTAGE" ? `${o.comIntermediaire} %` : ar(o.comIntermediaire)}</td></tr>)}</tbody>
                  </table>
                </div>
              </QueryState>
            </section>
          )}
        </QueryState>
      </>
    );
  }
  const d = q.data as ServicesPartenaire | undefined;
  return (
    <>
      <PageHeader title="Mes services" subtitle="Prestations proposées aux coopératives et à leurs membres, par rubrique" actions={<Link to="/espace/demandes?onglet=demandes" className="btn-primary"><Inbox className="h-4 w-4" /> Traiter les demandes</Link>} />
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={!!d && d.operations.length === 0 && d.offres.length === 0} emptyText="Aucune prestation : le super admin CPP paramètre vos opérations.">
        {d && <PrestationsOnglets d={d} />}
      </QueryState>
    </>
  );
}

/* ================================================================== */
/* Membres                                                              */
/* ================================================================== */

interface MembreLigne { id: string; type: string; libelle: string; cooperative: { id: string; name: string } | null; offre: string; depuis: string; jusquA: string | null; actif: boolean; nouveau: boolean }
interface MembresPage { total: number; page: number; taille: number; compteurs: Record<string, number>; lignes: MembreLigne[] }

export const TYPES_MEMBRES_PARTENAIRE = [["VEHICULE", "Véhicules"], ["PERSONNE", "Personnes"], ["COOPERATIVE", "Coopératives"], ["BUREAU", "Personnel"]] as const;
export const TYPES_MEMBRES_ORGANISATION = [["COOPERATIVE", "Coopératives"], ["VEHICULE", "Véhicules"], ["PERSONNE", "Chauffeurs et receveurs"], ["BUREAU", "Personnel"]] as const;

/** Membres de l'entité, par type (sous-menu Membres, comme dans la coopérative). */
export function EspaceMembresPage() {
  const { estPartenaire } = useEspace();
  const { type: typeUrl } = useParams();
  const [sp, setSp] = useSearchParams();
  const onglets = (estPartenaire ? TYPES_MEMBRES_PARTENAIRE : TYPES_MEMBRES_ORGANISATION) as unknown as [string, string][];
  const onglet = onglets.find(([k]) => k.toLowerCase() === typeUrl || k === sp.get("type"))?.[0] ?? onglets[0][0];
  const titre = onglets.find(([k]) => k === onglet)?.[1] ?? "Membres";
  return (
    <>
      <PageHeader title={`Membres — ${titre}`} subtitle={estPartenaire ? "Membres inscrits à vos offres (véhicules, personnes, coopératives) et votre personnel" : "Coopératives rattachées, leurs véhicules et chauffeurs, et votre personnel"} />
      {!typeUrl && <Onglets onglets={onglets} actif={onglet} onChange={(k) => setSp({ type: k }, { replace: true })} />}
      {onglet === "BUREAU" ? (
        <>
          <p className="mb-3 text-sm text-neutral-500">Votre personnel, par équipe : fiche salarié (détail, pièces jointes, agenda), carte CPP EPASS pour badger et se présenter chez les partenaires. Il apparaît dans le planning d'équipe.</p>
          <PersonnelListe />
        </>
      ) : (
        <ListeMembres key={onglet} type={onglet} estPartenaire={estPartenaire} />
      )}
    </>
  );
}

function ListeMembres({ type, estPartenaire }: { type: string; estPartenaire: boolean }) {
  const [statut, setStatut] = useState("ACTIFS");
  const [texte, setTexte] = useState("");
  const recherche = useDebounced(texte);
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ type, statut, page: String(page), taille: "20", ...(recherche ? { q: recherche } : {}) });
  const q = useQuery({ queryKey: ["espace", "membres", params.toString()], queryFn: () => api<MembresPage>(`espace/membres?${params}`), placeholderData: (prev) => prev });
  const c = q.data?.compteurs ?? {};
  const typeLib = (t: string) => CIBLE[t as keyof typeof CIBLE] ?? t;
  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 p-3">
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder={type === "COOPERATIVE" ? "Rechercher une coopérative" : "Rechercher (nom, immatriculation, coopérative)"} aria-label="Rechercher" value={texte} onChange={(e) => { setTexte(e.target.value); setPage(1); }} />
        </label>
        <div className="flex gap-1" role="group" aria-label="Filtrer par statut">
          {[["ACTIFS", "Actifs"], ["NOUVEAUX", "Nouveaux (mois)"], ["INACTIFS", "Inactifs"], ["TOUS", "Tous"]].filter(([k]) => estPartenaire || type === "PERSONNE" || (k !== "INACTIFS")).map(([k, l]) => (
            <button key={k} aria-pressed={statut === k} onClick={() => { setStatut(k); setPage(1); }} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ${statut === k ? "bg-ink text-white ring-ink" : "bg-white ring-neutral-200"}`}>{l}</button>
          ))}
        </div>
        <p className="w-full text-xs text-neutral-500">{Object.entries(c).map(([t, n]) => `${n} ${typeLib(t).toLowerCase()}${n > 1 ? "s" : ""}`).join(" · ")}</p>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.lignes.length === 0} emptyText={statut === "NOUVEAUX" ? "Aucun nouveau membre ce mois-ci." : type === "COOPERATIVE" && !estPartenaire ? "Aucune coopérative rattachée à votre organisation." : "Aucun membre."}>
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>{type === "COOPERATIVE" ? "Coopérative" : "Membre"}</th><th>Type</th>{type !== "COOPERATIVE" && <th>Coopérative</th>}<th>{estPartenaire ? "Offre souscrite" : "Détail"}</th><th>{estPartenaire ? "Inscrit le" : "Depuis le"}</th>{estPartenaire && <th>Fin</th>}<th>Statut</th></tr></thead>
            <tbody>
              {q.data?.lignes.map((m) => (
                <tr key={m.id}>
                  <td className="font-semibold">{m.libelle}</td>
                  <td>{typeLib(m.type)}</td>
                  {type !== "COOPERATIVE" && <td>{m.cooperative?.name ?? "—"}</td>}
                  <td>{m.offre}</td>
                  <td>{fmtDate(m.depuis)}</td>
                  {estPartenaire && <td>{m.jusquA ? fmtDate(m.jusquA) : "—"}</td>}
                  <td>{m.actif ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Actif</Badge> : <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactif</Badge>}{m.nouveau && <Badge className="ml-1 bg-blue-50 text-blue-700 ring-blue-600/20">Nouveau</Badge>}</td>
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

/* ================================================================== */
/* Vente : transactions, versements par coopérative, rapport mensuel    */
/* ================================================================== */

interface Transaction { id: string; numero: string; date: string; cooperative: { id: string; name: string }; libelle: string; type: string; beneficiaire: string; montant: number; commissions: number; net: number; paiement: keyof typeof PAIEMENT; mode: string | null; dateFinPrestation: string | null }
interface Transactions { mois: string; total: number; page: number; taille: number; totaux: { montant: number; net: number; commissions: number }; lignes: Transaction[] }
interface Versements { mois: string; totaux: { du: number; regle: number; reste: number; enAttente: number }; lignes: { cooperative: { id: string; name: string }; transactions: number; montant: number; du: number; regle: number; enAttente: number; reste: number; etat: "AUCUN" | "SOLDE" | "PARTIEL" | "A_VERSER" }[] }
interface Rapport { annee: number; totaux: { transactions: number; montant: number; du: number; regle: number; reste: number }; mois: { mois: string; transactions: number; montant: number; du: number; regle: number; reste: number; cooperatives: number }[]; parCooperative: { cooperative: string; mois: number[]; du: number; regle: number; reste: number }[] }

const ETAT: Record<Versements["lignes"][number]["etat"], [string, string]> = {
  SOLDE: ["Soldé", "bg-green-50 text-green-700 ring-green-600/20"],
  PARTIEL: ["Partiel", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  A_VERSER: ["À verser", "bg-red-50 text-red-700 ring-red-600/20"],
  AUCUN: ["—", "bg-neutral-100 text-neutral-500 ring-neutral-300"],
};

/** Vente → Les transactions (transactions, rapport mensuel) ou Versements (par coopérative, relevés de commissions). */
export function EspaceVentePage({ groupe = "transactions" }: { groupe?: "transactions" | "versements" }) {
  const { estPartenaire } = useEspace();
  const [sp, setSp] = useSearchParams();
  const onglets = (groupe === "transactions" ? [["transactions", "Transactions"], ["rapport", "Rapport mensuel"]] : [["versements", "Versements par coopérative"], ["releves", "Relevés de commissions"]]) as [string, string][];
  const onglet = onglets.find(([k]) => k === sp.get("onglet"))?.[0] ?? onglets[0][0];
  const [mois, setMois] = useState(moisCourant());
  return (
    <>
      <PageHeader
        title={groupe === "transactions" ? "Les transactions" : "Versements"}
        subtitle={groupe === "transactions" ? (estPartenaire ? "Paiements de vos prestations et rapport mensuel" : "Commissions sur les versements des départs et les services, rapport mensuel") : "Sommes dues ou versées par coopérative et relevés de commissions"}
        actions={onglet !== "rapport" && onglet !== "releves" && <label className="flex items-center gap-2 text-sm">Mois<input type="month" className="input py-1.5" value={mois} max={moisCourant()} onChange={(e) => e.target.value && setMois(e.target.value)} /></label>}
      />
      <Onglets onglets={onglets} actif={onglet} onChange={(k) => setSp({ onglet: k }, { replace: true })} />
      {onglet === "transactions" && <TransactionsView mois={mois} estPartenaire={estPartenaire} />}
      {onglet === "versements" && <VersementsView mois={mois} estPartenaire={estPartenaire} />}
      {onglet === "rapport" && <RapportMensuel estPartenaire={estPartenaire} />}
      {onglet === "releves" && <RelevesView />}
    </>
  );
}

/** Vente → Les commandes : prestations commandées (à encaisser ou encaissées) et, pour une organisation, matériel vendu. */
export function EspaceCommandesPage() {
  const { estPartenaire } = useEspace();
  return (
    <>
      <PageHeader title="Les commandes" subtitle={estPartenaire ? "Prestations commandées par les coopératives : paiement à recevoir, reçu ou reversé" : "Demandes à régler à la caisse de la gare et matériel vendu par votre organisation"} />
      <h2 className="mb-2 text-lg font-semibold">{estPartenaire ? "Prestations commandées" : "Encaissements à la caisse"}</h2>
      <DemandesTable paiementInitial="A_PAYER" />
      {!estPartenaire && (
        <>
          <h2 className="mb-2 mt-6 text-lg font-semibold">Matériel vendu ou commandé</h2>
          <CommandesVue />
        </>
      )}
    </>
  );
}

/** Mes services → Les demandes. Partenaire : demandes, adhésions, déclarations… ; organisation : demandes traitées (intermédiaire), demandes de retour. */
export function EspaceDemandesPage() {
  const { estPartenaire } = useEspace();
  if (estPartenaire)
    return (
      <>
        <PageHeader title="Les demandes" subtitle="Demandes, adhésions, déclarations, offres et pièces de vos prestations" />
        <PartenaireAdminPage />
      </>
    );
  return (
    <>
      <PageHeader title="Les demandes" subtitle="Demandes des coopératives que vous traitez et demandes d'ouverture de retour" />
      <div className="mb-4"><DemandesRetourGare /></div>
      <IntermediaireAgree />
      <DemandesIntermediaireVide />
    </>
  );
}

function DemandesIntermediaireVide() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ["services", "accords"], queryFn: () => api<{ id: string; mandataire: { id: string } | null }[]>("services/accords") });
  if (!q.data || q.data.some((a) => a.mandataire?.id === user?.organisationId)) return null;
  return <p className="card mt-4 p-6 text-center text-sm text-neutral-500">Aucun service ne vous confie le traitement des demandes des coopératives.</p>;
}

/** Mes services → Points de vente. Partenaire : ses points de vente (carte, TPE) ; organisation : sa gare. */
export function EspacePointsVentePage() {
  const { user } = useAuth();
  const { estPartenaire } = useEspace();
  const parts = useQuery({ queryKey: ["services", "partenaires"], queryFn: () => api<Partenaire[]>("services/partenaires"), enabled: estPartenaire });
  const prof = useQuery({ queryKey: ["espace", "profil"], queryFn: () => api<Profil>("espace/profil"), enabled: !estPartenaire });
  const p = parts.data?.find((x) => x.id === user?.partenaireId);
  return (
    <>
      <PageHeader title="Points de vente" subtitle={estPartenaire ? "Agences et guichets où les membres des coopératives sont servis" : "Gare et caisse où les coopératives règlent leurs services"} />
      {estPartenaire ? (
        <QueryState isLoading={parts.isLoading} error={parts.error} onRetry={() => parts.refetch()} empty={!!parts.data && !p} emptyText="Partenaire introuvable.">
          {p && <div className="space-y-4"><PointsVenteView p={p} canEdit /><MesLocauxView /></div>}
        </QueryState>
      ) : (
        <QueryState isLoading={prof.isLoading} error={prof.error} onRetry={() => prof.refetch()}>
          {prof.data && (
            <section className="card p-5">
              {prof.data.arret ? (
                <>
                  <h2 className="font-semibold">{prof.data.arret.nom}</h2>
                  <p className="text-sm text-neutral-600">{prof.data.arret.ville} · <span className="font-mono">{prof.data.arret.lat.toFixed(4)}, {prof.data.arret.lng.toFixed(4)}</span></p>
                  <p className="mt-2 text-sm text-neutral-600">Caisse de la gare : les coopératives y règlent les services payables en caisse (cartes CPP EPASS, porte-badges…). Les encaissements se suivent dans Vente → Les commandes ; le matériel installé (écrans, TPE) dans Mon matériel.</p>
                </>
              ) : (
                <p className="text-sm text-neutral-500">Aucune gare n'est reliée à votre organisation.</p>
              )}
              {user?.organisationType === "GARE" && <Link to="/locaux" className="btn-primary mt-3 inline-flex"><Building2 className="h-4 w-4" /> Locaux et locations de la gare</Link>}
            </section>
          )}
          {user?.organisationType === "GARE" ? (
            <section className="card mt-4 p-5"><h2 className="mb-2 font-semibold">Réseau CPP</h2><Reseau admin={false} /></section>
          ) : (
            <div className="mt-4 space-y-4"><MesLocauxView /><MesPointsVenteView /></div>
          )}
        </QueryState>
      )}
    </>
  );
}

/** Planning → Planning de prestation (rendez-vous des prestations). */
export function EspacePlanningPrestationPage() {
  const { user } = useAuth();
  const { estPartenaire } = useEspace();
  const parts = useQuery({ queryKey: ["services", "partenaires"], queryFn: () => api<Partenaire[]>("services/partenaires"), enabled: estPartenaire });
  const p = parts.data?.find((x) => x.id === user?.partenaireId);
  const aDesRdv = !!p?.operations.some((o) => o.type === "RENDEZ_VOUS");
  return (
    <>
      <PageHeader title="Planning de prestation" subtitle="Créneaux et rendez-vous des prestations sur rendez-vous" />
      {!estPartenaire ? (
        <p className="card p-6 text-center text-sm text-neutral-500">Les services traités par votre organisation ne se font pas sur rendez-vous. Le planning de votre personnel est dans Planning → Planning de l'équipe.</p>
      ) : (
        <QueryState isLoading={parts.isLoading} error={parts.error} onRetry={() => parts.refetch()} empty={!!parts.data && !aDesRdv} emptyText="Aucune prestation sur rendez-vous : le super admin CPP les paramètre dans vos opérations.">
          {p && <PlanningPrestation p={p} />}
        </QueryState>
      )}
    </>
  );
}

function TransactionsView({ mois, estPartenaire }: { mois: string; estPartenaire: boolean }) {
  const [texte, setTexte] = useState("");
  const recherche = useDebounced(texte);
  const [paiement, setPaiement] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ mois, page: String(page), taille: "20", ...(recherche ? { q: recherche } : {}), ...(paiement ? { paiement } : {}) });
  const q = useQuery({ queryKey: ["espace", "transactions", params.toString()], queryFn: () => api<Transactions>(`espace/transactions?${params}`), placeholderData: (prev) => prev });
  const t = q.data?.totaux;
  return (
    <>
      {t && (
        <div className="mb-4 grid grid-cols-3 gap-3">
          <Kpi icon={TrendingUp} label={estPartenaire ? "Montant des prestations" : "Recettes concernées"} value={ar(t.montant)} sub={`${q.data!.total} transaction(s) — ${nomMoisLong(mois)}`} />
          <Kpi icon={Coins} label={estPartenaire ? "Commissions (CPP, coop., gare)" : "Vos commissions"} value={ar(t.commissions)} />
          <Kpi icon={Wallet} label={estPartenaire ? "Net partenaire" : "Net à recevoir"} value={ar(t.net)} tone="text-brand" />
        </div>
      )}
      <section className="card">
        <div className="flex flex-wrap gap-2 border-b border-neutral-100 p-3">
          <label className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
            <input className="input pl-9" placeholder="N°, prestation, bénéficiaire, coopérative" aria-label="Rechercher une transaction" value={texte} onChange={(e) => { setTexte(e.target.value); setPage(1); }} />
          </label>
          <select className="input w-auto" aria-label="Filtrer par paiement" value={paiement} onChange={(e) => { setPaiement(e.target.value); setPage(1); }}>
            <option value="">Tous les paiements</option>
            <option value="A_PAYER">{estPartenaire ? "À payer" : "À verser"}</option>
            <option value="PAYE">Payé (à reverser)</option>
            <option value="REVERSE">{estPartenaire ? "Reversé" : "Versé"}</option>
          </select>
        </div>
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.lignes.length === 0} emptyText={`Aucune transaction en ${nomMoisLong(mois)}.`}>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>N°</th><th>Date</th><th>Coopérative</th><th>Prestation</th><th>Bénéficiaire</th><th className="text-right">Montant</th><th className="text-right">Commissions</th><th className="text-right">Net</th><th>Paiement</th></tr></thead>
              <tbody>
                {q.data?.lignes.map((x) => (
                  <tr key={x.id}>
                    <td className="font-mono text-xs font-semibold">{x.numero}</td>
                    <td>{fmtDate(x.date)}</td>
                    <td>{x.cooperative.name}</td>
                    <td>{OP_TYPE[x.type as OpType] ? <Badge className={OP_COLOR[x.type as OpType]}>{OP_TYPE[x.type as OpType]}</Badge> : <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">Versement</Badge>} {x.libelle}{x.dateFinPrestation && <p className="text-[11px] text-neutral-500">fin de prestation le {fmtDate(x.dateFinPrestation)}</p>}</td>
                    <td>{x.beneficiaire}</td>
                    <td className="text-right">{ar(x.montant)}</td>
                    <td className="text-right">{ar(x.commissions)}</td>
                    <td className="text-right font-semibold">{ar(x.net)}</td>
                    <td><Badge className={PAIEMENT[x.paiement]?.[1] ?? ""}>{x.type === "VERSEMENT" ? (x.paiement === "REVERSE" ? "Versé" : "À verser") : PAIEMENT[x.paiement]?.[0]}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {q.data && <Pager page={q.data.page} pageSize={q.data.taille} total={q.data.total} onPage={setPage} />}
        </QueryState>
      </section>
    </>
  );
}

function VersementsView({ mois, estPartenaire }: { mois: string; estPartenaire: boolean }) {
  const q = useQuery({ queryKey: ["espace", "versements", mois], queryFn: () => api<Versements>(`espace/versements?mois=${mois}`) });
  const t = q.data?.totaux;
  return (
    <>
      {t && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon={Coins} label="Total dû" value={ar(t.du)} sub={nomMoisLong(mois)} />
          <Kpi icon={Wallet} label="Réglé" value={ar(t.regle)} tone="text-green-700" />
          <Kpi icon={Clock} label={estPartenaire ? "Payé, à reverser par CPP" : "Payé, en cours"} value={ar(t.enAttente)} />
          <Kpi icon={Inbox} label="Reste à verser" value={ar(t.reste)} tone={t.reste ? "text-brand" : undefined} />
        </div>
      )}
      <section className="card">
        <p className="border-b border-neutral-100 px-5 py-3 text-sm text-neutral-500">
          {estPartenaire ? "Net partenaire des prestations de chaque coopérative : réglé quand CPP a reversé, à reverser quand la coopérative a payé." : "Commission système de l'organisation sur les versements des départs et commissions d'intermédiation, par coopérative."}
        </p>
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.lignes.length === 0} emptyText={`Aucun versement attendu en ${nomMoisLong(mois)}.`}>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Coopérative</th><th className="text-right">Transactions</th><th className="text-right">Montant</th><th className="text-right">Dû</th><th className="text-right">Réglé</th><th className="text-right">Reste</th><th>État</th></tr></thead>
              <tbody>
                {q.data?.lignes.map((l) => (
                  <tr key={l.cooperative.id}>
                    <td className="font-semibold">{l.cooperative.name}</td>
                    <td className="text-right">{l.transactions}</td>
                    <td className="text-right">{ar(l.montant)}</td>
                    <td className="text-right">{ar(l.du)}</td>
                    <td className="text-right text-green-700">{ar(l.regle)}</td>
                    <td className="text-right font-semibold">{ar(l.reste)}</td>
                    <td><Badge className={ETAT[l.etat][1]}>{ETAT[l.etat][0]}</Badge>{l.enAttente > 0 && <span className="ml-1 text-xs text-neutral-500">{ar(l.enAttente)} payé, à reverser</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>
      </section>
    </>
  );
}

function RapportMensuel({ estPartenaire }: { estPartenaire: boolean }) {
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const q = useQuery({ queryKey: ["espace", "rapport", annee], queryFn: () => api<Rapport>(`espace/rapport-mensuel?annee=${annee}`) });
  const r = q.data;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <label className="flex items-center gap-2 text-sm">Année<select className="input w-auto py-1.5" value={annee} onChange={(e) => setAnnee(Number(e.target.value))}>{[0, 1, 2].map((i) => new Date().getFullYear() - i).map((a) => <option key={a}>{a}</option>)}</select></label>
        <button className="btn-ghost" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</button>
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
        {r && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi icon={TrendingUp} label="Transactions" value={r.totaux.transactions} sub={`Année ${r.annee}`} />
              <Kpi icon={Coins} label="Dû sur l'année" value={ar(r.totaux.du)} sub={`sur ${ar(r.totaux.montant)} ${estPartenaire ? "de prestations" : "de recettes"}`} />
              <Kpi icon={Wallet} label="Réglé" value={ar(r.totaux.regle)} tone="text-green-700" />
              <Kpi icon={Inbox} label="Reste à verser" value={ar(r.totaux.reste)} tone={r.totaux.reste ? "text-brand" : undefined} />
            </div>
            <section className="card p-5">
              <h2 className="mb-3 font-semibold">Montants dus par mois — {r.annee}</h2>
              <Barres data={r.mois} valeur={(d: Rapport["mois"][number]) => d.du} format={ar} />
            </section>
            <section className="card">
              <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Synthèse mensuelle des versements</h2>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Mois</th><th className="text-right">Coopératives</th><th className="text-right">Transactions</th><th className="text-right">Montant</th><th className="text-right">Dû</th><th className="text-right">Réglé</th><th className="text-right">Reste</th></tr></thead>
                  <tbody>
                    {r.mois.map((m) => (
                      <tr key={m.mois} className={m.transactions ? "" : "text-neutral-400"}>
                        <td className="capitalize">{nomMoisLong(m.mois)}</td>
                        <td className="text-right">{m.cooperatives}</td>
                        <td className="text-right">{m.transactions}</td>
                        <td className="text-right">{ar(m.montant)}</td>
                        <td className="text-right">{ar(m.du)}</td>
                        <td className="text-right">{ar(m.regle)}</td>
                        <td className="text-right font-semibold">{ar(m.reste)}</td>
                      </tr>
                    ))}
                    <tr className="bg-neutral-50 font-semibold"><td>Total</td><td /><td className="text-right">{r.totaux.transactions}</td><td className="text-right">{ar(r.totaux.montant)}</td><td className="text-right">{ar(r.totaux.du)}</td><td className="text-right">{ar(r.totaux.regle)}</td><td className="text-right">{ar(r.totaux.reste)}</td></tr>
                  </tbody>
                </table>
              </div>
            </section>
            <section className="card">
              <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Dû par coopérative et par mois</h2>
              {r.parCooperative.length === 0 ? <p className="p-5 text-sm text-neutral-500">Aucune transaction sur l'année.</p> : (
                <div className="overflow-x-auto">
                  <table className="table-base text-xs">
                    <thead><tr><th>Coopérative</th>{r.mois.map((m) => <th key={m.mois} className="text-right">{nomMois(m.mois)}</th>)}<th className="text-right">Dû</th><th className="text-right">Reste</th></tr></thead>
                    <tbody>{r.parCooperative.map((c) => <tr key={c.cooperative}><td className="font-semibold">{c.cooperative}</td>{c.mois.map((v, i) => <td key={i} className="text-right">{v ? v.toLocaleString("fr-FR") : "·"}</td>)}<td className="text-right font-semibold">{ar(c.du)}</td><td className="text-right">{ar(c.reste)}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </QueryState>
    </>
  );
}

/** Organisation intermédiaire agréée d'un partenaire (ex. G2TP pour ARO) : demandes à traiter et voyageurs assurés. */
function IntermediaireAgree() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ["services", "accords"], queryFn: () => api<{ id: string; mandataire: { id: string } | null; partenaire: { nom: string } }[]>("services/accords") });
  const accords = (q.data ?? []).filter((a) => a.mandataire?.id === user?.organisationId);
  if (!accords.length) return null;
  return (
    <div className="mt-4 space-y-4">
      <section>
        <h2 className="mb-1 text-lg font-semibold">Demandes des coopératives à traiter</h2>
        <p className="mb-2 text-sm text-neutral-500">Services que vous traitez : {[...new Set(accords.map((a) => a.partenaire.nom))].join(", ")}. Prise en charge, encaissement, validation (contrat ou attestation, carte émise…), fin de prestation.</p>
        <DemandesTable />
      </section>
      <BordereauView />
    </div>
  );
}
