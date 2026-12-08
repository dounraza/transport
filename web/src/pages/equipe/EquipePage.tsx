import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Clock, Pencil, Plus, Trash2, UserPlus, Users, Wand2, X } from "lucide-react";
import { api, del, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Badge, Modal, PageHeader, QueryState, TexteLong } from "../../components/ui";
import { IndisposPanel } from "./Indispos";
import { ProfilHoraire, VueHoraire, jourCourant, type ModeleHoraire } from "./VueHoraire";

export interface Personne {
  type: "CHAUFFEUR" | "MEMBRE" | "PERSONNEL";
  id: string;
  nom: string;
  fonction: string;
}
interface Creneau {
  jours: string[];
  debut: string;
  fin: string;
  tache: string;
  effectif: number;
}
interface ModeleEquipe {
  id: string;
  nom: string;
  pointVenteId?: string | null;
  pointVente?: { id: string; nom: string } | null;
  couleur: string;
  description: string | null;
  membres: { type: Personne["type"]; id: string }[];
  besoins?: { heure: number; effectif: number }[];
  creneaux: Creneau[];
  actif: boolean;
  _count?: { taches: number };
}
interface Tache {
  id: string;
  date: string;
  debut: string;
  fin: string;
  libelle: string;
  effectif: number;
  lieu: string | null;
  modele: { id: string; nom: string; couleur: string } | null;
  pointVente?: { id: string; nom: string } | null;
  affectations: { id: string; titulaireType: string; titulaireId: string; nom: string }[];
}

const JOURS = ["LUN", "MAR", "MER", "JEU", "VEN", "SAM", "DIM"];
const JL: Record<string, string> = { LUN: "Lun", MAR: "Mar", MER: "Mer", JEU: "Jeu", VEN: "Ven", SAM: "Sam", DIM: "Dim" };
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const moisDe = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

/** Point de vente choisi (partenaire) : filtre du planning et valeur par défaut des créations. */
interface Pv { id: string; nom: string; ville: string | null }
const PvCtx = createContext<{ pv: string; pvs: Pv[] }>({ pv: "", pvs: [] });
const avecPv = (url: string, pv: string) => (pv ? `${url}${url.includes("?") ? "&" : "?"}pointVenteId=${pv}` : url);

const ONGLETS = [["calendrier", "Calendrier"], ["personnes", "Personnes par date"], ["modeles", "Modèles d'équipe"], ["horaire", "Vue horaire"], ["dispos", "Disponibilités"], ["personnel", "Personnel"]] as const;
type Onglet = (typeof ONGLETS)[number][0];

/** Planning d'équipe : coopérative (membres), partenaire ou organisation (personnel). */
export function EquipePage() {
  const { user } = useAuth();
  const coop = user?.role === "COOPERATIVE" || user?.role === "AGENT";
  const [params, setParams] = useSearchParams();
  const onglets = ONGLETS.filter(([k]) => k !== "personnel" || !coop);
  const onglet = (onglets.find(([k]) => k === params.get("onglet"))?.[0] ?? "calendrier") as Onglet;
  const [mois, setMois] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const personnes = useQuery({ queryKey: ["equipe", "personnes"], queryFn: () => api<Personne[]>("equipe/personnes") });
  const partenaire = user?.role === "PARTENAIRE";
  const pvsQ = useQuery({ queryKey: ["materiel", "mes-points-vente"], queryFn: () => api<Pv[]>("materiel/mes-points-vente"), enabled: partenaire });
  const [pv, setPv] = useState("");
  const modeles = useQuery({ queryKey: ["equipe", "modeles", pv], queryFn: () => api<ModeleEquipe[]>(avecPv("equipe/modeles", pv)) });

  return (
    <PvCtx.Provider value={{ pv, pvs: pvsQ.data ?? [] }}>
      <PageHeader
        title="Planning équipe"
        subtitle="Tâches de la journée par tranche horaire, personnes affectées, modèles d'équipe et disponibilités"
        actions={partenaire && (pvsQ.data?.length ?? 0) > 0 && (
          <label className="flex items-center gap-2 text-sm">Point de vente
            <select className="input w-auto" value={pv} onChange={(e) => setPv(e.target.value)}>
              <option value="">Tous</option>
              {pvsQ.data?.map((p) => <option key={p.id} value={p.id}>{p.nom}{p.ville ? ` — ${p.ville}` : ""}</option>)}
            </select>
          </label>
        )}
      />
      <nav className="mb-4 overflow-x-auto" aria-label="Onglets">
        <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
          {onglets.map(([k, l]) => <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setParams({ onglet: k }, { replace: true })} className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{l}</button>)}
        </div>
      </nav>
      {onglet === "calendrier" && <Calendrier mois={mois} setMois={setMois} />}
      {onglet === "personnes" && <PersonnesMois mois={mois} setMois={setMois} modeles={modeles.data ?? []} />}
      {onglet === "modeles" && <Modeles modeles={modeles} personnes={personnes.data ?? []} />}
      {onglet === "horaire" && (
        <QueryState isLoading={modeles.isLoading} error={modeles.error} onRetry={() => modeles.refetch()}>
          <VueHoraire modeles={(modeles.data ?? []) as unknown as ModeleHoraire[]} />
        </QueryState>
      )}
      {onglet === "dispos" && <IndisposPanel coop={coop} personnes={personnes.data ?? []} />}
      {onglet === "personnel" && !coop && <Personnel />}
    </PvCtx.Provider>
  );
}

