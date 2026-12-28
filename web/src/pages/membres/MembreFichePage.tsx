import { useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Camera, FileText, RefreshCw, Upload } from "lucide-react";
import { api, post } from "../../api";
import { useAuth } from "../../auth";
import { Badge, QueryState, StatutBadge } from "../../components/ui";
import { Field, Section } from "../vehiculesV2/tabs/shared";
import { upload } from "../vehiculesV2/upload";
import { Carte } from "../reseau/Carte";
import { EpassPanel } from "./EpassCard";
import { PassagesCarte } from "./Badgeage";
import { MembreForm } from "./MembreForm";
import { Avatar, StatutMembre } from "./MembresPage";
import { AgendaCalendrier } from "./AgendaCalendrier";
import { PaiementResume } from "../../components/Paiement";
import { CONFIG, FONCTION_LABEL, membreFileUrl, nomComplet, type MembreFiche, type TypeMembre } from "./types";

const fmt = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString("fr-FR") : null);
const ETAT: Record<string, [string, string]> = {
  OK: ["Valide", "bg-green-50 text-green-700 ring-green-600/20"],
  EXPIRE_BIENTOT: ["Expire bientôt", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  EXPIRE: ["Expiré", "bg-red-50 text-red-700 ring-red-600/20"],
  MANQUANT: ["Manquant", "bg-neutral-100 text-neutral-600 ring-neutral-500/20"],
};

export function MembreFichePage() {
  const { type = "chauffeurs", id = "" } = useParams();
  const t = (type in CONFIG ? type : "chauffeurs") as TypeMembre;
  const cfg = CONFIG[t];
  const perso = t === "personnel";
  const ONGLETS: [string, string][] = ([
    ["info", "Info"],
    ["detail", "Détail"],
    ["documents", perso ? "Pièces jointes" : "Documents"],
    ["statistiques", "Statistiques"],
    ["planning", perso ? "Agenda" : "Planning"],
    ["rattachement", cfg.rattachement],
  ] as [string, string][]).filter(([k]) => !(perso && k === "statistiques"));
  const [params, setParams] = useSearchParams();
  const onglet = ONGLETS.find(([k]) => k === params.get("onglet"))?.[0] ?? "info";
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || (perso ? user?.role === "PARTENAIRE" || user?.role === "ORGANISATION" : user?.role === "COOPERATIVE");
  const qc = useQueryClient();
  const fiche = useQuery({ queryKey: ["membre", t, id], queryFn: () => api<MembreFiche>(`membres/${t}/${id}`) });
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["membre", t, id] });
    qc.invalidateQueries({ queryKey: ["membres"] });
  };
  const adelya = useMutation({
    mutationFn: () => post<{ fidMember: string; company: string; dejaSynchronise: boolean; misAJour: boolean }>(`membres/${t}/${id}/adelya`, {}),
    onSuccess: invalidate,
  });
  const f = fiche.data;
  const photo = f ? (f.photo ?? f.photoUrl ?? null) : null;
  const fonction = f ? FONCTION_LABEL[f.fonction ?? "PROPRIETAIRE"] ?? f.fonction : "";
  const statut = f ? (f.titulaire === "MEMBRE" || f.titulaire === "PERSONNEL" ? (f.actif ? "ACTIF" : "INACTIF") : (f.statut ?? "")) : "";

  return (
    <>
      <Link to={perso ? "/espace/membres/bureau" : `/membres/${t}`} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-neutral-500 hover:text-brand">
        <ArrowLeft className="h-4 w-4" /> {cfg.titre}
      </Link>
      <QueryState isLoading={fiche.isLoading} error={fiche.error} onRetry={() => fiche.refetch()}>
        {f && (
          <>
            <header className="card mb-4 flex flex-wrap items-center gap-5 p-5">
              <PhotoMembre t={t} id={f.id} m={{ nom: f.nom, prenom: f.prenom, photo }} canEdit={canEdit} onDone={invalidate} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-bold tracking-tight">{nomComplet(f)}</h1>
                  <StatutMembre s={statut} />
                  {!perso && f.fidMember && <span className="text-xs text-neutral-500">FidMember : <span className="font-mono font-semibold text-neutral-800">{f.fidMember}</span></span>}
                </div>
                {!perso && canEdit && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                    <button className="btn-ghost" onClick={() => adelya.mutate()} disabled={adelya.isPending} title="Synchroniser uniquement ce membre avec le FidMember taxibrousse de sa coopérative">
                      <RefreshCw className={`h-4 w-4 ${adelya.isPending ? "animate-spin" : ""}`} />
                      {adelya.isPending ? "Synchronisation du membre…" : "Synchroniser ce membre Adelya"}
                    </button>
                    {adelya.isError && <span role="alert" className="text-brand">{(adelya.error as Error).message}</span>}
                    {adelya.isSuccess && <span className="text-green-700">{adelya.data.misAJour ? `Company mise à jour dans Adelya : ${adelya.data.company}.` : `Membre créé dans Adelya avec company : ${adelya.data.company}.`}</span>}
                  </div>
                )}
                <p className="mt-1 text-sm text-neutral-500">{fonction}{f.equipe ? ` · ${f.equipe}` : ""}{f.matricule ? ` · matricule ${f.matricule}` : ""} · {f.telephone ?? "téléphone non renseigné"}</p>
              </div>
              <dl className="flex gap-6 text-sm">
                <div><dt className="text-neutral-500">Carte EPASS</dt><dd className="font-mono font-semibold">{f.cartes.find((c) => c.statut === "ACTIVE")?.numero ?? "—"}</dd></div>
                {perso ? <div><dt className="text-neutral-500">Employeur</dt><dd className="font-semibold">{f.rattachement?.employeur ?? "—"}</dd></div> : <div><dt className="text-neutral-500">Services actifs</dt><dd className="font-semibold">{f.services.filter((s) => s.actif).length}</dd></div>}
              </dl>
            </header>

            <nav className="mb-4 overflow-x-auto" aria-label="Onglets de la fiche">
              <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
                {ONGLETS.map(([k, label]) => (
                  <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setParams({ onglet: k }, { replace: true })} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </nav>

            <div role="tabpanel">
              {onglet === "info" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Section title="Carte CPP EPASS">
                    <EpassPanel titulaireType={f.titulaire} titulaireId={f.id} cartes={f.cartes} nom={nomComplet(f)} sousTitre={fonction} canEdit={canEdit} invalidate={invalidate} />
                  </Section>
                  <div className="space-y-4">
                    <Section title="Identité">
                      <dl className="grid gap-4 sm:grid-cols-2">
                        <Field label="Fonction">{fonction}</Field>
                        <Field label="Téléphone">{f.telephone}</Field>
                        {f.titulaire !== "CHAUFFEUR" && <Field label="Email">{f.email}</Field>}
                        <Field label="N° CIN">{f.cin}</Field>
                        <Field label="Adresse">{f.adresse}</Field>
                        {!perso && <Field label="Moyen de paiement"><PaiementResume v={f} /></Field>}
                        {f.titulaire === "CHAUFFEUR" && <Field label="Permis">{f.numeroPermis ? `${f.numeroPermis} (cat. ${f.categoriePermis ?? "?"})` : null}</Field>}
                        {f.titulaire === "CHAUFFEUR" && <Field label="Embauché le">{fmt(f.dateEmbauche)}</Field>}
                        {f.titulaire === "MEMBRE" && <Field label="Entré le">{fmt(f.dateEntree)}</Field>}
                        {f.titulaire === "MEMBRE" && <Field label="Lieu de travail">{f.rattachement?.lieu?.nom}</Field>}
                        {perso && <Field label="Équipe">{f.equipe}</Field>}
                        {perso && <Field label="Matricule">{f.matricule}</Field>}
                        {perso && <Field label="Entré(e) le">{fmt(f.dateEntree)}</Field>}
                        {perso && <Field label="Né(e) le">{fmt(f.dateNaissance)}</Field>}
                        {perso && <Field label="Contrat">{f.typeContrat}</Field>}
                        {perso && <Field label="Contact d'urgence">{f.contactUrgence}</Field>}
                        {perso && <Field label="Point de vente">{f.rattachement?.pointVente?.nom ?? "Polyvalent"}</Field>}
                      </dl>
                    </Section>
                    {perso ? (
                      <Section title="Passages de la carte (badgeage et partenaires)"><PassagesCarte titulaireId={f.id} /></Section>
                    ) : (
                    <Section title="Services partenaires">
                      {f.services.length === 0 ? (
                        <p className="text-sm text-neutral-500">Inscrit(e) à aucun service partenaire.</p>
                      ) : (
                        <ul className="divide-y divide-neutral-100 text-sm">
                          {f.services.map((s) => (
                            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                              <span><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: s.partenaire.couleur }} aria-hidden />{s.partenaire.nom} · {s.libelle}</span>
                              <span className="text-xs text-neutral-500">depuis le {fmt(s.depuis)}{s.jusquA ? ` jusqu'au ${fmt(s.jusquA)}` : ""}</span>
                              <Badge className={s.actif ? "bg-green-50 text-green-700 ring-green-600/20" : "bg-neutral-100 text-neutral-600 ring-neutral-500/20"}>{s.actif ? "Actif" : "Terminé"}</Badge>
                            </li>
                          ))}
                        </ul>
                      )}
                    </Section>
                    )}
                  </div>
                </div>
              )}
              {onglet === "detail" && (
                <Section title="Modifier la fiche">
                  {canEdit ? <MembreForm type={t} membre={f} onDone={invalidate} /> : <p className="text-sm text-neutral-500">Lecture seule.</p>}
                </Section>
              )}
              {onglet === "documents" && <Documents t={t} id={f.id} canEdit={canEdit} />}
              {onglet === "statistiques" && <Statistiques t={t} id={f.id} />}
              {onglet === "planning" && (perso ? <AgendaCalendrier t={t} id={f.id} canEdit={canEdit} /> : <PlanningOnglet t={t} id={f.id} canEdit={canEdit} />)}
              {onglet === "rattachement" && <Rattachement f={f} />}
            </div>
          </>
        )}
      </QueryState>
    </>
  );
}

