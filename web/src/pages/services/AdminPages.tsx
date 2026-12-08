import { useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Camera, Copy, KeyRound, Plus, UserPlus, X } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, QueryState, TexteLong } from "../../components/ui";
import { AdhesionsView, DeclarationsView, DemandesTable, envoyer, OffresView, RapportView, Visuel } from "./shared";
import { PointsVenteView } from "./PointsVente";
import { CagnotteView, FormulairesRecus, PiecesParametrage } from "./Pieces";
import { PlanningPrestation } from "./Prestation";
import { AccordsView, BordereauView, RelevesView } from "./Distribution";
import { MODE_PAIEMENT_OP, type ModePaiementOp, type OptionVoyageConfig } from "./types";
import { DUREE_UNITE, fmtDuree, type DureeUnite } from "./types";
import { CATEGORIE, CIBLE, fmtCom, fmtDate, OP_COLOR, OP_TYPE, PERIODICITE, prixOp, tarifUsage, type Categorie, type Cible, type Mode, type Operation, type OpType, type Partenaire, type PieceAdhesion } from "./types";
import { ACTIVITES, TYPE_LIGNE, type LigneType } from "../reseau/types";
import { ChoixPointsVente } from "./ChoixPointsVente";

interface TypeDoc {
  id: string;
  code: string;
  libelle: string;
  cible: Cible;
}

/* ================================================================== */
/* Liste des partenaires (super admin)                                  */
/* ================================================================== */

export function PartenairesAdminPage() {
  const q = useQuery({ queryKey: ["services", "partenaires"], queryFn: () => api<Partenaire[]>("services/partenaires") });
  const [form, setForm] = useState(false);
  return (
    <>
      <PageHeader title="Services partenaires" subtitle="Carburant, assurance, banque, santé, administratif, loisirs : offres, opérations, pièces et commissions" actions={<button className="btn-primary" onClick={() => setForm(true)}><Plus className="h-4 w-4" /> Nouveau partenaire</button>} />
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun partenaire.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {q.data?.map((p) => (
            <Link key={p.id} to={`/admin/services/partenaires/${p.id}`} className={`card block overflow-hidden transition hover:shadow-md ${p.actif ? "" : "opacity-60"}`}>
              <Visuel p={p} className="h-28" />
              <div className="p-4">
                <div className="mb-1 flex items-center gap-2"><span className="font-mono text-xs font-bold text-neutral-500">{p.code}</span><Badge className="bg-neutral-100 text-neutral-600 ring-neutral-300">{CATEGORIE[p.categorie]}</Badge>{!p.actif && <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Inactif</Badge>}</div>
                <h2 className="font-semibold">{p.nom}</h2>
                <div className="mt-2 flex flex-wrap gap-1">{(["SOUSCRIPTION", "RESILIATION", "DEMANDE", "DECLARATION"] as OpType[]).map((t) => { const n = p.operations.filter((o) => o.type === t).length; return n ? <Badge key={t} className={OP_COLOR[t]}>{n} {OP_TYPE[t].toLowerCase()}{n > 1 ? "s" : ""}</Badge> : null; })}</div>
                <p className="mt-2 text-xs text-neutral-500">{p._count.adhesions} adhérent(s) · {p._count.demandes} demande(s) · {p.piecesAdhesion.length} pièce(s) d'adhésion · v{p.conditionsVersion}</p>
              </div>
            </Link>
          ))}
        </div>
      </QueryState>
      {form && <PartenaireForm p={null} onClose={() => setForm(false)} />}
    </>
  );
}

