import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, CheckCircle2, ExternalLink, FileText, FileX2, Plus, Search, ShieldCheck, Upload } from "lucide-react";
import { api, put, post } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, Pager, QueryState, TexteLong, useDebounced } from "../../components/ui";
import { envoyer } from "../services/shared";
import { CATEGORIE, fmtDate, type Categorie } from "../services/types";

/* ================================================================== */
/* Types et libellés                                                    */
/* ================================================================== */

type Etat = "OK" | "EXPIRE_BIENTOT" | "EXPIRE" | "MANQUANT";
type CibleDoc = "VEHICULE" | "CHAUFFEUR" | "PROPRIETAIRE" | "MEMBRE" | "COOPERATIVE" | "PARTENAIRE" | "ORGANISATION" | "PERSONNEL";
type OrgType = "GARE" | "REGULATEUR" | "COLLECTIF" | "AUTRE";

interface Kpi { total: number; ok: number; bientot: number; expire: number; manquant: number; taux: number }
interface Item {
  cle: string; cooperative: { id: string; name: string } | null; titulaireType: CibleDoc; titulaireId: string; titulaire: string;
  type: { id: string; code: string; libelle: string; obligatoire: boolean; exigeAuDepart: boolean };
  etat: Etat; jours: number | null; dateValidite: string | null; numero: string | null; version: number | null; fichier: string | null; partenaires: { id: string; nom: string }[];
}
interface Conformite {
  profil: "COOPERATIVE" | "PARTENAIRE" | "GARE" | "REGULATEUR" | "COLLECTIF"; titre: string; description: string;
  kpi: Kpi; parCible: Record<string, Kpi>; parCooperative: ({ cooperative: { id: string; name: string }; vehiculesNonConformes: number } & Kpi)[];
  types: { id: string; libelle: string; cible: CibleDoc }[]; total: number; page: number; taille: number; items: Item[];
}
interface TypeDoc {
  id: string; code: string; libelle: string; cible: CibleDoc; typeVehicule: string | null; dureeValiditeMois: number | null; obligatoire: boolean; description: string | null;
  typesOrganisation: OrgType[]; categoriesPartenaire: Categorie[]; alerteJours: number; exigeAuDepart: boolean;
  operations: { id: string; libelle: string; partenaire: { id: string; nom: string; couleur: string } }[];
}
interface DocEntite { id: string; libelle: string; version: number; numero: string | null; dateDebut: string | null; dateValidite: string | null; fichier: string | null; commentaire: string | null; auteurNom: string | null; createdAt: string; typeDocumentId: string | null }
interface MesDocuments {
  titulaire: { type: "COOPERATIVE" | "PARTENAIRE" | "ORGANISATION"; id: string; nom: string; orgType: OrgType | null; categorie: Categorie | null };
  attendus: { type: TypeDoc; courant: DocEntite | null; etat: Etat; jours: number | null; versions: DocEntite[] }[];
  autres: DocEntite[]; taux: number;
}