function PhotoMembre({ t, id, m, canEdit, onDone }: { t: TypeMembre; id: string; m: { nom: string; prenom?: string | null; photo: string | null }; canEdit: boolean; onDone: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState("");
  const send = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("fichier", file);
      return upload(`membres/${t}/${id}/photo`, fd);
    },
    onSuccess: () => {
      setErr("");
      onDone();
    },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <div className="relative">
      <Avatar m={m} size="h-20 w-20 text-xl" />
      {canEdit && (
        <>
          <button className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full bg-white shadow ring-1 ring-neutral-200 hover:text-brand" aria-label="Changer la photo" onClick={() => ref.current?.click()} disabled={send.isPending}>
            <Camera className="h-4 w-4" />
          </button>
          <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && send.mutate(e.target.files[0])} />
        </>
      )}
      {err && <p role="alert" className="absolute top-full mt-1 w-48 text-xs text-brand">{err}</p>}
    </div>
  );
}

interface DocM {
  id: string;
  libelle: string;
  version: number;
  numero: string | null;
  dateValidite: string | null;
  fichier: string | null;
  auteurNom: string | null;
  createdAt: string;
}
interface DocsRep {
  attendus: { type: { id: string; libelle: string; obligatoire: boolean; dureeValiditeMois: number | null }; courant: DocM | null; etat: string; versions: DocM[] }[];
  autres: DocM[];
}

