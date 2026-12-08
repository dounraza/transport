import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Pencil, Plus, Users, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { Modal, PageHeader, QueryState } from "../../components/ui";

interface Personne { type: string; id: string; nom: string; fonction: string }
interface Modele { id: string; nom: string; couleur: string; description?: string | null; membres: { type: string; id: string }[]; creneaux?: { jours: string[]; debut: string; fin: string; tache: string; effectif: number }[]; besoins?: { heure: number; effectif: number }[]; actif?: boolean; pointVente?: { nom: string } | null }
interface Tache { id: string; date: string; debut: string; fin: string; libelle: string; effectif: number; modele: { nom: string; couleur: string } | null; affectations: { nom: string }[] }

const pad = (n: number) => String(n).padStart(2, "0");
const limites = (mois: string) => { const [annee, m] = mois.split("-").map(Number); const dernier = new Date(annee, m, 0); return { du: `${mois}-01`, au: `${annee}-${pad(m)}-${pad(dernier.getDate())}` }; };
const nomDate = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

export function EquipeListesPage() {
  const { user } = useAuth();
  const [mois, setMois] = useState(() => new Date().toISOString().slice(0, 7));
  const [vue, setVue] = useState<"taches" | "personnes">("taches");
  const [cible, setCible] = useState("");
  const [edit, setEdit] = useState<Modele | "new" | null>(null);
  const [ajoutPersonnel, setAjoutPersonnel] = useState(false);
  const admin = user?.role === "ADMIN";
  const scope = admin ? cible : user?.cooperativeId ? `cooperativeId=${encodeURIComponent(user.cooperativeId)}` : user?.organisationId ? `organisationId=${encodeURIComponent(user.organisationId)}` : "";
  const url = (path: string) => `${path}${path.includes("?") ? "&" : "?"}${scope}`;
  const personnes = useQuery({ queryKey: ["equipe-listes", "personnes", scope], queryFn: () => api<Personne[]>(url("equipe/personnes")), enabled: !!scope });
  const modeles = useQuery({ queryKey: ["equipe-listes", "modeles", scope], queryFn: () => api<Modele[]>(url("equipe/modeles")), enabled: !!scope });
  const bornes = limites(mois);
  const taches = useQuery({ queryKey: ["equipe-listes", "taches", mois, scope], queryFn: () => api<Tache[]>(url(`equipe/taches?du=${bornes.du}&au=${bornes.au}`)), enabled: !!scope });
  const personnesParId = useMemo(() => new Map((personnes.data ?? []).map((p) => [`${p.type}:${p.id}`, p])), [personnes.data]);
  const qc = useQueryClient();
  const refresh = () => { qc.invalidateQueries({ queryKey: ["equipe-listes"] }); setEdit(null); setVue("personnes"); };
  return <>
    <PageHeader title="Listes des equipes" subtitle="Taches planifiees et personnes rattachees a chaque equipe" actions={<button className="btn-primary" disabled={!scope} onClick={() => setEdit("new")}><Plus className="h-4 w-4" /> Nouvelle equipe</button>} />
    {admin && <CibleAdmin value={cible} onChange={setCible} />}
    {!scope && <p className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">Selectionnez une cooperative ou une organisation pour afficher et gerer son equipe.</p>}
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex rounded-lg bg-neutral-100 p-1"><button className={`rounded-md px-3 py-1.5 text-sm font-semibold ${vue === "taches" ? "bg-white shadow-sm" : "text-neutral-500"}`} onClick={() => setVue("taches")}><ClipboardList className="mr-1 inline h-4 w-4" />Taches</button><button className={`rounded-md px-3 py-1.5 text-sm font-semibold ${vue === "personnes" ? "bg-white shadow-sm" : "text-neutral-500"}`} onClick={() => setVue("personnes")}><Users className="mr-1 inline h-4 w-4" />Personnes par equipe</button></div>
      {vue === "taches" && <div className="flex items-center gap-2"><button className="btn-ghost px-2" aria-label="Mois precedent" onClick={() => changerMois(mois, -1, setMois)}><ChevronLeft className="h-4 w-4" /></button><span className="min-w-[130px] text-center text-sm font-semibold capitalize">{new Date(`${mois}-15T12:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</span><button className="btn-ghost px-2" aria-label="Mois suivant" onClick={() => changerMois(mois, 1, setMois)}><ChevronRight className="h-4 w-4" /></button></div>}
    </div>
    {vue === "taches" ? <Taches taches={taches} /> : <PersonnesParEquipe modeles={modeles} personnesParId={personnesParId} onEdit={setEdit} onAddPersonnel={scope.startsWith("organisationId=") ? () => setAjoutPersonnel(true) : undefined} />}
    {edit && <EquipeForm modele={edit === "new" ? null : edit} personnes={personnes.data ?? []} scope={scope} onDone={refresh} onClose={() => setEdit(null)} />}
    {ajoutPersonnel && <PersonnelForm scope={scope} onDone={() => { setAjoutPersonnel(false); refresh(); }} onClose={() => setAjoutPersonnel(false)} />}
  </>;
}

interface CibleItem { id: string; nom?: string; name?: string; type?: string }
function CibleAdmin({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const orgs = useQuery({ queryKey: ["equipe-listes", "admin-orgs"], queryFn: () => api<CibleItem[]>("organisations") });
  const coops = useQuery({ queryKey: ["equipe-listes", "admin-coops"], queryFn: () => api<CibleItem[]>("coop-v2/cooperatives") });
  return <div className="mb-4 grid gap-3 rounded-xl bg-neutral-50 p-4 md:grid-cols-2"><label className="text-sm font-semibold">Cooperative<select className="input mt-1" value={value.startsWith("cooperativeId=") ? value.slice(14) : ""} onChange={(e) => onChange(e.target.value ? `cooperativeId=${e.target.value}` : "")}><option value="">-- Choisir --</option>{coops.data?.map((c) => <option key={c.id} value={c.id}>{c.name ?? c.nom}</option>)}</select></label><label className="text-sm font-semibold">Gare / organisation<select className="input mt-1" value={value.startsWith("organisationId=") ? value.slice(15) : ""} onChange={(e) => onChange(e.target.value ? `organisationId=${e.target.value}` : "")}><option value="">-- Choisir --</option>{orgs.data?.filter((o) => !o.type || o.type === "GARE").map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}</select></label></div>;
}

function changerMois(mois: string, delta: number, setMois: (value: string) => void) { const [annee, m] = mois.split("-").map(Number); const d = new Date(annee, m - 1 + delta, 1); setMois(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`); }

function Taches({ taches }: { taches: ReturnType<typeof useQuery<Tache[]>> }) {
  return <section className="card"><div className="border-b border-neutral-100 px-5 py-3 font-semibold">Liste des taches</div><QueryState isLoading={taches.isLoading} error={taches.error} onRetry={() => taches.refetch()} empty={taches.data?.length === 0} emptyText="Aucune tache pour ce mois."><div className="overflow-x-auto"><table className="table-base"><thead><tr><th>Date</th><th>Tache</th><th>Equipe</th><th>Personnes affectees</th><th>Effectif</th></tr></thead><tbody>{taches.data?.map((t) => <tr key={t.id}><td className="whitespace-nowrap"><CalendarDays className="mr-1 inline h-4 w-4 text-neutral-400" />{nomDate(t.date)}</td><td><strong>{t.libelle}</strong><div className="text-xs text-neutral-500">{t.debut} - {t.fin}</div></td><td>{t.modele ? <span className="font-semibold" style={{ color: t.modele.couleur }}>{t.modele.nom}</span> : "Tache ponctuelle"}</td><td>{t.affectations.length ? t.affectations.map((a) => a.nom).join(", ") : <span className="text-amber-700">Non affectee</span>}</td><td>{t.affectations.length}/{t.effectif}</td></tr>)}</tbody></table></div></QueryState></section>;
}

function PersonnesParEquipe({ modeles, personnesParId, onEdit, onAddPersonnel }: { modeles: ReturnType<typeof useQuery<Modele[]>>; personnesParId: Map<string, Personne>; onEdit: (modele: Modele) => void; onAddPersonnel?: () => void }) {
  return <section><QueryState isLoading={modeles.isLoading} error={modeles.error} onRetry={() => modeles.refetch()} empty={modeles.data?.length === 0} emptyText="Aucune equipe configuree."><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{modeles.data?.map((m) => <article key={m.id} className="card p-5" style={{ borderTop: `4px solid ${m.couleur}` }}><div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{m.nom}</h2><button className="text-neutral-400 hover:text-brand" aria-label={`Modifier ${m.nom}`} onClick={() => onEdit(m)}><Pencil className="h-4 w-4" /></button></div>{m.pointVente && <p className="text-xs text-neutral-500">{m.pointVente.nom}</p>}<p className="mt-3 text-xs font-semibold uppercase tracking-wide text-neutral-500">{m.membres.length} personne(s)</p>{m.membres.length ? <ul className="mt-2 space-y-1">{m.membres.map((x) => { const p = personnesParId.get(`${x.type}:${x.id}`); return <li key={`${x.type}:${x.id}`} className="rounded-lg bg-neutral-50 px-3 py-2 text-sm"><strong>{p?.nom ?? "Personne introuvable"}</strong>{p?.fonction && <span className="ml-2 text-xs text-neutral-500">{p.fonction}</span>}</li>; })}</ul> : <><p className="mt-2 text-sm text-neutral-500">Aucune personne disponible.</p>{onAddPersonnel && <button className="btn-primary mt-3 w-full py-1.5" onClick={onAddPersonnel}><Plus className="h-4 w-4" /> Ajouter une personne</button>}</>}</article>)}</div></QueryState></section>;
}

function EquipeForm({ modele, personnes, scope, onDone, onClose }: { modele: Modele | null; personnes: Personne[]; scope: string; onDone: () => void; onClose: () => void }) {
  const [nom, setNom] = useState(modele?.nom ?? "");
  const [couleur, setCouleur] = useState(modele?.couleur ?? "#2563eb");
  const [membres, setMembres] = useState(modele?.membres ?? []);
  const save = useMutation({ mutationFn: () => { const creneaux = modele?.creneaux?.length ? modele.creneaux : [{ jours: ["LUN", "MAR", "MER", "JEU", "VEN"], debut: "08:00", fin: "17:00", tache: "Tache d'equipe", effectif: 1 }]; const body = { nom, couleur, description: modele?.description ?? null, membres, creneaux, besoins: modele?.besoins ?? [], actif: modele?.actif ?? true }; return modele ? put(`equipe/modeles/${modele.id}?${scope}`, body) : post(`equipe/modeles?${scope}`, body); }, onSuccess: onDone });
  const toggle = (p: Personne) => setMembres((old) => old.some((x) => x.type === p.type && x.id === p.id) ? old.filter((x) => !(x.type === p.type && x.id === p.id)) : [...old, { type: p.type, id: p.id }]);
  return <Modal title={modele ? `Modifier l'equipe ${modele.nom}` : "Nouvelle equipe"} onClose={onClose}><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}><label className="block text-sm font-semibold">Nom de l'equipe<input className="input mt-1" required value={nom} onChange={(e) => setNom(e.target.value)} /></label><label className="block text-sm font-semibold">Couleur<input type="color" className="mt-1 h-10 w-full rounded-lg border border-neutral-300" value={couleur} onChange={(e) => setCouleur(e.target.value)} /></label><fieldset className="max-h-64 space-y-1 overflow-y-auto rounded-lg bg-neutral-50 p-3"><legend className="px-1 text-sm font-semibold">Personnes rattachees</legend>{personnes.map((p) => <label key={`${p.type}:${p.id}`} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={membres.some((x) => x.type === p.type && x.id === p.id)} onChange={() => toggle(p)} />{p.nom}<span className="text-xs text-neutral-500">{p.fonction}</span></label>)}{!personnes.length && <p className="text-sm text-neutral-500">Aucune personne disponible.</p>}</fieldset>{save.error && <p className="text-sm text-red-700">{(save.error as Error).message}</p>}<div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}><X className="h-4 w-4" /> Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div></form></Modal>;
}

function PersonnelForm({ scope, onDone, onClose }: { scope: string; onDone: () => void; onClose: () => void }) {
  const [f, setF] = useState({ nom: "", prenom: "", fonction: "" });
  const save = useMutation({ mutationFn: () => post(`equipe/personnel?${scope}`, { ...f, prenom: f.prenom || null }), onSuccess: onDone });
  return <Modal title="Ajouter une personne a l'organisation" onClose={onClose}><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}><label className="block text-sm font-semibold">Nom<input className="input mt-1" required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label><label className="block text-sm font-semibold">Prenom<input className="input mt-1" value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} /></label><label className="block text-sm font-semibold">Fonction<input className="input mt-1" required value={f.fonction} onChange={(e) => setF({ ...f, fonction: e.target.value })} /></label>{save.error && <p className="text-sm text-red-700">{(save.error as Error).message}</p>}<div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Ajouter</button></div></form></Modal>;
}