function PartenaireForm({ p, onClose }: { p: Partenaire | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    code: p?.code ?? "", nom: p?.nom ?? "", categorie: p?.categorie ?? ("AUTRE" as Categorie), description: p?.description ?? "", contact: p?.contact ?? "", couleur: p?.couleur ?? "#d61f26",
    conditionsGenerales: p?.conditionsGenerales ?? "", reglement: p?.reglement ?? "", piecesAdhesion: p?.piecesAdhesion ?? ([] as PieceAdhesion[]), validationAdhesion: p?.validationAdhesion ?? true, actif: p?.actif ?? true, siteExterne: p?.siteExterne ?? "", typesActivite: p?.typesActivite ?? ([] as LigneType[]),
  });
  const [piece, setPiece] = useState({ nom: "", description: "", obligatoire: true });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => { const b = { ...f, reglement: f.reglement || null, siteExterne: f.siteExterne.trim() || null }; return p ? put(`services/partenaires/${p.id}`, b) : post("services/partenaires", b); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); },
    onError: (e) => setErr((e as Error).message),
  });
  return (
    <Modal title={p ? `Modifier ${p.nom}` : "Nouveau partenaire"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div className="grid grid-cols-[130px_1fr_64px] gap-3">
          <div><label className="label" htmlFor="pa-c">Code</label><input id="pa-c" className="input font-mono uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} required /></div>
          <div><label className="label" htmlFor="pa-n">Nom</label><input id="pa-n" className="input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} required /></div>
          <div><label className="label" htmlFor="pa-col">Couleur</label><input id="pa-col" type="color" className="h-10 w-full rounded-lg border border-neutral-300" value={f.couleur} onChange={(e) => setF({ ...f, couleur: e.target.value })} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="pa-cat">Catégorie de service</label><select id="pa-cat" className="input" value={f.categorie} onChange={(e) => setF({ ...f, categorie: e.target.value as Categorie })}>{Object.entries(CATEGORIE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label className="label" htmlFor="pa-ct">Contact</label><input id="pa-ct" className="input" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></div>
        </div>
        <fieldset>
          <legend className="label">Activités concernées (aucune cochée = toutes)</legend>
          <div className="flex flex-wrap gap-3 text-sm">
            {ACTIVITES.map((t) => <label key={t} className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.typesActivite.includes(t)} onChange={(e) => setF({ ...f, typesActivite: e.target.checked ? [...f.typesActivite, t] : f.typesActivite.filter((x) => x !== t) })} /> {TYPE_LIGNE[t]}</label>)}
          </div>
          <p className="mt-1 text-xs text-neutral-500">Le service n'est proposé qu'aux coopératives exerçant une de ces activités.</p>
        </fieldset>
        <div><label className="label" htmlFor="pa-site">Site du partenaire (où l'adhérent définit ses prestations)</label><input id="pa-site" type="url" className="input" placeholder="https://relais.cpp-system.com" value={f.siteExterne} onChange={(e) => setF({ ...f, siteExterne: e.target.value })} /></div>
        <textarea className="input" rows={2} placeholder="Description du service (affichée sur la carte)" aria-label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div><label className="label" htmlFor="pa-rg">Règlement du service</label><textarea id="pa-rg" rows={4} className="input" value={f.reglement} onChange={(e) => setF({ ...f, reglement: e.target.value })} /></div>
        <div>
          <label className="label" htmlFor="pa-cg">Conditions générales{p ? ` (version ${p.conditionsVersion})` : ""}</label>
          <textarea id="pa-cg" rows={4} className="input" value={f.conditionsGenerales} onChange={(e) => setF({ ...f, conditionsGenerales: e.target.value })} required />
          {p && <p className="mt-1 text-xs text-amber-700">Modifier le règlement ou les conditions crée une nouvelle version : les adhérents devront re-signer avant toute nouvelle demande.</p>}
        </div>
        <fieldset className="rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Pièces demandées pour l'adhésion</legend>
          <ul className="mb-2 space-y-1">
            {f.piecesAdhesion.map((x) => (
              <li key={x.nom} className="flex items-center gap-2 text-sm">
                <span className="flex-1">{x.nom}{x.description ? <span className="text-xs text-neutral-500"> — {x.description}</span> : null}</span>
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" className="h-3.5 w-3.5 accent-brand" checked={x.obligatoire} onChange={(e) => setF({ ...f, piecesAdhesion: f.piecesAdhesion.map((y) => (y.nom === x.nom ? { ...y, obligatoire: e.target.checked } : y)) })} /> obligatoire</label>
                <button type="button" aria-label={`Retirer ${x.nom}`} onClick={() => setF({ ...f, piecesAdhesion: f.piecesAdhesion.filter((y) => y.nom !== x.nom) })}><X className="h-4 w-4 text-neutral-400" /></button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <input className="input min-w-[140px] flex-1 py-1" placeholder="Nom de la pièce" aria-label="Nom de la pièce" value={piece.nom} onChange={(e) => setPiece({ ...piece, nom: e.target.value })} />
            <input className="input min-w-[140px] flex-1 py-1" placeholder="Précision (facultatif)" aria-label="Précision" value={piece.description} onChange={(e) => setPiece({ ...piece, description: e.target.value })} />
            <button type="button" className="btn-ghost py-1" onClick={() => { if (piece.nom.trim() && !f.piecesAdhesion.some((x) => x.nom === piece.nom.trim())) { setF({ ...f, piecesAdhesion: [...f.piecesAdhesion, { nom: piece.nom.trim(), description: piece.description || null, obligatoire: piece.obligatoire }] }); setPiece({ nom: "", description: "", obligatoire: true }); } }}>Ajouter</button>
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.validationAdhesion} onChange={(e) => setF({ ...f, validationAdhesion: e.target.checked })} /> Les adhésions signées sont validées par le partenaire</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Service actif</label>
        </div>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Fiche d'un partenaire (super admin) / Espace partenaire              */
/* ================================================================== */

const ONGLETS = [
  ["parametrage", "Paramétrage"],
  ["adhesions", "Adhésions et membres"],
  ["demandes", "Demandes"],
  ["declarations", "Déclarations"],
  ["offres", "Offres"],
  ["prestation", "Planning de prestation"],
  ["pieces", "Pièces et formulaires"],
  ["cagnotte", "Cagnotte"],
  ["points", "Points de vente"],
  ["distribution", "Distribution"],
  ["assures", "Voyageurs assurés"],
  ["comptes", "Comptes"],
  ["rapport", "Rapport et relevés"],
] as const;

export function PartenaireAdminPage() {
  const params = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const id = params.id ?? user?.partenaireId ?? "";
  const [sp, setSp] = useSearchParams();
  const q0 = useQuery({ queryKey: ["services", "partenaires"], queryFn: () => api<Partenaire[]>("services/partenaires") });
  const p0 = q0.data?.find((x) => x.id === id);
  // Onglets utiles pour ce partenaire (pas d'onglet vide)
  const utile: Partial<Record<(typeof ONGLETS)[number][0], boolean>> = {
    comptes: isAdmin,
    assures: !!p0?.operations.some((o) => o.optionVoyage),
    prestation: !!p0?.operations.some((o) => o.type === "RENDEZ_VOUS"),
    declarations: !!p0?.operations.some((o) => o.type === "DECLARATION"),
    cagnotte: !!p0?.offres.some((o) => (o.cashbackPourcent ?? 0) > 0),
    distribution: isAdmin || !!p0?.operations.some((o) => o.accord),
    // espace partenaire : points de vente et planning de prestation sont dans les menus Mes services et Planning
    ...(isAdmin ? {} : { points: false, prestation: false, comptes: false }),
  };
  const onglets = ONGLETS.filter(([k]) => utile[k] ?? true);
  const demande = sp.get("onglet") === "recus" ? "pieces" : sp.get("onglet") === "releves" ? "rapport" : sp.get("onglet");
  const onglet = onglets.find(([k]) => k === demande)?.[0] ?? (isAdmin ? "parametrage" : "demandes");
  const q = useQuery({ queryKey: ["services", "partenaires"], queryFn: () => api<Partenaire[]>("services/partenaires") });
  const p = q.data?.find((x) => x.id === id || (x as Partenaire & { objectId?: string }).objectId === id);
  const [edit, setEdit] = useState(false);
  const [op, setOp] = useState<Operation | "new" | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const photo = useMutation({
    mutationFn: (file: File) => { const form = new FormData(); form.append("fichier", file); return envoyer("POST", `services/partenaires/${id}/photo`, form); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["services"] }),
  });
  const logoRef = useRef<HTMLInputElement>(null);
  const logo = useMutation({
    mutationFn: (file: File) => { const form = new FormData(); form.append("fichier", file); return envoyer("POST", `services/partenaires/${id}/logo`, form); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["services"] }),
  });

  return (
    <>
      {isAdmin && <Link to="/admin/services/partenaires" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-neutral-500 hover:text-brand"><ArrowLeft className="h-4 w-4" /> Tous les partenaires</Link>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={!!q.data && !p} emptyText="Partenaire introuvable.">
        {p && (
          <>
            <header className="card mb-4 flex flex-wrap items-center gap-4 overflow-hidden p-0">
              <div className="relative w-full shrink-0 sm:w-48">
                <Visuel p={p} className="h-28" />
                {isAdmin && (
                  <>
                    <input ref={photoRef} type="file" className="hidden" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) photo.mutate(f); e.target.value = ""; }} />
                    <button className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-xs font-semibold" onClick={() => photoRef.current?.click()}><Camera className="h-3.5 w-3.5" /> {p.photo ? "Changer la photo" : "Ajouter une photo"}</button>
                  </>
                )}
              </div>
              <div className="min-w-0 flex-1 px-5 py-3 sm:px-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand">{isAdmin ? `${p.code} · ` : "Mes services · "}{CATEGORIE[p.categorie]}</p>
                <h1 className="text-2xl font-bold">{p.nom}</h1>
                <TexteLong texte={p.description} className="text-sm text-neutral-500" />
              </div>
              <div className="flex flex-wrap gap-2 px-5 pb-3 sm:pb-0">
                <input ref={logoRef} type="file" className="hidden" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) logo.mutate(f); e.target.value = ""; }} />
                <button className="btn-ghost" onClick={() => logoRef.current?.click()}><Camera className="h-4 w-4" /> {p.logo ? "Changer le logo" : "Ajouter le logo"}</button>
                {isAdmin && <button className="btn-ghost" onClick={() => setEdit(true)}>Modifier le partenaire</button>}
              </div>
            </header>
            <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
              <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
                {onglets.map(([k, l]) => <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setSp({ onglet: k }, { replace: true })} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>)}
              </div>
            </nav>
            {onglet === "parametrage" && (
              <div className="space-y-4">
                <section className="card">
                  <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3"><h2 className="font-semibold">Opérations proposées</h2>{isAdmin && <button className="btn-primary" onClick={() => setOp("new")}><Plus className="h-4 w-4" /> Nouvelle opération</button>}</div>
                  <div className="overflow-x-auto">
                    <table className="table-base">
                      <thead><tr><th>Opération</th><th>Pour</th><th>Prix</th><th>À l'usage</th><th>Com. CPP</th><th>Com. coop.</th><th>Com. interm.</th><th>Document délivré</th><th>Pièces</th>{isAdmin && <th />}</tr></thead>
                      <tbody>
                        {p.operations.map((o) => (
                          <tr key={o.id} className={o.actif ? "" : "text-neutral-400"}>
                            <td className="whitespace-normal"><Badge className={OP_COLOR[o.type]}>{OP_TYPE[o.type]}</Badge> <span className="font-semibold">{o.libelle}</span>{o.obligatoire && <Badge className="ml-1 bg-red-50 text-red-700 ring-red-600/20">Obligatoire</Badge>}{isAdmin && o.noteInterne && <p className="mt-0.5 text-xs italic text-purple-700">Note interne : {o.noteInterne}</p>}<p className="text-xs text-neutral-500">{PERIODICITE[o.periodicite]}{o.delaiJours ? ` · ${o.delaiJours} j` : ""}{fmtDuree(o) ? ` · durée ${fmtDuree(o)}` : ""}{o.dateDebut || o.dateFin ? ` · ${fmtDate(o.dateDebut)} → ${fmtDate(o.dateFin)}` : ""}</p></td>
                            <td>{CIBLE[o.cible]}</td>
                            <td className="font-semibold">{prixOp(o)}</td>
                            <td className={`text-xs ${o.sensUsage === "REVENU" ? "text-green-700" : ""}`}>{tarifUsage(o) ?? "—"}</td>
                            <td>{fmtCom(o.comCppMode, o.comCpp)}</td>
                            <td>{fmtCom(o.comCoopMode, o.comCoop)}</td>
                            <td>{fmtCom(o.comIntermediaireMode, o.comIntermediaire)}</td>
                            <td>{o.typeDocument?.libelle ?? "—"}</td>
                            <td className="whitespace-normal text-xs">{o.piecesRequises.join(", ") || "—"}</td>
                            {isAdmin && <td><button className="text-sm font-semibold text-brand hover:underline" onClick={() => setOp(o)}>Modifier</button></td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                <section className="card p-5">
                  <h2 className="mb-2 font-semibold">Adhésion</h2>
                  <p className="text-sm">Pièces demandées : {p.piecesAdhesion.map((x) => `${x.nom}${x.obligatoire ? "" : " (facultatif)"}`).join(", ") || "aucune"}.</p>
                  <p className="text-sm">Validation des adhésions par le partenaire : <strong>{p.validationAdhesion ? "oui" : "non (activation à la signature)"}</strong>. Conditions : version {p.conditionsVersion}.</p>
                </section>
              </div>
            )}
            {onglet === "adhesions" && <AdhesionsView partenaireId={p.id} />}
            {onglet === "demandes" && <DemandesTable partenaireId={p.id} typesExclus={["DECLARATION"]} />}
            {onglet === "declarations" && <div className="space-y-4"><DeclarationsView partenaireId={p.id} /><DemandesTable partenaireId={p.id} typeFixe="DECLARATION" /></div>}
            {onglet === "offres" && <OffresView partenaireId={p.id} offres={p.offres} canEdit partenaire={p} />}
            {onglet === "points" && <PointsVenteView p={p} canEdit />}
            {onglet === "prestation" && <PlanningPrestation p={p} />}
            {onglet === "pieces" && <div className="space-y-4"><PiecesParametrage p={p} /><FormulairesRecus p={p} /></div>}
            {onglet === "cagnotte" && <CagnotteView p={p} />}
            {onglet === "comptes" && isAdmin && <Comptes partenaireId={p.id} />}
            {onglet === "rapport" && <div className="space-y-4"><RapportView partenaireId={p.id} /><RelevesView partenaireId={p.id} /></div>}
            {onglet === "distribution" && <AccordsView partenaireId={p.id} />}
            {onglet === "assures" && <BordereauView partenaireId={isAdmin ? p.id : undefined} />}
            {edit && <PartenaireForm p={p} onClose={() => setEdit(false)} />}
            {op && <OperationForm partenaireId={p.id} o={op === "new" ? null : op} onClose={() => setOp(null)} />}
          </>
        )}
      </QueryState>
    </>
  );
}

function Comptes({ partenaireId }: { partenaireId: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["services", "comptes", partenaireId], queryFn: () => api<{ id: string; username: string; mustChangePassword: boolean; createdAt: string }[]>(`services/partenaires/${partenaireId}/utilisateurs`) });
  const [username, setUsername] = useState("");
  const [secret, setSecret] = useState<{ username: string; motDePasseTemporaire: string } | null>(null);
  const [err, setErr] = useState("");
  const [copie, setCopie] = useState(false);
  const creer = useMutation({ mutationFn: () => post<{ username: string; motDePasseTemporaire: string }>(`services/partenaires/${partenaireId}/utilisateurs`, { username }), onSuccess: (r) => { setSecret(r); setUsername(""); setErr(""); qc.invalidateQueries({ queryKey: ["services", "comptes"] }); }, onError: (e) => setErr((e as Error).message) });
  return (
    <section className="card p-5">
      <h2 className="mb-1 font-semibold">Comptes du partenaire</h2>
      <p className="mb-3 text-sm text-neutral-500">Ces comptes accèdent à l'espace partenaire : validation des adhésions, traitement des demandes, échanges, offres et rapport.</p>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun compte.">
        <ul className="mb-3 text-sm">{q.data?.map((u) => <li key={u.id} className="border-b border-neutral-100 py-1"><span className="font-mono">{u.username}</span>{u.mustChangePassword && <span className="ml-2 text-xs text-amber-700">mot de passe temporaire</span>}</li>)}</ul>
      </QueryState>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); creer.mutate(); }}>
        <input className="input font-mono" placeholder="identifiant" aria-label="Identifiant" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} required />
        <button className="btn-primary" disabled={creer.isPending}><UserPlus className="h-4 w-4" /> Créer le compte</button>
      </form>
      {err && <p role="alert" className="mt-2 text-sm text-brand-dark">{err}</p>}
      {secret && (
        <Modal title="Compte créé" onClose={() => setSecret(null)}>
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800"><KeyRound className="h-4 w-4" /> Notez ce mot de passe : il ne sera plus affiché et devra être changé à la première connexion.</p>
          <p className="font-mono">{secret.username} / <strong className="text-lg tracking-wider">{secret.motDePasseTemporaire}</strong></p>
          <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(`${secret.username} / ${secret.motDePasseTemporaire}`).then(() => setCopie(true), () => setCopie(false))}><Copy className="h-4 w-4" /> {copie ? "Copié" : "Copier"}</button><button className="btn-primary" onClick={() => setSecret(null)}>J'ai noté</button></div>
        </Modal>
      )}
    </section>
  );
}