function Documents({ t, id, canEdit }: { t: TypeMembre; id: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const docs = useQuery({ queryKey: ["membre-docs", t, id], queryFn: () => api<DocsRep>(`membres/${t}/${id}/documents`) });
  const [ajout, setAjout] = useState<{ typeId: string; libelle: string; avecDate: boolean } | null>(null);
  const autres = Object.values((docs.data?.autres ?? []).reduce<Record<string, DocM[]>>((acc, d) => ((acc[d.libelle] ??= []).push(d), acc), {}));

  return (
    <div className="space-y-4">
      <Section title="Documents attendus" actions={canEdit && <button className="btn-ghost" onClick={() => setAjout({ typeId: "", libelle: "", avecDate: false })}><Upload className="h-4 w-4" /> Autre document</button>}>
        <QueryState isLoading={docs.isLoading} error={docs.error} onRetry={() => docs.refetch()} empty={docs.data?.attendus.length === 0 && docs.data?.autres.length === 0} emptyText="Aucun type de document n'est défini pour ce membre (menu Gestion des documents).">
          <ul className="divide-y divide-neutral-100">
            {docs.data?.attendus.map((a) => (
              <li key={a.type.id} className="py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <FileText className="h-5 w-5 text-neutral-400" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{a.type.libelle} {a.type.obligatoire && <span className="text-xs font-normal text-brand">obligatoire</span>}</p>
                    <p className="text-xs text-neutral-500">
                      {a.courant ? `v${a.courant.version}${a.courant.numero ? ` · n° ${a.courant.numero}` : ""}${a.courant.dateValidite ? ` · valide jusqu'au ${fmt(a.courant.dateValidite)}` : ""} · ${a.courant.auteurNom ?? ""} le ${fmt(a.courant.createdAt)}` : "Aucune version déposée"}
                    </p>
                  </div>
                  <Badge className={ETAT[a.etat][1]}>{ETAT[a.etat][0]}</Badge>
                  {a.courant?.fichier && <a className="btn-ghost px-3 py-1" href={membreFileUrl(a.courant.fichier)} target="_blank" rel="noreferrer">Voir</a>}
                  {canEdit && <button className="btn-ghost px-3 py-1" onClick={() => setAjout({ typeId: a.type.id, libelle: a.type.libelle, avecDate: !!a.type.dureeValiditeMois })}>{a.courant ? "Nouvelle version" : "Déposer"}</button>}
                </div>
                {a.versions.length > 1 && (
                  <details className="ml-8 mt-1 text-xs text-neutral-500">
                    <summary className="cursor-pointer">{a.versions.length - 1} version(s) précédente(s)</summary>
                    <ul className="mt-1 space-y-0.5">
                      {a.versions.slice(1).map((v) => <li key={v.id}>v{v.version} · {fmt(v.createdAt)} {v.dateValidite ? `· validité ${fmt(v.dateValidite)}` : ""} {v.fichier && <a className="text-brand underline" href={membreFileUrl(v.fichier)} target="_blank" rel="noreferrer">fichier</a>}</li>)}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
          {autres.length > 0 && (
            <>
              <p className="mt-4 text-xs uppercase tracking-wide text-neutral-500">Autres documents</p>
              <ul className="divide-y divide-neutral-100 text-sm">
                {autres.map((vs) => (
                  <li key={vs[0].id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="font-semibold">{vs[0].libelle} <span className="font-normal text-neutral-500">v{vs[0].version}</span></span>
                    <span className="text-xs text-neutral-500">{fmt(vs[0].createdAt)} {vs[0].dateValidite ? `· validité ${fmt(vs[0].dateValidite)}` : ""}</span>
                    {vs[0].fichier && <a className="btn-ghost px-3 py-1" href={membreFileUrl(vs[0].fichier)} target="_blank" rel="noreferrer">Voir</a>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </QueryState>
      </Section>
      {ajout && (
        <AjoutDocument
          t={t}
          id={id}
          a={ajout}
          onClose={() => setAjout(null)}
          onDone={() => {
            setAjout(null);
            qc.invalidateQueries({ queryKey: ["membre-docs", t, id] });
            qc.invalidateQueries({ queryKey: ["membres"] });
          }}
        />
      )}
    </div>
  );
}

function AjoutDocument({ t, id, a, onClose, onDone }: { t: TypeMembre; id: string; a: { typeId: string; libelle: string; avecDate: boolean }; onClose: () => void; onDone: () => void }) {
  const [libelle, setLibelle] = useState("");
  const [numero, setNumero] = useState("");
  const [date, setDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const send = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      if (a.typeId) fd.append("typeDocumentId", a.typeId);
      else fd.append("libelle", libelle);
      if (numero) fd.append("numero", numero);
      if (date) fd.append("dateValidite", date);
      if (file) fd.append("fichier", file);
      return upload(`membres/${t}/${id}/documents`, fd);
    },
    onSuccess: onDone,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate();
  };
  return (
    <Section title={a.typeId ? `Déposer : ${a.libelle}` : "Déposer un autre document"} actions={<button className="btn-ghost px-3 py-1" onClick={onClose}>Annuler</button>}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        {!a.typeId && (
          <label className="block sm:col-span-2">
            <span className="label">Nom du document *</span>
            <input className="input" required value={libelle} onChange={(e) => setLibelle(e.target.value)} />
          </label>
        )}
        <label className="block">
          <span className="label">Numéro</span>
          <input className="input" value={numero} onChange={(e) => setNumero(e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Fin de validité {a.avecDate && "*"}</span>
          <input className="input" type="date" required={a.avecDate} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Fichier (PDF ou image)</span>
          <input className="input" type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {send.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark sm:col-span-2">{(send.error as Error).message}</p>}
        <div className="flex justify-end sm:col-span-2">
          <button className="btn-primary" disabled={send.isPending}>Enregistrer</button>
        </div>
      </form>
    </Section>
  );
}

interface StatsRep {
  applicable: boolean;
  mois: { mois: string; departs: number }[];
  parDestination?: { destination: string; color: string | null; departs: number }[];
  totaux: { departs?: number; joursActifs?: number; vehicules?: number; placesOffertes?: number; km?: number; services: number; documents: number };
}

function Statistiques({ t, id }: { t: TypeMembre; id: string }) {
  const s = useQuery({ queryKey: ["membre-stats", t, id], queryFn: () => api<StatsRep>(`membres/${t}/${id}/stats`) });
  const d = s.data;
  const max = Math.max(1, ...(d?.mois.map((m) => m.departs) ?? [1]));
  const tuiles: [string, number | undefined][] = d?.applicable
    ? [["Départs (6 mois)", d.totaux.departs], ["Jours actifs", d.totaux.joursActifs], ["Véhicules", d.totaux.vehicules], ["Places offertes", d.totaux.placesOffertes], ["Kilomètres", d.totaux.km], ["Services actifs", d.totaux.services]]
    : [["Services actifs", d?.totaux.services], ["Documents déposés", d?.totaux.documents]];
  return (
    <QueryState isLoading={s.isLoading} error={s.error} onRetry={() => s.refetch()}>
      {d && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {tuiles.map(([l, v]) => (
              <div key={l} className="card p-4">
                <p className="text-2xl font-bold">{v?.toLocaleString("fr-FR") ?? "—"}</p>
                <p className="text-xs text-neutral-500">{l}</p>
              </div>
            ))}
          </div>
          {d.applicable ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Section title="Départs par mois">
                <div className="flex h-44 items-end gap-3" role="img" aria-label="Départs par mois">
                  {d.mois.map((m) => (
                    <div key={m.mois} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-xs font-semibold">{m.departs}</span>
                      <div className="w-full rounded-t bg-brand" style={{ height: `${(m.departs / max) * 120}px`, minHeight: 2 }} />
                      <span className="text-[11px] text-neutral-500">{new Date(`${m.mois}-01`).toLocaleDateString("fr-FR", { month: "short" })}</span>
                    </div>
                  ))}
                </div>
              </Section>
              <Section title="Destinations">
                {d.parDestination?.length ? (
                  <ul className="space-y-2 text-sm">
                    {d.parDestination.map((x) => (
                      <li key={x.destination} className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full" style={{ background: x.color ?? "#d61f26" }} aria-hidden />
                        <span className="flex-1">{x.destination}</span>
                        <strong>{x.departs}</strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-neutral-500">Aucun départ sur la période.</p>
                )}
              </Section>
            </div>
          ) : (
            <p className="text-sm text-neutral-500">Les membres de bureau n'effectuent pas de départs : seules les inscriptions aux services et les documents sont suivis.</p>
          )}
        </div>
      )}
    </QueryState>
  );
}

interface DepartM {
  id: string;
  date: string;
  heure: string | null;
  statut: string;
  ligne: { origine: { name: string }; destination: { name: string }; color: string | null };
  vehicule: { numero: string } | null;
  chauffeur: { nom: string; prenom: string | null } | null;
}

function PlanningOnglet({ t, id, canEdit }: { t: TypeMembre; id: string; canEdit: boolean }) {
  const [vue, setVue] = useState<"calendrier" | "liste">("calendrier");
  return (
    <div className="space-y-3">
      <div className="flex rounded-lg bg-neutral-100 p-1" role="group" aria-label="Vue du planning" style={{ width: "fit-content" }}>
        {(["calendrier", "liste"] as const).map((k) => (
          <button key={k} aria-pressed={vue === k} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${vue === k ? "bg-white shadow-sm" : "text-neutral-500"}`} onClick={() => setVue(k)}>
            {k === "calendrier" ? "Calendrier" : "Liste des départs"}
          </button>
        ))}
      </div>
      {vue === "calendrier" ? <AgendaCalendrier t={t} id={id} canEdit={canEdit} /> : <Planning t={t} id={id} />}
    </div>
  );
}

function Planning({ t, id }: { t: TypeMembre; id: string }) {
  const [periode, setPeriode] = useState<"avenir" | "passe">("avenir");
  const p = useQuery({ queryKey: ["membre-planning", t, id, periode], queryFn: () => api<{ applicable: boolean; items: DepartM[] }>(`membres/${t}/${id}/planning?periode=${periode}`) });
  return (
    <Section
      title={periode === "avenir" ? "Départs à venir" : "Historique des départs"}
      actions={
        <div className="flex rounded-lg bg-neutral-100 p-1" role="group" aria-label="Période">
          {(["avenir", "passe"] as const).map((k) => (
            <button key={k} aria-pressed={periode === k} className={`rounded-md px-3 py-1 text-sm font-semibold ${periode === k ? "bg-white shadow-sm" : "text-neutral-500"}`} onClick={() => setPeriode(k)}>
              {k === "avenir" ? "À venir" : "Historique"}
            </button>
          ))}
        </div>
      }
    >
      <QueryState isLoading={p.isLoading} error={p.error} onRetry={() => p.refetch()} empty={p.data?.items.length === 0} emptyText={p.data?.applicable === false ? "Pas de planning de départs pour un membre de bureau." : "Aucun départ sur cette période."}>
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Date</th>
                <th>Heure</th>
                <th>Trajet</th>
                <th>Véhicule</th>
                {t === "proprietaires" && <th>Chauffeur</th>}
              </tr>
            </thead>
            <tbody>
              {p.data?.items.map((d) => (
                <tr key={d.id}>
                  <td>{new Date(d.date).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}</td>
                  <td>{d.heure ?? "—"}</td>
                  <td><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: d.ligne.color ?? "#d61f26" }} aria-hidden />{d.ligne.origine.name} → {d.ligne.destination.name}</td>
                  <td>{d.vehicule?.numero ?? "—"}</td>
                  {t === "proprietaires" && <td>{d.chauffeur ? nomComplet(d.chauffeur) : "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </Section>
  );
}

function Rattachement({ f }: { f: MembreFiche }) {
  if (f.titulaire === "PERSONNEL") {
    const pv = f.rattachement?.pointVente;
    const taches = f.rattachement?.taches ?? [];
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Affectation">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label="Employeur">{f.rattachement?.employeur}</Field>
            <Field label="Équipe">{f.equipe}</Field>
            <Field label="Point de vente">{pv ? `${pv.nom}${pv.ville ? ` — ${pv.ville}` : ""}` : "Polyvalent"}</Field>
          </dl>
          <h3 className="mb-2 mt-4 text-sm font-semibold">Prochaines tâches du planning d'équipe</h3>
          {taches.length === 0 ? <p className="text-sm text-neutral-500">Aucune tâche à venir.</p> : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {taches.map((x, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <span><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: x.modele?.couleur ?? "#9ca3af" }} />{x.libelle}{x.lieu ? ` · ${x.lieu}` : ""}</span>
                  <span className="text-xs text-neutral-500">{new Date(x.date).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })} · {x.debut}–{x.fin}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Passages de la carte"><PassagesCarte titulaireId={f.id} /></Section>
      </div>
    );
  }
  if (f.titulaire === "MEMBRE") {
    const l = f.rattachement?.lieu;
    return (
      <Section title="Lieu de travail">
        {l ? (
          <div className="space-y-3">
            <p className="font-semibold">{l.nom} <span className="font-normal text-neutral-500">— {l.city.name}{l.adresse ? ` · ${l.adresse}` : ""}</span></p>
            <Carte points={[{ id: l.id, lat: l.lat, lng: l.lng, label: l.nom, big: true }]} height={320} />
          </div>
        ) : (
          <p className="text-sm text-neutral-500">Lieu de travail non renseigné (onglet Détail).</p>
        )}
      </Section>
    );
  }
  const vs = f.rattachement?.vehicules ?? [];
  return (
    <Section title={f.titulaire === "PROPRIETAIRE" ? "Véhicules possédés" : "Véhicules conduits"}>
      {vs.length === 0 ? (
        <p className="text-sm text-neutral-500">Aucun véhicule rattaché.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {vs.map((v) => (
            <Link key={v.id} to={`/vehicules/${v.id}`} className="card flex items-center justify-between gap-3 p-4 hover:ring-brand/40">
              <div>
                <p className="font-semibold">{v.numero}</p>
                <p className="text-xs text-neutral-500">{v.modele?.name ?? "Modèle non renseigné"} · {v.placeMax} pl.{v.role ? ` · ${v.role === "TITULAIRE" ? "titulaire" : v.role === "SUPPLEANT" ? "suppléant" : "aide"}` : ""}</p>
              </div>
              <StatutBadge statut={v.statut} />
            </Link>
          ))}
        </div>
      )}
    </Section>
  );
}