export const CIBLE_DOC: Record<CibleDoc, string> = { VEHICULE: "Véhicule", CHAUFFEUR: "Chauffeur", PROPRIETAIRE: "Propriétaire", MEMBRE: "Membre de bureau", COOPERATIVE: "Coopérative", PARTENAIRE: "Partenaire", ORGANISATION: "Organisation", PERSONNEL: "Personnel (partenaires, organisations)" };
const ORG_TYPE: Record<OrgType, string> = { GARE: "Gare routière", REGULATEUR: "Régulateur", COLLECTIF: "Collectif", AUTRE: "Autre" };
const ETAT: Record<Etat, [string, string]> = {
  OK: ["Valide", "bg-green-50 text-green-700 ring-green-600/20"],
  EXPIRE_BIENTOT: ["Expire bientôt", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  EXPIRE: ["Expiré", "bg-red-50 text-red-700 ring-red-600/20"],
  MANQUANT: ["Manquant", "bg-neutral-100 text-neutral-600 ring-neutral-300"],
};
const TYPE_PARAM: Partial<Record<CibleDoc, string>> = { CHAUFFEUR: "chauffeurs", PROPRIETAIRE: "proprietaires", MEMBRE: "bureau" };

function EtatBadge({ etat, jours, date }: { etat: Etat; jours?: number | null; date?: string | null }) {
  return (
    <span className="inline-flex flex-col">
      <Badge className={ETAT[etat][1]}>{ETAT[etat][0]}</Badge>
      {date && <span className="mt-0.5 text-[11px] text-neutral-500">{etat === "EXPIRE" ? "depuis le" : "jusqu'au"} {fmtDate(date)}{jours != null && jours >= 0 ? ` (${jours} j)` : ""}</span>}
    </span>
  );
}

function Onglets<K extends string>({ onglets, actif, onChange }: { onglets: [K, string][]; actif: K; onChange: (k: K) => void }) {
  return (
    <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
      <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
        {onglets.map(([k, l]) => <button key={k} role="tab" aria-selected={actif === k} onClick={() => onChange(k)} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${actif === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>)}
      </div>
    </nav>
  );
}

function Tuiles({ k }: { k: Kpi }) {
  const t = [
    { icon: ShieldCheck, label: "Taux de conformité", v: `${k.taux} %`, cls: k.taux >= 90 ? "text-green-700" : k.taux >= 70 ? "text-amber-700" : "text-brand", sub: `${k.ok} / ${k.total} documents valides` },
    { icon: CalendarClock, label: "Expirent bientôt", v: k.bientot, cls: k.bientot ? "text-amber-700" : "", sub: "à renouveler" },
    { icon: AlertTriangle, label: "Expirés", v: k.expire, cls: k.expire ? "text-red-700" : "", sub: "à régulariser" },
    { icon: FileX2, label: "Manquants", v: k.manquant, cls: k.manquant ? "text-neutral-800" : "", sub: "à déposer" },
  ];
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {t.map((x) => (
        <div key={x.label} className="card p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500"><x.icon className="h-3.5 w-3.5" aria-hidden /> {x.label}</p>
          <p className={`mt-1 text-2xl font-bold ${x.cls}`}>{x.v}</p>
          <p className="text-xs text-neutral-500">{x.sub}</p>
        </div>
      ))}
    </div>
  );
}

function Jauge({ taux }: { taux: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 rounded bg-neutral-100"><div className={`h-2 rounded ${taux >= 90 ? "bg-green-600" : taux >= 70 ? "bg-amber-500" : "bg-brand"}`} style={{ width: `${taux}%` }} /></div>
      <span className="text-xs font-semibold">{taux} %</span>
    </div>
  );
}

/* ================================================================== */
/* Page                                                                 */
/* ================================================================== */

export function DocumentsV2Page() {
  const { user } = useAuth();
  const role = user?.role;
  const [sp, setSp] = useSearchParams();
  const onglets: [string, string][] =
    role === "ADMIN"
      ? [["synthese", "Synthèse"], ["conformite", "Conformité d'une coopérative"], ["referentiel", "Référentiel et règles"]]
      : role === "PARTENAIRE"
        ? [["conformite", "Échéances chez vos adhérents"], ["mes", "Mes documents"], ["referentiel", "Référentiel"]]
        : role === "ORGANISATION"
          ? [["conformite", "Conformité"], ["mes", "Mes documents"], ["referentiel", "Référentiel"]]
          : [["tableau", "Tableau de bord"], ["conformite", "Conformité"], ["echeancier", "Échéancier"], ["mes", "Documents de la coopérative"], ["referentiel", "Référentiel"]];
  const onglet = onglets.find(([k]) => k === sp.get("onglet"))?.[0] ?? onglets[0][0];
  const [coopAdmin, setCoopAdmin] = useState(sp.get("cooperativeId") ?? "");
  const sousTitre =
    role === "ADMIN" ? "Référentiel unique, règles par profil et conformité de toutes les entités"
      : role === "PARTENAIRE" ? "Documents que vous délivrez chez vos adhérents et documents de votre entreprise"
        : role === "ORGANISATION" ? `${user?.organisationType ? ORG_TYPE[user.organisationType] : "Organisation"} — contrôle des documents des coopératives rattachées et documents de l'organisation`
          : "Conformité des véhicules, des personnes et de la coopérative, échéances et renouvellements";
  return (
    <>
      <PageHeader title={user?.role === "PARTENAIRE" || user?.role === "ORGANISATION" ? "Mes documents" : "Gestion des documents"} subtitle={sousTitre} />
      <Onglets onglets={onglets} actif={onglet} onChange={(k) => setSp({ onglet: k }, { replace: true })} />
      {onglet === "synthese" && <SyntheseAdmin onVoir={(id) => { setCoopAdmin(id); setSp({ onglet: "conformite", cooperativeId: id }, { replace: true }); }} />}
      {onglet === "conformite" && (role === "ADMIN" ? <ChoixCoop value={coopAdmin} onChange={(id) => { setCoopAdmin(id); setSp({ onglet: "conformite", cooperativeId: id }, { replace: true }); }} /> : <ConformiteView />)}
      {onglet === "tableau" && <TableauCoop onAller={(o) => setSp({ onglet: o }, { replace: true })} />}
      {onglet === "echeancier" && <ConformiteView jours={90} />}
      {onglet === "mes" && <MesDocumentsView />}
      {onglet === "referentiel" && <Referentiel admin={role === "ADMIN"} />}
    </>
  );
}

/* ================================================================== */
/* Conformité (tous profils)                                            */
/* ================================================================== */

function ChoixCoop({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const q = useQuery({ queryKey: ["docv2", "synthese"], queryFn: () => api<{ cooperatives: { cooperative: { id: string; name: string } }[] }>("documents-v2/synthese") });
  return (
    <>
      <label className="mb-4 flex max-w-md flex-col text-sm">Coopérative
        <select className="input mt-1" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Choisir —</option>
          {q.data?.cooperatives.map((c) => <option key={c.cooperative.id} value={c.cooperative.id}>{c.cooperative.name}</option>)}
        </select>
      </label>
      {value ? <ConformiteView key={value} cooperativeId={value} /> : <p className="card p-6 text-center text-sm text-neutral-500">Choisissez une coopérative pour voir sa conformité.</p>}
    </>
  );
}

function ConformiteView({ cooperativeId, jours }: { cooperativeId?: string; jours?: number }) {
  const [cible, setCible] = useState("");
  const [etat, setEtat] = useState(jours ? "" : "ALERTES");
  const [coop, setCoop] = useState("");
  const [texte, setTexte] = useState("");
  const recherche = useDebounced(texte);
  const [page, setPage] = useState(1);
  const [ajout, setAjout] = useState<Item | null>(null);
  const params = new URLSearchParams({ page: String(page), taille: "25", ...(cooperativeId ? { cooperativeId } : {}), ...(jours ? { jours: String(jours) } : {}), ...(cible ? { cible } : {}), ...(etat ? { etat } : {}), ...(coop ? { coop } : {}), ...(recherche ? { q: recherche } : {}) });
  const q = useQuery({ queryKey: ["docv2", "conformite", params.toString()], queryFn: () => api<Conformite>(`documents-v2/conformite?${params}`), placeholderData: (p) => p });
  const d = q.data;
  const estCoop = d?.profil === "COOPERATIVE";
  const multiCoop = !!d && !estCoop;
  const reset = (f: () => void) => { f(); setPage(1); };
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      {d && (
        <>
          {!jours && (
            <div className="mb-3">
              <h2 className="text-lg font-semibold">{d.titre}</h2>
              <p className="text-sm text-neutral-500">{d.description}</p>
            </div>
          )}
          {jours ? <p className="mb-3 text-sm text-neutral-500">Documents expirés ou qui expirent dans les {jours} prochains jours, du plus urgent au plus lointain.</p> : <Tuiles k={d.kpi} />}
          {multiCoop && !jours && d.parCooperative.length > 0 && (
            <section className="card mb-4">
              <h3 className="border-b border-neutral-100 px-5 py-3 font-semibold">Par coopérative</h3>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Coopérative</th><th>Conformité</th><th className="text-right">Expirés</th><th className="text-right">Manquants</th><th className="text-right">Bientôt</th>{d.profil === "GARE" && <th className="text-right">Véhicules à bloquer</th>}<th /></tr></thead>
                  <tbody>
                    {d.parCooperative.map((c) => (
                      <tr key={c.cooperative.id}>
                        <td className="font-semibold">{c.cooperative.name}</td>
                        <td><Jauge taux={c.taux} /></td>
                        <td className="text-right text-red-700">{c.expire}</td>
                        <td className="text-right">{c.manquant}</td>
                        <td className="text-right text-amber-700">{c.bientot}</td>
                        {d.profil === "GARE" && <td className="text-right font-semibold">{c.vehiculesNonConformes}</td>}
                        <td><button className="text-sm font-semibold text-brand hover:underline" onClick={() => reset(() => setCoop(coop === c.cooperative.id ? "" : c.cooperative.id))}>{coop === c.cooperative.id ? "Toutes" : "Filtrer"}</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <section className="card">
            <div className="flex flex-wrap gap-2 border-b border-neutral-100 p-3">
              <label className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
                <input className="input pl-9" placeholder="Titulaire, document, coopérative" aria-label="Rechercher" value={texte} onChange={(e) => reset(() => setTexte(e.target.value))} />
              </label>
              {Object.keys(d.parCible).length > 1 && (
                <select className="input w-auto" aria-label="Filtrer par titulaire" value={cible} onChange={(e) => reset(() => setCible(e.target.value))}>
                  <option value="">Tous les titulaires</option>
                  {Object.entries(d.parCible).map(([c, k]) => <option key={c} value={c}>{CIBLE_DOC[c as CibleDoc]} ({k.taux} %)</option>)}
                </select>
              )}
              {!jours && (
                <select className="input w-auto" aria-label="Filtrer par état" value={etat} onChange={(e) => reset(() => setEtat(e.target.value))}>
                  <option value="ALERTES">À traiter (expirés, manquants, bientôt)</option>
                  <option value="EXPIRE">Expirés</option>
                  <option value="MANQUANT">Manquants</option>
                  <option value="EXPIRE_BIENTOT">Expirent bientôt</option>
                  <option value="OK">Valides</option>
                  <option value="">Tous</option>
                </select>
              )}
            </div>
            <QueryState isLoading={false} error={null} onRetry={() => q.refetch()} empty={d.items.length === 0} emptyText={etat === "ALERTES" || jours ? "Rien à traiter : tous les documents sont à jour." : "Aucun document."}>
              {/* Mobile : cartes */}
              <ul className="divide-y divide-neutral-100 md:hidden">
                {d.items.map((i) => (
                  <li key={i.cle} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold">{i.type.libelle}</p>
                        <p className="text-sm">{CIBLE_DOC[i.titulaireType]} · {i.titulaire}</p>
                        {multiCoop && <p className="text-xs text-neutral-500">{i.cooperative?.name}</p>}
                      </div>
                      <EtatBadge etat={i.etat} jours={i.jours} date={i.dateValidite} />
                    </div>
                    <Actions i={i} estCoop={estCoop} onAjout={() => setAjout(i)} />
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto md:block">
                <table className="table-base">
                  <thead><tr><th>Document</th><th>Titulaire</th>{multiCoop && <th>Coopérative</th>}<th>État</th>{estCoop && <th>N° / version</th>}<th>Renouvellement</th>{estCoop && <th />}</tr></thead>
                  <tbody>
                    {d.items.map((i) => (
                      <tr key={i.cle}>
                        <td className="whitespace-normal"><span className="font-semibold">{i.type.libelle}</span>{!i.type.obligatoire && <span className="ml-1 text-xs text-neutral-400">facultatif</span>}{i.type.exigeAuDepart && <Badge className="ml-1 bg-blue-50 text-blue-700 ring-blue-600/20">Exigé au départ</Badge>}</td>
                        <td>{estCoop ? <LienTitulaire i={i} /> : i.titulaire} <span className="text-xs text-neutral-400">{CIBLE_DOC[i.titulaireType]}</span></td>
                        {multiCoop && <td>{i.cooperative?.name}</td>}
                        <td><EtatBadge etat={i.etat} jours={i.jours} date={i.dateValidite} /></td>
                        {estCoop && <td className="text-xs">{i.numero ?? "—"}{i.version ? ` · v${i.version}` : ""}{i.fichier && <a className="ml-1 text-brand hover:underline" href={urlFichier(i)} target="_blank" rel="noreferrer">voir</a>}</td>}
                        <td className="whitespace-normal text-xs">{i.partenaires.length ? i.partenaires.map((p) => estCoop ? <Link key={p.id} to={`/services/${p.id}`} className="mr-2 inline-flex items-center gap-0.5 font-semibold text-brand hover:underline">{p.nom}<ExternalLink className="h-3 w-3" /></Link> : <span key={p.id} className="mr-2">{p.nom}</span>) : <span className="text-neutral-400">—</span>}</td>
                        {estCoop && <td className="text-right"><button className="btn-ghost px-2 py-1 text-xs" onClick={() => setAjout(i)}><Upload className="h-3.5 w-3.5" /> Déposer</button></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager page={d.page} pageSize={d.taille} total={d.total} onPage={setPage} />
            </QueryState>
          </section>
          {ajout && <DepotModal item={ajout} cooperativeId={cooperativeId} onClose={() => setAjout(null)} />}
        </>
      )}
    </QueryState>
  );
}

function urlFichier(i: Item) {
  if (!i.fichier) return undefined;
  if (i.titulaireType === "VEHICULE") return `/api/v2/files/${i.fichier}`;
  if (i.titulaireType === "COOPERATIVE") return `/api/documents-v2/fichiers/${i.fichier}`;
  return `/api/membres-fichiers/${i.fichier}`;
}

function LienTitulaire({ i }: { i: Item }) {
  const to = i.titulaireType === "VEHICULE" ? `/vehicules/${i.titulaireId}` : TYPE_PARAM[i.titulaireType] ? `/membres/${TYPE_PARAM[i.titulaireType]}/${i.titulaireId}` : null;
  return to ? <Link to={to} className="font-medium hover:text-brand hover:underline">{i.titulaire}</Link> : <span className="font-medium">{i.titulaire}</span>;
}

function Actions({ i, estCoop, onAjout }: { i: Item; estCoop: boolean; onAjout: () => void }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      {estCoop && <button className="btn-ghost px-2 py-1 text-xs" onClick={onAjout}><Upload className="h-3.5 w-3.5" /> Déposer</button>}
      {estCoop && i.fichier && <a className="font-semibold text-brand hover:underline" href={urlFichier(i)} target="_blank" rel="noreferrer">Voir le fichier</a>}
      {i.partenaires.map((p) => estCoop ? <Link key={p.id} to={`/services/${p.id}`} className="font-semibold text-brand hover:underline">Renouveler chez {p.nom}</Link> : <span key={p.id} className="text-neutral-500">Délivré par {p.nom}</span>)}
    </div>
  );
}

/** Dépôt d'une nouvelle version depuis la conformité (véhicule, membre ou coopérative). */
function DepotModal({ item, cooperativeId, onClose }: { item: Item; cooperativeId?: string; onClose: () => void }) {
  const qc = useQueryClient();
  const types = useQuery({ queryKey: ["services", "types-documents"], queryFn: () => api<TypeDoc[]>("services/types-documents") });
  const t = types.data?.find((x) => x.id === item.type.id);
  const fichier = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ numero: "", dateDebut: "", dateValidite: "" });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => {
      const form = new FormData();
      const file = fichier.current?.files?.[0];
      if (file) form.append("fichier", file);
      if (f.numero) form.append("numero", f.numero);
      if (f.dateValidite) form.append("dateValidite", f.dateValidite);
      const suffixe = cooperativeId ? `?cooperativeId=${cooperativeId}` : "";
      if (item.titulaireType === "VEHICULE") {
        const typeV = t?.typeVehicule ?? "AUTRE";
        form.append("type", typeV);
        if (typeV === "AUTRE") form.append("libelle", item.type.libelle);
        if (f.dateDebut) form.append("dateDebut", f.dateDebut);
        return envoyer("POST", `v2/vehicules/${item.titulaireId}/documents${suffixe}`, form);
      }
      if (item.titulaireType === "COOPERATIVE") {
        form.append("typeDocumentId", item.type.id);
        if (f.dateDebut) form.append("dateDebut", f.dateDebut);
        if (cooperativeId) { form.append("titulaireType", "COOPERATIVE"); form.append("titulaireId", cooperativeId); }
        return envoyer("POST", "documents-v2/mes-documents", form);
      }
      form.append("typeDocumentId", item.type.id);
      return envoyer("POST", `membres/${TYPE_PARAM[item.titulaireType]}/${item.titulaireId}/documents${suffixe}`, form);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["docv2"] }); onClose(); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title={`${item.type.libelle} — ${item.titulaire}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }}>
        <p className="text-sm text-neutral-500">Nouvelle version{item.version ? ` (actuelle : v${item.version})` : ""}. {t?.dureeValiditeMois ? `Validité habituelle : ${t.dureeValiditeMois} mois.` : ""}</p>
        <label className="block text-sm">Fichier (PDF ou image)<input ref={fichier} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="mt-1 block w-full text-sm" required={item.titulaireType === "COOPERATIVE"} /></label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">N°<input className="input mt-1" value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value })} /></label>
          <label className="text-sm">Début<input type="date" className="input mt-1" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} /></label>
          <label className="text-sm">Fin de validité<input type="date" className="input mt-1" value={f.dateValidite} onChange={(e) => setF({ ...f, dateValidite: e.target.value })} required={!!t?.dureeValiditeMois || (item.titulaireType === "VEHICULE" && (t?.typeVehicule ?? "AUTRE") !== "AUTRE")} /></label>
        </div>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={m.isPending}><Upload className="h-4 w-4" /> Déposer</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Tableau de bord coopérative                                          */
/* ================================================================== */

function TableauCoop({ onAller }: { onAller: (onglet: string) => void }) {
  const q = useQuery({ queryKey: ["docv2", "conformite", "tableau"], queryFn: () => api<Conformite>("documents-v2/conformite?etat=ALERTES&taille=8") });
  const e = useQuery({ queryKey: ["docv2", "conformite", "echeances30"], queryFn: () => api<Conformite>("documents-v2/conformite?jours=30&taille=1") });
  const d = q.data;
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      {d && (
        <>
          <Tuiles k={d.kpi} />
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card p-5">
              <h2 className="mb-3 font-semibold">Conformité par titulaire</h2>
              <ul className="space-y-3">
                {Object.entries(d.parCible).map(([c, k]) => (
                  <li key={c}>
                    <div className="flex items-center justify-between text-sm"><span className="font-medium">{CIBLE_DOC[c as CibleDoc]}</span><span className="text-xs text-neutral-500">{k.ok}/{k.total} valides · {k.expire + k.manquant} à régulariser</span></div>
                    <div className="mt-1 flex h-2.5 overflow-hidden rounded bg-neutral-100" aria-label={`${k.taux} % conformes`}>
                      <div className="bg-green-600" style={{ width: `${(k.ok / Math.max(1, k.total)) * 100}%` }} />
                      <div className="bg-amber-500" style={{ width: `${(k.bientot / Math.max(1, k.total)) * 100}%` }} />
                      <div className="bg-red-600" style={{ width: `${(k.expire / Math.max(1, k.total)) * 100}%` }} />
                      <div className="bg-neutral-400" style={{ width: `${(k.manquant / Math.max(1, k.total)) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex flex-wrap gap-3 text-xs text-neutral-500"><span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-green-600" />valide</span><span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-amber-500" />expire bientôt</span><span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-red-600" />expiré</span><span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-neutral-400" />manquant</span></p>
            </section>
            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between gap-2"><h2 className="font-semibold">Priorités</h2><button className="text-sm font-semibold text-brand hover:underline" onClick={() => onAller("conformite")}>Tout voir ({d.total})</button></div>
              {d.items.length === 0 ? <p className="flex items-center gap-2 text-sm text-green-700"><CheckCircle2 className="h-4 w-4" /> Tous les documents sont à jour.</p> : (
                <ul className="divide-y divide-neutral-100 text-sm">
                  {d.items.map((i) => <li key={i.cle} className="flex items-center justify-between gap-2 py-2"><span className="min-w-0"><span className="font-medium">{i.type.libelle}</span><span className="block truncate text-xs text-neutral-500">{CIBLE_DOC[i.titulaireType]} · {i.titulaire}</span></span><EtatBadge etat={i.etat} jours={i.jours} date={i.dateValidite} /></li>)}
                </ul>
              )}
              {e.data && <button className="mt-3 flex items-center gap-1 text-sm font-semibold text-amber-700 hover:underline" onClick={() => onAller("echeancier")}><CalendarClock className="h-4 w-4" /> {e.data.total} document(s) expiré(s) ou à échéance dans 30 jours</button>}
            </section>
          </div>
        </>
      )}
    </QueryState>
  );
}

/* ================================================================== */
/* Documents propres (coopérative, partenaire, organisation)            */
/* ================================================================== */

function MesDocumentsView() {
  const q = useQuery({ queryKey: ["docv2", "mes"], queryFn: () => api<MesDocuments>("documents-v2/mes-documents") });
  const [depot, setDepot] = useState<{ type: TypeDoc | null } | null>(null);
  const [histo, setHisto] = useState<string | null>(null);
  const d = q.data;
  const fUrl = (x: DocEntite) => (x.fichier ? `/api/documents-v2/fichiers/${x.fichier}` : undefined);
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      {d && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{d.titulaire.nom}</h2>
              <p className="text-sm text-neutral-500">{d.titulaire.orgType ? `Documents exigés d'une organisation de type « ${ORG_TYPE[d.titulaire.orgType]} »` : d.titulaire.categorie ? `Documents exigés d'un partenaire « ${CATEGORIE[d.titulaire.categorie]} »` : "Documents de la coopérative"} — conformité <strong>{d.taux} %</strong></p>
            </div>
            <button className="btn-primary" onClick={() => setDepot({ type: null })}><Plus className="h-4 w-4" /> Autre document</button>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {d.attendus.map((a) => (
              <article key={a.type.id} className="card flex flex-col p-4">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{a.type.libelle}</h3>
                  <EtatBadge etat={a.etat} jours={a.jours} date={a.courant?.dateValidite} />
                </div>
                <p className="text-xs text-neutral-500">{a.type.obligatoire ? "Obligatoire" : "Facultatif"}{a.type.dureeValiditeMois ? ` · valable ${a.type.dureeValiditeMois} mois` : ""} · alerte {a.type.alerteJours} j avant</p>
                <TexteLong texte={a.type.description} />
                {a.courant && <p className="mt-2 text-sm">v{a.courant.version}{a.courant.numero ? ` · n° ${a.courant.numero}` : ""} · déposé le {fmtDate(a.courant.createdAt)}{a.courant.fichier && <> · <a href={fUrl(a.courant)} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">voir</a></>}</p>}
                <div className="mt-auto flex flex-wrap gap-2 pt-3">
                  <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setDepot({ type: a.type })}><Upload className="h-3.5 w-3.5" /> {a.courant ? "Nouvelle version" : "Déposer"}</button>
                  {a.versions.length > 1 && <button className="text-xs font-semibold text-neutral-600 hover:underline" onClick={() => setHisto(histo === a.type.id ? null : a.type.id)}>{histo === a.type.id ? "Masquer" : `Historique (${a.versions.length})`}</button>}
                </div>
                {histo === a.type.id && <ul className="mt-2 space-y-1 border-t border-neutral-100 pt-2 text-xs">{a.versions.map((v) => <li key={v.id}>v{v.version} · {fmtDate(v.createdAt)}{v.dateValidite ? ` · jusqu'au ${fmtDate(v.dateValidite)}` : ""}{v.fichier && <a href={fUrl(v)} target="_blank" rel="noreferrer" className="ml-1 text-brand hover:underline">voir</a>}</li>)}</ul>}
              </article>
            ))}
          </div>
          {d.attendus.length === 0 && <p className="card p-6 text-center text-sm text-neutral-500">Aucun document n'est exigé pour votre profil.</p>}
          {d.autres.length > 0 && (
            <section className="card mt-4">
              <h3 className="border-b border-neutral-100 px-5 py-3 font-semibold">Autres documents</h3>
              <ul className="divide-y divide-neutral-100 text-sm">{d.autres.map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2"><span><FileText className="mr-1 inline h-4 w-4 text-neutral-400" />{x.libelle} <span className="text-xs text-neutral-500">v{x.version}{x.dateValidite ? ` · jusqu'au ${fmtDate(x.dateValidite)}` : ""}</span></span>{x.fichier && <a href={fUrl(x)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand hover:underline">Voir</a>}</li>)}</ul>
            </section>
          )}
          {depot && <DepotEntite type={depot.type} onClose={() => setDepot(null)} />}
        </>
      )}
    </QueryState>
  );
}

function DepotEntite({ type, onClose }: { type: TypeDoc | null; onClose: () => void }) {
  const qc = useQueryClient();
  const fichier = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ libelle: "", numero: "", dateDebut: "", dateValidite: "", commentaire: "" });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => {
      const form = new FormData();
      const file = fichier.current?.files?.[0];
      if (file) form.append("fichier", file);
      if (type) form.append("typeDocumentId", type.id);
      for (const [k, v] of Object.entries(f)) if (v && (k !== "libelle" || !type)) form.append(k, v);
      return envoyer("POST", "documents-v2/mes-documents", form);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["docv2"] }); onClose(); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title={type ? type.libelle : "Autre document"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }}>
        {!type && <label className="block text-sm">Nom du document<input className="input mt-1" value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} required /></label>}
        <label className="block text-sm">Fichier (PDF ou image)<input ref={fichier} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="mt-1 block w-full text-sm" required /></label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">N°<input className="input mt-1" value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value })} /></label>
          <label className="text-sm">Début<input type="date" className="input mt-1" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} /></label>
          <label className="text-sm">Fin de validité<input type="date" className="input mt-1" value={f.dateValidite} onChange={(e) => setF({ ...f, dateValidite: e.target.value })} required={!!type?.dureeValiditeMois} /></label>
        </div>
        <label className="block text-sm">Commentaire<input className="input mt-1" value={f.commentaire} onChange={(e) => setF({ ...f, commentaire: e.target.value })} /></label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={m.isPending}><Upload className="h-4 w-4" /> Déposer</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Synthèse super admin                                                 */
/* ================================================================== */

function SyntheseAdmin({ onVoir }: { onVoir: (cooperativeId: string) => void }) {
  const q = useQuery({ queryKey: ["docv2", "synthese"], queryFn: () => api<{ global: Kpi; cooperatives: ({ cooperative: { id: string; name: string } } & Kpi)[]; entites: { type: "PARTENAIRE" | "ORGANISATION"; id: string; nom: string; attendus: number; ok: number; alertes: number; taux: number }[] }>("documents-v2/synthese") });
  const d = q.data;
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      {d && (
        <>
          <Tuiles k={d.global} />
          <div className="grid gap-4 2xl:grid-cols-2">
            <section className="card">
              <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Coopératives</h2>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Coopérative</th><th>Conformité</th><th className="text-right">Expirés</th><th className="text-right">Manquants</th><th /></tr></thead>
                  <tbody>{d.cooperatives.map((c) => <tr key={c.cooperative.id}><td className="font-semibold">{c.cooperative.name}</td><td><Jauge taux={c.taux} /></td><td className="text-right text-red-700">{c.expire}</td><td className="text-right">{c.manquant}</td><td><button className="text-sm font-semibold text-brand hover:underline" onClick={() => onVoir(c.cooperative.id)}>Voir</button></td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section className="card">
              <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Partenaires et organisations (documents propres obligatoires)</h2>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Entité</th><th>Type</th><th>Conformité</th><th className="text-right">À régulariser</th></tr></thead>
                  <tbody>{d.entites.map((e) => <tr key={e.id}><td className="font-semibold">{e.nom}</td><td>{CIBLE_DOC[e.type]}</td><td>{e.attendus ? <Jauge taux={e.taux} /> : <span className="text-xs text-neutral-400">aucun exigé</span>}</td><td className="text-right">{e.alertes}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </QueryState>
  );
}

/* ================================================================== */
/* Référentiel                                                          */
/* ================================================================== */

const ORDRE_CIBLES: CibleDoc[] = ["VEHICULE", "CHAUFFEUR", "PROPRIETAIRE", "MEMBRE", "COOPERATIVE", "PARTENAIRE", "ORGANISATION", "PERSONNEL"];

function Referentiel({ admin }: { admin: boolean }) {
  const q = useQuery({ queryKey: ["services", "types-documents"], queryFn: () => api<TypeDoc[]>("services/types-documents") });
  const [edit, setEdit] = useState<TypeDoc | "new" | null>(null);
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun type de document.">
      {admin && <div className="mb-3 flex justify-end"><button className="btn-primary" onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Nouveau type</button></div>}
      <div className="space-y-4">
        {ORDRE_CIBLES.map((c) => {
          const ts = q.data?.filter((t) => t.cible === c) ?? [];
          if (!ts.length) return null;
          return (
            <section key={c} className="card">
              <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">{CIBLE_DOC[c]} <span className="text-sm font-normal text-neutral-400">({ts.length})</span></h2>
              <ul className="divide-y divide-neutral-100">
                {ts.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{t.libelle} <span className="font-mono text-xs text-neutral-400">{t.code}</span></p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Badge className={t.obligatoire ? "bg-red-50 text-red-700 ring-red-600/20" : "bg-neutral-100 text-neutral-600 ring-neutral-300"}>{t.obligatoire ? "Obligatoire" : "Facultatif"}</Badge>
                        {t.dureeValiditeMois && <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">{t.dureeValiditeMois} mois</Badge>}
                        <Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">alerte {t.alerteJours} j</Badge>
                        {t.exigeAuDepart && <Badge className="bg-blue-50 text-blue-700 ring-blue-600/20">Exigé au départ (gare)</Badge>}
                        {t.typesOrganisation.map((o) => <Badge key={o} className="bg-purple-50 text-purple-700 ring-purple-600/20">{ORG_TYPE[o]}</Badge>)}
                        {t.categoriesPartenaire.map((k) => <Badge key={k} className="bg-teal-50 text-teal-700 ring-teal-600/20">{CATEGORIE[k]}</Badge>)}
                      </div>
                      <TexteLong texte={t.description} />
                      {t.operations.length > 0 && <p className="mt-1 text-xs text-neutral-500">Délivré par : {[...new Set(t.operations.map((o) => o.partenaire.nom))].join(", ")}</p>}
                    </div>
                    {admin && <button className="text-sm font-semibold text-brand hover:underline" onClick={() => setEdit(t)}>Règles</button>}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {edit && <TypeForm t={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </QueryState>
  );
}

function TypeForm({ t, onClose }: { t: TypeDoc | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    code: t?.code ?? "", libelle: t?.libelle ?? "", cible: t?.cible ?? ("VEHICULE" as CibleDoc), typeVehicule: t?.typeVehicule ?? "AUTRE", dureeValiditeMois: String(t?.dureeValiditeMois ?? ""), obligatoire: t?.obligatoire ?? false,
    description: t?.description ?? "", alerteJours: String(t?.alerteJours ?? 30), exigeAuDepart: t?.exigeAuDepart ?? false, typesOrganisation: t?.typesOrganisation ?? ([] as OrgType[]), categoriesPartenaire: t?.categoriesPartenaire ?? ([] as Categorie[]),
  });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => {
      const b = { ...f, typeVehicule: f.cible === "VEHICULE" ? f.typeVehicule : null, dureeValiditeMois: f.dureeValiditeMois ? Number(f.dureeValiditeMois) : null, alerteJours: Number(f.alerteJours || 30), description: f.description || null, exigeAuDepart: f.cible === "VEHICULE" && f.exigeAuDepart, typesOrganisation: f.cible === "ORGANISATION" ? f.typesOrganisation : [], categoriesPartenaire: f.cible === "PARTENAIRE" ? f.categoriesPartenaire : [] };
      return t ? put(`services/types-documents/${t.id}`, b) : post("services/types-documents", b);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services", "types-documents"] }); qc.invalidateQueries({ queryKey: ["docv2"] }); onClose(); },
    onError: (e: Error) => setErr(e.message),
  });
  const bascule = <T extends string>(liste: T[], v: T) => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);
  return (
    <Modal title={t ? `Règles — ${t.libelle}` : "Nouveau type de document"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
          <label className="text-sm">Code<input className="input mt-1 font-mono uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} required disabled={!!t} /></label>
          <label className="text-sm">Libellé<input className="input mt-1" value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} required /></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Détenu par<select className="input mt-1" value={f.cible} onChange={(e) => setF({ ...f, cible: e.target.value as CibleDoc })} disabled={!!t}>{ORDRE_CIBLES.map((c) => <option key={c} value={c}>{CIBLE_DOC[c]}</option>)}</select></label>
          {f.cible === "VEHICULE" && <label className="text-sm">Papier suivi<select className="input mt-1" value={f.typeVehicule} onChange={(e) => setF({ ...f, typeVehicule: e.target.value })} disabled={!!t}>{["ASSURANCE", "LICENCE", "CARTE_GRISE", "VISITE_TECHNIQUE", "AUTRE"].map((x) => <option key={x} value={x}>{x.replace("_", " ").toLowerCase()}</option>)}</select></label>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Validité (mois)<input type="number" min={1} className="input mt-1" placeholder="sans limite" value={f.dureeValiditeMois} onChange={(e) => setF({ ...f, dureeValiditeMois: e.target.value })} /></label>
          <label className="text-sm">Alerte avant échéance (jours)<input type="number" min={1} max={365} className="input mt-1" value={f.alerteJours} onChange={(e) => setF({ ...f, alerteJours: e.target.value })} /></label>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.obligatoire} onChange={(e) => setF({ ...f, obligatoire: e.target.checked })} /> Obligatoire</label>
          {f.cible === "VEHICULE" && <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.exigeAuDepart} onChange={(e) => setF({ ...f, exigeAuDepart: e.target.checked })} /> Contrôlé par la gare au départ</label>}
        </div>
        {f.cible === "ORGANISATION" && (
          <fieldset className="rounded-xl bg-neutral-50 p-3 text-sm"><legend className="px-1 font-semibold">Exigé des organisations de type (aucun = toutes)</legend>
            <div className="flex flex-wrap gap-3">{(Object.keys(ORG_TYPE) as OrgType[]).map((o) => <label key={o} className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.typesOrganisation.includes(o)} onChange={() => setF({ ...f, typesOrganisation: bascule(f.typesOrganisation, o) })} />{ORG_TYPE[o]}</label>)}</div>
          </fieldset>
        )}
        {f.cible === "PARTENAIRE" && (
          <fieldset className="rounded-xl bg-neutral-50 p-3 text-sm"><legend className="px-1 font-semibold">Exigé des partenaires de catégorie (aucune = toutes)</legend>
            <div className="flex flex-wrap gap-3">{(Object.keys(CATEGORIE) as Categorie[]).map((k) => <label key={k} className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.categoriesPartenaire.includes(k)} onChange={() => setF({ ...f, categoriesPartenaire: bascule(f.categoriesPartenaire, k) })} />{CATEGORIE[k]}</label>)}</div>
          </fieldset>
        )}
        <label className="block text-sm">Description<textarea className="input mt-1" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}