function OperationForm({ partenaireId, o, onClose }: { partenaireId: string; o: Operation | null; onClose: () => void }) {
  const qc = useQueryClient();
  const types = useQuery({ queryKey: ["services", "types-documents"], queryFn: () => api<TypeDoc[]>("services/types-documents") });
  const [f, setF] = useState({
    code: o?.code ?? "", libelle: o?.libelle ?? "", type: o?.type ?? ("SOUSCRIPTION" as OpType), typeDemande: o?.typeDemande ?? "", cible: o?.cible ?? ("VEHICULE" as Cible),
    periodicite: o?.periodicite ?? "UNIQUE", obligatoire: o?.obligatoire ?? false, gratuit: o?.gratuit ?? false, prixVariable: o?.prixVariable ?? false, prix: String(o?.prix ?? ""),
    comCppMode: o?.comCppMode ?? ("POURCENTAGE" as Mode), comCpp: String(o?.comCpp ?? 0), comCoopMode: o?.comCoopMode ?? ("POURCENTAGE" as Mode), comCoop: String(o?.comCoop ?? 0),
    comIntermediaireMode: o?.comIntermediaireMode ?? ("POURCENTAGE" as Mode), comIntermediaire: String(o?.comIntermediaire ?? 0), typeDocumentId: o?.typeDocumentId ?? "",
    dureeValeur: String(o?.dureeValeur ?? ""), dureeUnite: o?.dureeUnite ?? ("MOIS" as DureeUnite),
    dateDebut: o?.dateDebut?.slice(0, 10) ?? "", dateFin: o?.dateFin?.slice(0, 10) ?? "", conditionsCommerciales: o?.conditionsCommerciales ?? "", pieces: o?.piecesRequises ?? ([] as string[]), piece: "", delaiJours: String(o?.delaiJours ?? 0), actif: o?.actif ?? true,
    quantiteVariable: o?.quantiteVariable ?? false, unite: o?.unite ?? "", usage: o?.tarifUsage != null, tarifUsage: String(o?.tarifUsage ?? ""), tarifUsageMode: o?.tarifUsageMode ?? ("MONTANT_FIXE" as Mode),
    uniteUsage: o?.uniteUsage ?? "", sensUsage: o?.sensUsage ?? ("COUT" as "COUT" | "REVENU"), lienExterne: o?.lienExterne ?? "",
    prerequisId: o?.prerequisId ?? "", noteInterne: o?.noteInterne ?? "", activiteActivee: o?.activiteActivee ?? "", articleMaterielId: o?.articleMaterielId ?? "",
    tousPointsVente: o?.tousPointsVente ?? true, pointVenteIds: o?.pointVenteIds ?? ([] as string[]),
    modeCalcul: o?.modeCalcul ?? ("DEDUITES" as "DEDUITES" | "AJOUTEES"), prixReference: String(o?.prixReference ?? ""), accordId: o?.accordId ?? "", beneficiaireOrganisationId: o?.beneficiaireOrganisationId ?? "",
    modesPaiement: (o?.modesPaiement ?? ["EN_LIGNE", "CAISSE_GARE", "POINT_VENTE"]) as ModePaiementOp[], livraison: o?.livraison ?? false,
    assurance: !!o?.optionVoyage, ov: (o?.optionVoyage ?? { code: "", libelle: "", garanties: "", prixPartenaire: 0, partCooperative: 0, partGare: 0, partCpp: 0 }) as OptionVoyageConfig,
  });
  const partenaireCourant = useQuery({ queryKey: ["services", "partenaires"], queryFn: () => api<Partenaire[]>("services/partenaires") }).data?.find((x) => x.id === partenaireId);
  const partenaireOps = (partenaireCourant?.operations ?? []) as Operation[];
  const pointsVentePartenaire = partenaireCourant?.pointsVente ?? [];
  const accords = useQuery({ queryKey: ["services", "accords"], queryFn: () => api<{ id: string; libelle: string; partenaire: { id: string }; organisation: { nom: string } }[]>("services/accords") });
  const orgs = useQuery({ queryKey: ["organisations"], queryFn: () => api<{ id: string; nom: string; sigle: string | null }[]>("organisations") });
  const articlesMateriel = useQuery({ queryKey: ["materiel", "articles"], queryFn: () => api<{ id: string; reference: string; libelle: string }[]>("materiel/articles") });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => {
      const body = {
        code: f.code, libelle: f.libelle, type: f.type, typeDemande: f.typeDemande || null, cible: f.cible, periodicite: f.periodicite, obligatoire: f.obligatoire, gratuit: f.gratuit, prixVariable: f.prixVariable, prix: Number(f.prix || 0),
        comCppMode: f.comCppMode, comCpp: Number(f.comCpp || 0), comCoopMode: f.comCoopMode, comCoop: Number(f.comCoop || 0), comIntermediaireMode: f.comIntermediaireMode, comIntermediaire: Number(f.comIntermediaire || 0),
        typeDocumentId: f.typeDocumentId || null, dateDebut: f.dateDebut || null, dateFin: f.dateFin || null, conditionsCommerciales: f.conditionsCommerciales || null, piecesRequises: f.pieces, delaiJours: Number(f.delaiJours || 0), actif: f.actif,
        dureeValeur: f.dureeValeur ? Number(f.dureeValeur) : null, dureeUnite: f.dureeValeur ? f.dureeUnite : null,
        quantiteVariable: f.quantiteVariable, unite: f.quantiteVariable ? f.unite || null : null,
        tarifUsage: f.usage ? Number(f.tarifUsage || 0) : null, tarifUsageMode: f.usage ? f.tarifUsageMode : null, uniteUsage: f.usage ? f.uniteUsage || null : null, sensUsage: f.usage ? f.sensUsage : null,
        lienExterne: f.lienExterne.trim() || null,
        modeCalcul: f.modeCalcul, prixReference: f.prixReference ? Number(f.prixReference) : null, accordId: f.accordId || null, beneficiaireOrganisationId: f.beneficiaireOrganisationId || null,
        modesPaiement: f.modesPaiement, livraison: f.livraison, prerequisId: f.prerequisId || null, noteInterne: f.noteInterne.trim() || null,
        activiteActivee: f.type === "SOUSCRIPTION" && f.cible === "COOPERATIVE" ? f.activiteActivee || null : null, epassAction: o?.epassAction ?? null, tousPointsVente: f.tousPointsVente, pointVenteIds: f.tousPointsVente ? undefined : f.pointVenteIds, articleMaterielId: ["DEMANDE", "SOUSCRIPTION"].includes(f.type) ? f.articleMaterielId || null : null,
        optionVoyage: f.assurance ? { ...f.ov, garanties: f.ov.garanties || null } : null,
      };
      return o ? put(`services/operations/${o.id}`, body) : post(`services/partenaires/${partenaireId}/operations`, body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); onClose(); },
    onError: (e) => setErr((e as Error).message),
  });
  const comField = (k: "comCpp" | "comCoop" | "comIntermediaire", label: string) => {
    const mk = `${k}Mode` as "comCppMode" | "comCoopMode" | "comIntermediaireMode";
    return (
      <div><label className="label text-xs" htmlFor={`op-${k}`}>{label}</label>
        <div className="flex gap-1"><input id={`op-${k}`} type="number" min={0} step="0.1" className="input py-1" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /><select className="input w-20 py-1" aria-label={`Mode ${label}`} value={f[mk]} onChange={(e) => setF({ ...f, [mk]: e.target.value as Mode })}><option value="POURCENTAGE">%</option><option value="MONTANT_FIXE">Ar</option></select></div>
      </div>
    );
  };
  return (
    <Modal title={o ? `Modifier « ${o.libelle} »` : "Nouvelle opération"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div className="grid grid-cols-[130px_1fr] gap-3">
          <div><label className="label" htmlFor="op-c">Code</label><input id="op-c" className="input font-mono uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} required /></div>
          <div><label className="label" htmlFor="op-l">Libellé</label><input id="op-l" className="input" value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} required /></div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div><label className="label" htmlFor="op-t">Type</label><select id="op-t" className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as OpType })}>{Object.entries(OP_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label className="label" htmlFor="op-ci">Pour</label><select id="op-ci" className="input" value={f.cible} onChange={(e) => setF({ ...f, cible: e.target.value as Cible, typeDocumentId: "" })}>{Object.entries(CIBLE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label className="label" htmlFor="op-p">Périodicité</label><select id="op-p" className="input" value={f.periodicite} onChange={(e) => setF({ ...f, periodicite: e.target.value as Operation["periodicite"] })}>{Object.entries(PERIODICITE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        {f.type === "DEMANDE" && <input className="input" placeholder="Type de demande (ex. Renouvellement, Licence, Autorisation de sortie…)" aria-label="Type de demande" value={f.typeDemande} onChange={(e) => setF({ ...f, typeDemande: e.target.value })} required />}
        {f.type === "DECLARATION" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.obligatoire} onChange={(e) => setF({ ...f, obligatoire: e.target.checked })} /> Déclaration obligatoire pour les adhérents</label>}
        <div>
          <label className="label" htmlFor="op-td">Document délivré ou renouvelé</label>
          <select id="op-td" className="input" value={f.typeDocumentId} onChange={(e) => setF({ ...f, typeDocumentId: e.target.value })}>
            <option value="">Aucun</option>
            {types.data?.filter((t) => t.cible === f.cible).map((t) => <option key={t.id} value={t.id}>{t.libelle}</option>)}
          </select>
          <p className="mt-1 text-xs text-neutral-500">À la validation, le partenaire joint le document et sa date de validité ; pour un véhicule, il remplace la version en vigueur.</p>
        </div>
        <fieldset className="rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Prix et commissions</legend>
          <div className="mb-2 flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.gratuit} onChange={(e) => setF({ ...f, gratuit: e.target.checked, prixVariable: false })} /> Gratuit</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.prixVariable} disabled={f.gratuit} onChange={(e) => setF({ ...f, prixVariable: e.target.checked, quantiteVariable: false })} /> Montant saisi à la demande</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.quantiteVariable} disabled={f.gratuit || f.prixVariable} onChange={(e) => setF({ ...f, quantiteVariable: e.target.checked })} /> Commande à la quantité</label>
          </div>
          {!f.gratuit && !f.prixVariable && (
            <div className="mb-2 grid grid-cols-2 gap-2">
              <div><label className="label text-xs" htmlFor="op-px">{f.quantiteVariable ? "Prix unitaire (Ar)" : "Prix (Ar)"}</label><input id="op-px" type="number" min={0} className="input" value={f.prix} onChange={(e) => setF({ ...f, prix: e.target.value })} /></div>
              {f.quantiteVariable && <div><label className="label text-xs" htmlFor="op-u">Unité</label><input id="op-u" className="input" placeholder="rouleau de 1 000 étiquettes" value={f.unite} onChange={(e) => setF({ ...f, unite: e.target.value })} /></div>}
            </div>
          )}
          {!f.gratuit && <div className="grid grid-cols-3 gap-2">{comField("comCpp", "Commission CPP")}{comField("comCoop", "Commission coopérative")}{comField("comIntermediaire", "Commission gare")}</div>}
        </fieldset>
        <fieldset className="rounded-xl bg-neutral-50 p-3">
          <div className="mb-2"><ChoixPointsVente pointsVente={pointsVentePartenaire} tous={f.tousPointsVente} ids={f.pointVenteIds} onChange={(tous, ids) => setF({ ...f, tousPointsVente: tous, pointVenteIds: ids })} /></div>
          <legend className="px-1 text-sm font-semibold">Distribution, calcul et paiement</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs">Commissions<select className="input py-1" value={f.modeCalcul} onChange={(e) => setF({ ...f, modeCalcul: e.target.value as "DEDUITES" | "AJOUTEES" })}><option value="DEDUITES">déduites du prix du partenaire</option><option value="AJOUTEES">ajoutées au prix du partenaire</option></select></label>
            <label className="text-xs">Prix barré (« au lieu de »)<input type="number" min={1} className="input py-1" placeholder="—" value={f.prixReference} onChange={(e) => setF({ ...f, prixReference: e.target.value })} /></label>
            <label className="text-xs">Accord de distribution (offre réservée)<select className="input py-1" value={f.accordId} onChange={(e) => setF({ ...f, accordId: e.target.value })}><option value="">Aucun — toutes les coopératives adhérentes</option>{accords.data?.filter((a) => a.partenaire.id === partenaireId).map((a) => <option key={a.id} value={a.id}>{a.libelle} — {a.organisation.nom}</option>)}</select></label>
            <label className="text-xs">Bénéficiaire de la commission « gare »<select className="input py-1" value={f.beneficiaireOrganisationId} onChange={(e) => setF({ ...f, beneficiaireOrganisationId: e.target.value })}><option value="">Organisation de l'accord, sinon gare de rattachement</option>{orgs.data?.map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}</select></label>
          </div>
          {(f.type === "DEMANDE" || f.type === "SOUSCRIPTION") && (
            <label className="mt-2 block text-xs">Matériel fourni (crée une commande dans Gestion du matériel)<select className="input py-1" value={f.articleMaterielId} onChange={(e) => setF({ ...f, articleMaterielId: e.target.value })}><option value="">Aucun</option>{articlesMateriel.data?.map((x) => <option key={x.id} value={x.id}>{x.libelle} ({x.reference})</option>)}</select></label>
          )}
          {f.type === "SOUSCRIPTION" && f.cible === "COOPERATIVE" && (
            <label className="mt-2 block text-xs">Active l'activité de la coopérative à la validation<select className="input py-1" value={f.activiteActivee} onChange={(e) => setF({ ...f, activiteActivee: e.target.value as typeof f.activiteActivee })}><option value="">Non</option>{ACTIVITES.filter((t) => t !== "AUTRE").map((t) => <option key={t} value={t}>{TYPE_LIGNE[t]}</option>)}</select></label>
          )}
          <label className="mt-2 block text-xs">{f.type === "RESILIATION" ? "Souscription à résilier" : "Souscription préalable de la coopérative"}<select className="input py-1" value={f.prerequisId} onChange={(e) => setF({ ...f, prerequisId: e.target.value })}><option value="">Aucune</option>{partenaireOps.filter((x) => x.type === "SOUSCRIPTION" && x.cible === "COOPERATIVE" && x.id !== o?.id).map((x) => <option key={x.id} value={x.id}>{x.libelle}</option>)}</select></label>
          <p className="mt-1 text-xs text-neutral-500">{f.modeCalcul === "AJOUTEES" ? "La coopérative paie le prix du partenaire + les commissions ; le partenaire reçoit son prix." : "La coopérative paie le prix du partenaire ; les commissions en sont déduites."}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-sm">
            {(Object.keys(MODE_PAIEMENT_OP) as ModePaiementOp[]).map((m) => <label key={m} className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.modesPaiement.includes(m)} onChange={() => setF({ ...f, modesPaiement: f.modesPaiement.includes(m) ? f.modesPaiement.filter((x) => x !== m) : [...f.modesPaiement, m] })} />{MODE_PAIEMENT_OP[m]}</label>)}
            <label className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.livraison} onChange={(e) => setF({ ...f, livraison: e.target.checked })} />Livraison à une gare ou une agence</label>
          </div>
        </fieldset>
        {f.type === "SOUSCRIPTION" && f.cible === "COOPERATIVE" && (
          <fieldset className="rounded-xl bg-teal-50 p-3">
            <legend className="px-1 text-sm font-semibold">Assurance voyageur (option du billet)</legend>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.assurance} onChange={(e) => setF({ ...f, assurance: e.target.checked })} /> À la validation, publier une option de voyage dans la coopérative</label>
            {f.assurance && (
              <div className="mt-2 space-y-2">
                <div className="grid grid-cols-[120px_1fr] gap-2"><input className="input py-1 font-mono uppercase" placeholder="CODE" aria-label="Code de l'option" value={f.ov.code} onChange={(e) => setF({ ...f, ov: { ...f.ov, code: e.target.value.toUpperCase() } })} required /><input className="input py-1" placeholder="Libellé sur le billet" aria-label="Libellé de l'option" value={f.ov.libelle} onChange={(e) => setF({ ...f, ov: { ...f.ov, libelle: e.target.value } })} required /></div>
                <textarea className="input py-1" rows={2} placeholder="Garanties" aria-label="Garanties" value={f.ov.garanties ?? ""} onChange={(e) => setF({ ...f, ov: { ...f.ov, garanties: e.target.value } })} />
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {([["prixPartenaire", "Partenaire"], ["partCooperative", "Coopérative"], ["partGare", "Gare"], ["partCpp", "CPP"]] as const).map(([k, l]) => <label key={k} className="text-xs">{l} (Ar)<input type="number" min={0} className="input py-1" value={f.ov[k]} onChange={(e) => setF({ ...f, ov: { ...f.ov, [k]: Number(e.target.value) } })} /></label>)}
                </div>
                <p className="text-xs text-teal-800">Prix par passager : <strong>{(f.ov.prixPartenaire + f.ov.partCooperative + f.ov.partGare + f.ov.partCpp).toLocaleString("fr-FR")} Ar</strong>, vendu par la coopérative avec le billet.</p>
              </div>
            )}
          </fieldset>
        )}
        <fieldset className="rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Tarif à l'usage</legend>
          <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.usage} onChange={(e) => setF({ ...f, usage: e.target.checked })} /> Facturé ou rémunéré à chaque usage (ticket, SMS, colis…)</label>
          {f.usage && (
            <div className="grid grid-cols-[1fr_80px_1fr_1fr] gap-2">
              <input type="number" min={0} step="0.1" className="input py-1" aria-label="Tarif à l'usage" value={f.tarifUsage} onChange={(e) => setF({ ...f, tarifUsage: e.target.value })} required />
              <select className="input py-1" aria-label="Mode du tarif à l'usage" value={f.tarifUsageMode} onChange={(e) => setF({ ...f, tarifUsageMode: e.target.value as Mode })}><option value="MONTANT_FIXE">Ar</option><option value="POURCENTAGE">%</option></select>
              <input className="input py-1" placeholder="par ticket" aria-label="Unité d'usage" value={f.uniteUsage} onChange={(e) => setF({ ...f, uniteUsage: e.target.value })} />
              <select className="input py-1" aria-label="Sens" value={f.sensUsage} onChange={(e) => setF({ ...f, sensUsage: e.target.value as "COUT" | "REVENU" })}><option value="COUT">Coût pour la coop.</option><option value="REVENU">Revenu pour la coop.</option></select>
            </div>
          )}
          <label className="mt-2 block text-xs">Lien de paramétrage chez le partenaire<input type="url" className="input" placeholder="https://relais.cpp-system.com/…" value={f.lienExterne} onChange={(e) => setF({ ...f, lienExterne: e.target.value })} /></label>
        </fieldset>
        <div className="grid grid-cols-3 gap-3">
          <label className="text-xs">Activation du<input type="date" className="input" value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} /></label>
          <label className="text-xs">au<input type="date" className="input" value={f.dateFin} onChange={(e) => setF({ ...f, dateFin: e.target.value })} /></label>
          <label className="text-xs">Délai (jours)<input type="number" min={0} className="input" value={f.delaiJours} onChange={(e) => setF({ ...f, delaiJours: e.target.value })} /></label>
        </div>
        <fieldset className="rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Durée de la prestation</legend>
          <div className="flex flex-wrap items-center gap-2">
            <input type="number" min={1} className="input w-24 py-1" aria-label="Durée" placeholder="—" value={f.dureeValeur} onChange={(e) => setF({ ...f, dureeValeur: e.target.value })} />
            <select className="input w-32 py-1" aria-label="Unité de durée" value={f.dureeUnite} onChange={(e) => setF({ ...f, dureeUnite: e.target.value as DureeUnite })}>{Object.entries(DUREE_UNITE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </div>
          <p className="mt-1 text-xs text-neutral-500">Ex. un contrôle technique valable 6 mois : quand la prestation est terminée, la date de fin est calculée et affichée au partenaire et à la coopérative. Laissez vide si la prestation n'a pas de durée.</p>
        </fieldset>
        <label className="block text-xs text-purple-800">Note interne (super admin uniquement : répartition des commissions, accords…)<textarea className="input mt-1" rows={2} value={f.noteInterne} onChange={(e) => setF({ ...f, noteInterne: e.target.value })} /></label>
        <textarea className="input" rows={2} placeholder="Conditions commerciales (visibles par les coopératives : courtes, sans répartition des commissions)" aria-label="Conditions commerciales" value={f.conditionsCommerciales} onChange={(e) => setF({ ...f, conditionsCommerciales: e.target.value })} />
        <div>
          <p className="label">Pièces nécessaires à la demande</p>
          <div className="mb-2 flex flex-wrap gap-1">{f.pieces.map((x) => <span key={x} className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-xs">{x}<button type="button" aria-label={`Retirer ${x}`} onClick={() => setF({ ...f, pieces: f.pieces.filter((y) => y !== x) })}><X className="h-3 w-3" /></button></span>)}</div>
          <div className="flex gap-2"><input className="input" placeholder="Ex. Carte grise" aria-label="Nouvelle pièce" value={f.piece} onChange={(e) => setF({ ...f, piece: e.target.value })} /><button type="button" className="btn-ghost" onClick={() => f.piece.trim() && !f.pieces.includes(f.piece.trim()) && setF({ ...f, pieces: [...f.pieces, f.piece.trim()], piece: "" })}>Ajouter</button></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Opération active</label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

/* ================================================================== */
/* Suivi transversal                                                    */
/* ================================================================== */

export function SuiviDemandesPage({ type }: { type?: OpType }) {
  return (
    <>
      <PageHeader title={type === "DECLARATION" ? "Déclarations" : "Demandes de services"} subtitle="Traitement, échanges, paiements et reversement des commissions" />
      {type === "DECLARATION" && <div className="mb-4"><DeclarationsView /></div>}
      <DemandesTable typeFixe={type} typesExclus={type ? undefined : ["DECLARATION"]} />
    </>
  );
}

export function AdherentsPage() {
  return (
    <>
      <PageHeader title="Adhésions" subtitle="Adhésions à valider, coopératives adhérentes et membres inscrits" />
      <AdhesionsView />
    </>
  );
}

export function RapportPage() {
  return (
    <>
      <PageHeader title="Rapport des services" subtitle="État des paiements et des commissions selon les prestations demandées" />
      <RapportView />
    </>
  );
}

/** Gare : demandes de services à encaisser en caisse. */
export function CaisseServicesPage() {
  return (
    <>
      <PageHeader title="Encaissements des services" subtitle="Demandes à régler à la caisse de votre gare (n° de demande présenté par la coopérative)" />
      <DemandesTable />
    </>
  );
}