function NavMois({ mois, setMois }: { mois: Date; setMois: (d: Date) => void }) {
  return (
    <div className="flex items-center gap-2">
      <button className="btn-ghost px-2 py-1" aria-label="Mois précédent" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></button>
      <span className="min-w-[140px] text-center text-sm font-semibold capitalize">{mois.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</span>
      <button className="btn-ghost px-2 py-1" aria-label="Mois suivant" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Calendrier + journée par tranche horaire                             */
/* ------------------------------------------------------------------ */

function Calendrier({ mois, setMois }: { mois: Date; setMois: (d: Date) => void }) {
  const [jour, setJour] = useState<string>(ymd(new Date()));
  const { pv } = useContext(PvCtx);
  const q = useQuery({ queryKey: ["equipe", "mois", moisDe(mois), pv], queryFn: () => api<{ jours: { jour: number; taches: number; prevus: number; affectes: number; couleurs: string[] }[] }>(avecPv(`equipe/mois?mois=${moisDe(mois)}`, pv)) });
  const debut = new Date(mois);
  debut.setDate(1 - ((mois.getDay() + 6) % 7));
  const cases = Array.from({ length: 42 }, (_, i) => new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + i));
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_440px]">
      <section className="card">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3"><h2 className="font-semibold">Personnes affectées / prévues par jour</h2><NavMois mois={mois} setMois={setMois} /></div>
        <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
          <div className="overflow-x-auto p-4">
            <div className="grid min-w-[560px] grid-cols-7 gap-px overflow-hidden rounded-xl bg-neutral-200 ring-1 ring-neutral-200">
              {JOURS.map((j) => <div key={j} className="bg-neutral-50 py-1 text-center text-xs font-semibold text-neutral-500">{JL[j]}</div>)}
              {cases.map((d) => {
                const k = ymd(d);
                const dedans = d.getMonth() === mois.getMonth();
                const info = dedans ? q.data?.jours[d.getDate() - 1] : undefined;
                const manque = info ? info.prevus - info.affectes : 0;
                return (
                  <button key={k} type="button" onClick={() => setJour(k)} className={`min-h-[78px] bg-white p-1.5 text-left text-xs hover:bg-brand-soft/30 ${dedans ? "" : "opacity-40"} ${jour === k ? "ring-2 ring-inset ring-brand" : ""}`} aria-label={`${d.toLocaleDateString("fr-FR")} : ${info?.affectes ?? 0} personne(s) sur ${info?.prevus ?? 0}`}>
                    <span className="font-semibold text-neutral-600">{d.getDate()}</span>
                    {info && info.taches > 0 && (
                      <>
                        <span className={`mt-1 flex items-center gap-1 font-semibold ${manque > 0 ? "text-amber-700" : "text-green-700"}`}><Users className="h-3 w-3" /> {info.affectes}/{info.prevus}</span>
                        <span className="mt-1 flex gap-0.5">{info.couleurs.map((c) => <span key={c} className="h-1.5 flex-1 rounded-full" style={{ background: c }} />)}</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </QueryState>
      </section>
      <Journee jour={jour} />
    </div>
  );
}

function Journee({ jour }: { jour: string }) {
  const qc = useQueryClient();
  const { pv } = useContext(PvCtx);
  const q = useQuery({ queryKey: ["equipe", "taches", jour, pv], queryFn: () => api<Tache[]>(avecPv(`equipe/taches?du=${jour}&au=${jour}`, pv)) });
  const [ajout, setAjout] = useState(false);
  const [err, setErr] = useState("");
  const refresh = () => { setErr(""); qc.invalidateQueries({ queryKey: ["equipe"] }); };
  const retirer = useMutation({ mutationFn: (id: string) => del(`equipe/affectations/${id}`), onSuccess: refresh, onError: (e: Error) => setErr(e.message) });
  const supprTache = useMutation({ mutationFn: (id: string) => del(`equipe/taches/${id}`), onSuccess: refresh, onError: (e: Error) => setErr(e.message) });
  // regroupement par tranche horaire
  const tranches = useMemo(() => {
    const m = new Map<string, Tache[]>();
    for (const t of q.data ?? []) m.set(`${t.debut}–${t.fin}`, [...(m.get(`${t.debut}–${t.fin}`) ?? []), t]);
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [q.data]);
  return (
    <aside className="card h-fit">
      <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3">
        <div><p className="text-xs uppercase tracking-wider text-brand">Journée du</p><h2 className="font-semibold capitalize">{new Date(`${jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</h2></div>
        <button className="btn-ghost px-3 py-1" onClick={() => setAjout(!ajout)}><Plus className="h-4 w-4" /> Tâche</button>
      </div>
      {ajout && <AjoutTache jour={jour} onDone={() => { setAjout(false); refresh(); }} />}
      {err && <p role="alert" className="mx-4 mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={tranches.length === 0} emptyText="Aucune tâche ce jour : appliquez un modèle d'équipe ou ajoutez une tâche.">
        <div className="space-y-4 p-4">
          {tranches.map(([tranche, taches]) => (
            <div key={tranche}>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500"><Clock className="h-3.5 w-3.5" /> {tranche}</p>
              <ul className="space-y-2">
                {taches.map((t) => (
                  <li key={t.id} className="rounded-xl p-3 ring-1 ring-neutral-200" style={{ borderLeft: `4px solid ${t.modele?.couleur ?? "#9ca3af"}` }}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{t.libelle}</p>
                        <p className="text-xs text-neutral-500">{t.modele?.nom ?? "Tâche ponctuelle"}{t.lieu ? ` · ${t.lieu}` : ""}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={t.affectations.length >= t.effectif ? "bg-green-50 text-green-700 ring-green-600/20" : "bg-amber-50 text-amber-700 ring-amber-600/20"}>{t.affectations.length}/{t.effectif}</Badge>
                        <button className="text-neutral-400 hover:text-brand" aria-label={`Supprimer la tâche ${t.libelle}`} onClick={() => window.confirm(`Supprimer « ${t.libelle} » ?`) && supprTache.mutate(t.id)}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-1">
                      {t.affectations.map((a) => (
                        <li key={a.id} className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-xs">
                          {a.nom}
                          <button aria-label={`Retirer ${a.nom}`} className="text-neutral-400 hover:text-brand" onClick={() => retirer.mutate(a.id)}><X className="h-3 w-3" /></button>
                        </li>
                      ))}
                    </ul>
                    {t.affectations.length < t.effectif && <Affecter tache={t} onDone={refresh} onError={setErr} />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </QueryState>
    </aside>
  );
}

/** Sélecteur des personnes : celles du modèle, les indisponibles ou déjà prises sont grisées avec leur motif. */
function Affecter({ tache, onDone, onError }: { tache: Tache; onDone: () => void; onError: (m: string) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const q = useQuery({ queryKey: ["equipe", "dispos", tache.id, tache.affectations.length], queryFn: () => api<(Personne & { motif: string | null })[]>(`equipe/taches/${tache.id}/disponibilites`), enabled: ouvert });
  const m = useMutation({ mutationFn: (p: Personne) => post(`equipe/taches/${tache.id}/affectations`, { titulaireType: p.type, titulaireId: p.id }), onSuccess: onDone, onError: (e: Error) => onError(e.message) });
  if (!ouvert) return <button className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline" onClick={() => setOuvert(true)}><UserPlus className="h-3.5 w-3.5" /> Affecter une personne</button>;
  return (
    <div className="mt-2 rounded-lg bg-neutral-50 p-2">
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Personne à affecter.">
        <ul className="max-h-48 space-y-0.5 overflow-y-auto text-xs">
          {q.data?.map((p) => (
            <li key={`${p.type}:${p.id}`}>
              <button type="button" disabled={!!p.motif || m.isPending} onClick={() => m.mutate(p)} className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left hover:bg-white disabled:cursor-not-allowed disabled:opacity-50" title={p.motif ?? "Disponible"}>
                <span><strong>{p.nom}</strong> <span className="text-neutral-500">{p.fonction}</span></span>
                <span className={p.motif ? "text-brand" : "text-green-700"}>{p.motif ?? "disponible"}</span>
              </button>
            </li>
          ))}
        </ul>
      </QueryState>
      <button className="mt-1 text-xs text-neutral-500 hover:underline" onClick={() => setOuvert(false)}>Fermer</button>
    </div>
  );
}

function AjoutTache({ jour, onDone }: { jour: string; onDone: () => void }) {
  const { pv, pvs } = useContext(PvCtx);
  const [f, setF] = useState({ libelle: "", debut: "08:00", fin: "12:00", effectif: "1", lieu: "", pointVenteId: pv });
  const m = useMutation({ mutationFn: () => post("equipe/taches", { ...f, date: jour, effectif: Number(f.effectif), lieu: f.lieu || null, pointVenteId: f.pointVenteId || null }), onSuccess: onDone });
  return (
    <form className="space-y-2 border-b border-neutral-100 bg-neutral-50 p-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
      <input className="input py-1" placeholder="Tâche (ex. Renfort guichet)" aria-label="Tâche" required value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} />
      <div className="grid grid-cols-3 gap-2">
        <input type="time" className="input py-1" aria-label="Début" value={f.debut} onChange={(e) => setF({ ...f, debut: e.target.value })} />
        <input type="time" className="input py-1" aria-label="Fin" value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} />
        <input type="number" min={1} className="input py-1" aria-label="Effectif" value={f.effectif} onChange={(e) => setF({ ...f, effectif: e.target.value })} />
      </div>
      {pvs.length > 0 && (
        <select className="input py-1" aria-label="Point de vente" value={f.pointVenteId} onChange={(e) => setF({ ...f, pointVenteId: e.target.value })}>
          <option value="">Sans point de vente</option>
          {pvs.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
        </select>
      )}
      <input className="input py-1" placeholder="Lieu (facultatif)" aria-label="Lieu" value={f.lieu} onChange={(e) => setF({ ...f, lieu: e.target.value })} />
      {m.error && <p role="alert" className="text-xs text-brand">{(m.error as Error).message}</p>}
      <button className="btn-primary w-full py-1" disabled={m.isPending}>Ajouter la tâche</button>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Vue personnes × dates                                                */
/* ------------------------------------------------------------------ */

interface PM {
  jours: number;
  personnes: (Personne & { total: number; jours: { affectations: { id: string; libelle: string; debut: string; fin: string; couleur: string; modele: string | null }[]; indispos: { titre: string; libelle: string; couleur: string; type: string }[] }[] })[];
  equipes: { nom: string; couleur: string; prevus: number[]; affectes: number[] }[];
}

function PersonnesMois({ mois, setMois, modeles }: { mois: Date; setMois: (d: Date) => void; modeles: ModeleEquipe[] }) {
  const [modeleId, setModeleId] = useState("");
  const { pv } = useContext(PvCtx);
  const q = useQuery({ queryKey: ["equipe", "pm", moisDe(mois), modeleId, pv], queryFn: () => api<PM>(avecPv(`equipe/personnes-mois?mois=${moisDe(mois)}&modeleId=${modeleId}`, pv)) });
  const d = q.data;
  const today = ymd(new Date());
  const jourDe = (i: number) => new Date(mois.getFullYear(), mois.getMonth(), i + 1);
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <select className="input w-auto" aria-label="Équipe" value={modeleId} onChange={(e) => setModeleId(e.target.value)}><option value="">Toutes les personnes</option>{modeles.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select>
        <NavMois mois={mois} setMois={setMois} />
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={d?.personnes.length === 0} emptyText="Aucune personne.">
        {d && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50">
                  <th className="sticky left-0 z-10 bg-neutral-50 px-3 py-2 text-left">Personne</th>
                  {Array.from({ length: d.jours }, (_, i) => <th key={i} className={`min-w-[38px] px-0.5 py-2 text-center ${ymd(jourDe(i)) === today ? "bg-brand text-white" : "text-neutral-500"}`}>{i + 1}<span className="block text-[10px] font-normal">{jourDe(i).toLocaleDateString("fr-FR", { weekday: "narrow" })}</span></th>)}
                  <th className="px-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {d.equipes.map((e) => (
                  <tr key={e.nom} className="border-t border-neutral-100 bg-neutral-50/60">
                    <th className="sticky left-0 z-10 whitespace-nowrap bg-neutral-50 px-3 py-1 text-left font-semibold"><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: e.couleur }} />{e.nom}<span className="block text-[10px] font-normal text-neutral-500">affectés / prévus</span></th>
                    {e.prevus.map((p, i) => <td key={i} className={`text-center ${p && e.affectes[i] < p ? "text-amber-700" : "text-neutral-600"}`}>{p ? `${e.affectes[i]}/${p}` : ""}</td>)}
                    <td className="px-2 text-right">{e.affectes.reduce((s, x) => s + x, 0)}/{e.prevus.reduce((s, x) => s + x, 0)}</td>
                  </tr>
                ))}
                {d.personnes.map((p) => (
                  <tr key={`${p.type}:${p.id}`} className="border-t border-neutral-100">
                    <th className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-1 text-left font-semibold">{p.nom}<span className="block text-[10px] font-normal text-neutral-500">{p.fonction}</span></th>
                    {p.jours.map((j, i) => (
                      <td key={i} className="p-0.5 text-center align-top">
                        {j.indispos.map((x, k) => <span key={k} className="mb-0.5 block truncate rounded px-0.5 text-[10px] font-semibold text-white" style={{ background: x.couleur }} title={`${x.libelle} — ${x.titre}`}>{x.libelle.slice(0, 4)}</span>)}
                        {j.affectations.map((a) => <span key={a.id} className="mb-0.5 block rounded px-0.5 text-[10px] text-white" style={{ background: a.couleur }} title={`${a.libelle} ${a.debut}-${a.fin}${a.modele ? ` (${a.modele})` : ""}`}>{a.debut.slice(0, 2)}-{a.fin.slice(0, 2)}</span>)}
                      </td>
                    ))}
                    <td className="px-2 text-right font-semibold">{p.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Modèles d'équipe                                                     */
/* ------------------------------------------------------------------ */

function Modeles({ modeles, personnes }: { modeles: ReturnType<typeof useQuery<ModeleEquipe[]>>; personnes: Personne[] }) {
  const [edit, setEdit] = useState<ModeleEquipe | "new" | null>(null);
  const [appliquer, setAppliquer] = useState<ModeleEquipe | null>(null);
  return (
    <section>
      <div className="mb-3 flex justify-end"><button className="btn-primary" onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Nouveau modèle</button></div>
      <QueryState isLoading={modeles.isLoading} error={modeles.error} onRetry={() => modeles.refetch()} empty={modeles.data?.length === 0} emptyText="Aucun modèle d'équipe : créez le premier.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modeles.data?.map((m) => (
            <article key={m.id} className={`card p-5 ${m.actif ? "" : "opacity-60"}`} style={{ borderTop: `4px solid ${m.couleur}` }}>
              <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{m.nom}</h3><button className="text-neutral-400 hover:text-brand" aria-label={`Modifier ${m.nom}`} onClick={() => setEdit(m)}><Pencil className="h-4 w-4" /></button></div>
              <TexteLong texte={m.description} />
              <div className="mt-3"><ProfilHoraire modeles={[m as unknown as ModeleHoraire]} jour={jourCourant()} compact /></div>
              <ul className="mt-2 space-y-1 text-sm">{m.creneaux.map((c, i) => <li key={i}><strong>{c.debut}–{c.fin}</strong> {c.tache} <span className="text-xs text-neutral-500">· {c.effectif} pers. · {c.jours.map((j) => JL[j]).join(" ")}</span></li>)}</ul>
              <p className="mt-2 text-xs text-neutral-500">{m.membres.length ? `${m.membres.length} personne(s) rattachée(s) : ${m.membres.map((x) => personnes.find((p) => p.id === x.id)?.nom).filter(Boolean).join(", ")}` : "Ouvert à toute l'équipe"}</p>
              <button className="btn-ghost mt-3 w-full" onClick={() => setAppliquer(m)}><Wand2 className="h-4 w-4" /> Appliquer à un mois</button>
            </article>
          ))}
        </div>
      </QueryState>
      {edit && <ModeleForm m={edit === "new" ? null : edit} personnes={personnes} onClose={() => setEdit(null)} />}
      {appliquer && <Appliquer m={appliquer} onClose={() => setAppliquer(null)} />}
    </section>
  );
}

function Appliquer({ m, onClose }: { m: ModeleEquipe; onClose: () => void }) {
  const qc = useQueryClient();
  const [mois, setMois] = useState(moisDe(new Date()));
  const a = useMutation({ mutationFn: () => post<{ creees: number; dejaPlanifiees: number }>(`equipe/modeles/${m.id}/appliquer`, { mois }), onSuccess: () => qc.invalidateQueries({ queryKey: ["equipe"] }) });
  return (
    <Modal title={`Appliquer « ${m.nom} »`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p>Crée une tâche pour chaque créneau du modèle et chaque jour concerné du mois (les tâches déjà créées par ce modèle ne sont pas dupliquées).</p>
        <input type="month" className="input" aria-label="Mois" value={mois} onChange={(e) => setMois(e.target.value)} />
        {a.data && <p className="rounded-lg bg-green-50 px-3 py-2 text-green-700">{a.data.creees} tâche(s) créée(s){a.data.dejaPlanifiees ? `, ${a.data.dejaPlanifiees} déjà planifiée(s)` : ""}. Affectez les personnes dans le calendrier.</p>}
        {a.error && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-brand-dark">{(a.error as Error).message}</p>}
        <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Fermer</button><button className="btn-primary" disabled={a.isPending} onClick={() => a.mutate()}>Appliquer</button></div>
      </div>
    </Modal>
  );
}

function ModeleForm({ m, personnes, onClose }: { m: ModeleEquipe | null; personnes: Personne[]; onClose: () => void }) {
  const qc = useQueryClient();
  const { pv, pvs } = useContext(PvCtx);
  const [f, setF] = useState({ nom: m?.nom ?? "", couleur: m?.couleur ?? "#2563eb", description: m?.description ?? "", actif: m?.actif ?? true, pointVenteId: m?.pointVenteId ?? pv });
  const [membres, setMembres] = useState<{ type: Personne["type"]; id: string }[]>(m?.membres ?? []);
  const [creneaux, setCreneaux] = useState<Creneau[]>(m?.creneaux ?? [{ jours: ["LUN", "MAR", "MER", "JEU", "VEN", "SAM"], debut: "06:00", fin: "12:00", tache: "", effectif: 1 }]);
  const [besoins, setBesoins] = useState<Record<number, string>>(Object.fromEntries((m?.besoins ?? []).map((b) => [b.heure, String(b.effectif)])));
  const [err, setErr] = useState("");
  const setC = (i: number, p: Partial<Creneau>) => setCreneaux(creneaux.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const save = useMutation({
    mutationFn: () => { const b = { ...f, description: f.description || null, pointVenteId: f.pointVenteId || null, membres, creneaux: creneaux.map((c) => ({ ...c, effectif: Number(c.effectif) })), besoins: Object.entries(besoins).filter(([, v]) => Number(v) > 0).map(([h, v]) => ({ heure: Number(h), effectif: Number(v) })) }; return m ? put(`equipe/modeles/${m.id}`, b) : post("equipe/modeles", b); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["equipe"] }); onClose(); },
    onError: (e: Error) => setErr(e.message),
  });
  const suppr = useMutation({ mutationFn: () => del(`equipe/modeles/${m!.id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["equipe"] }); onClose(); } });
  const fonctions = [...new Set(personnes.map((p) => p.fonction))];
  return (
    <Modal title={m ? `Modèle — ${m.nom}` : "Nouveau modèle d'équipe"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div className="grid grid-cols-[1fr_70px] gap-2">
          <label className="text-sm">Nom de l'équipe<input className="input" required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
          <label className="text-sm">Couleur<input type="color" className="h-10 w-full rounded-lg border border-neutral-300" value={f.couleur} onChange={(e) => setF({ ...f, couleur: e.target.value })} /></label>
        </div>
        <input className="input" placeholder="Description" aria-label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        {pvs.length > 0 && (
          <label className="block text-sm">Point de vente
            <select className="input" value={f.pointVenteId} onChange={(e) => setF({ ...f, pointVenteId: e.target.value })}>
              <option value="">Tous / sans point de vente</option>
              {pvs.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
            </select>
            <span className="text-xs text-neutral-500">Les tâches créées par ce modèle sont rattachées à ce point de vente ; le personnel d'un autre point de vente n'y est pas proposé.</span>
          </label>
        )}
        <fieldset className="space-y-2 rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Créneaux (tranches horaires)</legend>
          {creneaux.map((c, i) => (
            <div key={i} className="space-y-1.5 rounded-lg bg-white p-2 ring-1 ring-neutral-200">
              <div className="flex gap-2">
                <input className="input flex-1 py-1" placeholder="Tâche" aria-label="Tâche" required value={c.tache} onChange={(e) => setC(i, { tache: e.target.value })} />
                <button type="button" className="text-neutral-400 hover:text-brand" aria-label="Retirer le créneau" onClick={() => setCreneaux(creneaux.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input type="time" className="input w-auto py-1" aria-label="Début" value={c.debut} onChange={(e) => setC(i, { debut: e.target.value })} />
                <span>→</span>
                <input type="time" className="input w-auto py-1" aria-label="Fin" value={c.fin} onChange={(e) => setC(i, { fin: e.target.value })} />
                <label className="flex items-center gap-1">Effectif<input type="number" min={1} className="input w-16 py-1" value={c.effectif} onChange={(e) => setC(i, { effectif: Number(e.target.value) })} /></label>
              </div>
              <div className="flex flex-wrap gap-1">{JOURS.map((j) => <button key={j} type="button" aria-pressed={c.jours.includes(j)} onClick={() => setC(i, { jours: c.jours.includes(j) ? c.jours.filter((x) => x !== j) : [...c.jours, j] })} className={`rounded px-2 py-0.5 text-xs font-semibold ring-1 ${c.jours.includes(j) ? "bg-ink text-white ring-ink" : "ring-neutral-200"}`}>{JL[j]}</button>)}</div>
            </div>
          ))}
          <button type="button" className="btn-ghost w-full py-1" onClick={() => setCreneaux([...creneaux, { jours: ["LUN", "MAR", "MER", "JEU", "VEN"], debut: "08:00", fin: "12:00", tache: "", effectif: 1 }])}><Plus className="h-4 w-4" /> Ajouter un créneau</button>
        </fieldset>
        <fieldset className="rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Besoin en personnes par heure</legend>
          <p className="mb-2 text-xs text-neutral-500">Effectif nécessaire à chaque heure (ex. plus de monde de 7 h à 8 h pour les premiers départs, de 14 h à 17 h l'après-midi). Les heures sous le besoin sont signalées dans la vue horaire.</p>
          <div className="grid grid-cols-6 gap-1 sm:grid-cols-9">
            {Array.from({ length: 20 }, (_, i) => i + 3).map((h) => (
              <label key={h} className="text-center text-[11px] text-neutral-500">{h}h
                <input type="number" min={0} max={500} className="input px-1 py-1 text-center" aria-label={`Besoin à ${h} h`} value={besoins[h] ?? ""} onChange={(e) => setBesoins({ ...besoins, [h]: e.target.value })} />
              </label>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <button type="button" className="font-semibold text-brand hover:underline" onClick={() => {
              // besoin = effectif prévu par les créneaux (lundi), point de départ à ajuster
              const prevu = (h: number) => creneaux.filter((c) => c.jours.includes("LUN") && Number(c.debut.slice(0, 2)) * 60 + Number(c.debut.slice(3)) < (h + 1) * 60 && Number(c.fin.slice(0, 2)) * 60 + Number(c.fin.slice(3)) > h * 60).reduce((t, c) => t + Number(c.effectif), 0);
              setBesoins(Object.fromEntries(Array.from({ length: 24 }, (_, h) => [h, String(prevu(h) || "")]).filter(([, v]) => v)));
            }}>Reprendre l'effectif des créneaux</button>
            <button type="button" className="font-semibold text-neutral-500 hover:underline" onClick={() => setBesoins({})}>Effacer</button>
          </div>
        </fieldset>
        <fieldset className="rounded-xl bg-neutral-50 p-3">
          <legend className="px-1 text-sm font-semibold">Personnes rattachées (filtre des affectations)</legend>
          <p className="mb-2 text-xs text-neutral-500">Aucune cochée : toute l'équipe peut être affectée.</p>
          <div className="max-h-56 space-y-2 overflow-y-auto">
            {fonctions.map((fn) => (
              <div key={fn}>
                <p className="text-xs font-semibold text-neutral-500">{fn}</p>
                {personnes.filter((p) => p.fonction === fn).map((p) => {
                  const on = membres.some((x) => x.type === p.type && x.id === p.id);
                  return <label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={on} onChange={() => setMembres(on ? membres.filter((x) => !(x.type === p.type && x.id === p.id)) : [...membres, { type: p.type, id: p.id }])} /> {p.nom}</label>;
                })}
              </div>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Modèle actif</label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-between gap-2">
          {m ? <button type="button" className="btn-ghost text-brand" onClick={() => window.confirm("Supprimer ce modèle ? Ses tâches déjà créées sont conservées.") && suppr.mutate()}><Trash2 className="h-4 w-4" /> Supprimer</button> : <span />}
          <div className="flex gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Personnel (partenaire, organisation)                                 */
/* ------------------------------------------------------------------ */

interface PersonnelRow { id: string; nom: string; prenom: string | null; fonction: string; telephone: string | null; email: string | null; actif: boolean; pointVenteId?: string | null; pointVente?: { id: string; nom: string } | null }

export function Personnel() {
  const qc = useQueryClient();
  const { pv, pvs } = useContext(PvCtx);
  const q = useQuery({ queryKey: ["equipe", "personnel", pv], queryFn: () => api<PersonnelRow[]>(avecPv("equipe/personnel", pv)) });
  const [f, setF] = useState({ nom: "", prenom: "", fonction: "", telephone: "", pointVenteId: pv });
  useEffect(() => setF((x) => ({ ...x, pointVenteId: pv })), [pv]);
  const affecter = useMutation({ mutationFn: ({ p, pointVenteId }: { p: PersonnelRow; pointVenteId: string }) => put(`equipe/personnel/${p.id}`, { nom: p.nom, prenom: p.prenom, fonction: p.fonction, telephone: p.telephone, email: p.email, actif: p.actif, pointVenteId: pointVenteId || null }), onSuccess: () => qc.invalidateQueries({ queryKey: ["equipe"] }), onError: (e: Error) => setErr(e.message) });
  const [err, setErr] = useState("");
  useEffect(() => setErr(""), [f]);
  const creer = useMutation({ mutationFn: () => post("equipe/personnel", { ...f, prenom: f.prenom || null, telephone: f.telephone || null, pointVenteId: f.pointVenteId || null }), onSuccess: () => { setF({ nom: "", prenom: "", fonction: "", telephone: "", pointVenteId: pv }); qc.invalidateQueries({ queryKey: ["equipe"] }); }, onError: (e: Error) => setErr(e.message) });
  const basculer = useMutation({ mutationFn: (p: PersonnelRow) => put(`equipe/personnel/${p.id}`, { nom: p.nom, prenom: p.prenom, fonction: p.fonction, telephone: p.telephone, email: p.email, pointVenteId: p.pointVenteId ?? null, actif: !p.actif }), onSuccess: () => qc.invalidateQueries({ queryKey: ["equipe"] }) });
  return (
    <section className="card">
      <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Personnel</h2>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucune personne : ajoutez votre personnel.">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Nom</th><th>Fonction</th>{pvs.length > 0 && <th>Point de vente</th>}<th>Téléphone</th><th>État</th><th /></tr></thead>
            <tbody>{q.data?.map((p) => <tr key={p.id} className={p.actif ? "" : "text-neutral-400"}><td className="font-semibold">{p.prenom ?? ""} {p.nom}</td><td>{p.fonction}</td>{pvs.length > 0 && <td><select className="input w-auto py-1 text-xs" aria-label={`Point de vente de ${p.nom}`} value={p.pointVenteId ?? ""} onChange={(e) => affecter.mutate({ p, pointVenteId: e.target.value })}><option value="">Polyvalent</option>{pvs.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></td>}<td>{p.telephone ?? "—"}</td><td>{p.actif ? "Actif" : "Inactif"}</td><td className="text-right"><button className="text-sm font-semibold text-brand hover:underline" onClick={() => basculer.mutate(p)}>{p.actif ? "Désactiver" : "Réactiver"}</button></td></tr>)}</tbody>
          </table>
        </div>
      </QueryState>
      <form className="grid gap-2 border-t border-neutral-100 p-4 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); creer.mutate(); }}>
        <input className="input" placeholder="NOM" aria-label="Nom" required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />
        <input className="input" placeholder="Prénom" aria-label="Prénom" value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} />
        <input className="input" placeholder="Fonction" aria-label="Fonction" required value={f.fonction} onChange={(e) => setF({ ...f, fonction: e.target.value })} />
        <input className="input" placeholder="Téléphone" aria-label="Téléphone" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} />
        {pvs.length > 0 && <select className="input" aria-label="Point de vente" value={f.pointVenteId} onChange={(e) => setF({ ...f, pointVenteId: e.target.value })}><option value="">Polyvalent</option>{pvs.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>}
        <button className="btn-primary" disabled={creer.isPending}><Plus className="h-4 w-4" /> Ajouter</button>
      </form>
      {err && <p role="alert" className="mx-4 mb-4 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
    </section>
  );
}
