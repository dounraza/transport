import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, MapPin, Plus, UserPlus } from "lucide-react";
import { api, post, put } from "../../api";
import { Badge, Modal, PageHeader, QueryState } from "../../components/ui";
import { ACTIVITES, TYPE_LIGNE, type Arret, type LigneType } from "../reseau/types";
import { CANAL_TXT, fmtCommission, ORG_COLOR, ORG_TYPE, type OrgType, type OrganisationResume } from "./types";

interface CoopAdmin {
  id: string;
  name: string;
  sigle: string | null;
  venteEnLigneActive: boolean;
  rattachements: { organisation: { id: string; nom: string; sigle: string | null; type: OrgType } }[];
  users: { username: string; mustChangePassword: boolean }[];
  _count: { commissions: number; lignesReseau: number };
}

/** Super admin CPP : organisations (gares, régulateurs, collectifs), coopératives et rattachements. */
export function OrganisationsAdminPage() {
  const orgs = useQuery({ queryKey: ["org", "liste"], queryFn: () => api<OrganisationResume[]>("organisations") });
  const coops = useQuery({ queryKey: ["coop-v2", "cooperatives"], queryFn: () => api<CoopAdmin[]>("coop-v2/cooperatives") });
  const [orgForm, setOrgForm] = useState<OrganisationResume | "new" | null>(null);
  const [coopForm, setCoopForm] = useState(false);
  const [ratt, setRatt] = useState<CoopAdmin | null>(null);
  const [compte, setCompte] = useState<OrganisationResume | null>(null);
  const [secret, setSecret] = useState<{ titre: string; username: string; motDePasse: string } | null>(null);

  return (
    <>
      <PageHeader
        title="Organisations et coopératives"
        subtitle="Gares, régulateurs (ATT) et collectifs : rattachement des coopératives et commissions"
        actions={
          <>
            <button className="btn-ghost" onClick={() => setCoopForm(true)}><Plus className="h-4 w-4" /> Nouvelle coopérative</button>
            <button className="btn-primary" onClick={() => setOrgForm("new")}><Plus className="h-4 w-4" /> Nouvelle organisation</button>
          </>
        }
      />

      <QueryState isLoading={orgs.isLoading} error={orgs.error} onRetry={() => orgs.refetch()} empty={orgs.data?.length === 0} emptyText="Aucune organisation.">
        <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orgs.data?.map((o) => {
            const c = o.commissions[0];
            return (
              <article key={o.id} className={`card flex flex-col p-5 ${o.actif ? "" : "opacity-60"}`}>
                <div className="mb-2 flex items-center gap-2"><Badge className={ORG_COLOR[o.type]}>{ORG_TYPE[o.type]}</Badge>{o.sigle && <span className="font-mono text-sm font-bold">{o.sigle}</span>}</div>
                <Link to={`/admin/organisations/${o.id}`} className="font-semibold hover:text-brand">{o.nom}</Link>
                {o.arret && <p className="mt-1 flex items-center gap-1 text-xs text-neutral-500"><MapPin className="h-3 w-3" /> {o.arret.nom} · {o.arret.city.name}</p>}
                <p className="mt-3 text-sm">{c ? <><strong>{fmtCommission(c)}</strong> <span className="text-neutral-500">· {c.libelle} · {CANAL_TXT[c.canal]}</span></> : <span className="text-neutral-400">Pas de commission</span>}</p>
                <p className="text-xs text-neutral-500">{o._count.rattachements} coopérative(s) · {o._count.users} compte(s)</p>
                <div className="mt-auto flex flex-wrap justify-end gap-2 pt-4">
                  <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setCompte(o)}><UserPlus className="h-3.5 w-3.5" /> Compte</button>
                  <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setOrgForm(o)}>Modifier</button>
                  <Link className="btn-primary px-3 py-1.5 text-xs" to={`/admin/organisations/${o.id}`}>Ouvrir</Link>
                </div>
              </article>
            );
          })}
        </div>
      </QueryState>

      <section className="card">
        <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Coopératives et rattachements</h2>
        <QueryState isLoading={coops.isLoading} error={coops.error} onRetry={() => coops.refetch()} empty={coops.data?.length === 0} emptyText="Aucune coopérative.">
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Coopérative</th><th>Compte</th><th>Rattachée à</th><th>Commissions CPP</th><th>Vente en ligne</th><th /></tr></thead>
              <tbody>
                {coops.data?.map((c) => (
                  <tr key={c.id}>
                    <td className="font-semibold">{c.name}{c.sigle && <span className="ml-1 text-xs text-neutral-400">({c.sigle})</span>}</td>
                    <td className="font-mono text-xs">{c.users.map((u) => u.username).join(", ") || "—"}{c.users.some((u) => u.mustChangePassword) && <span className="ml-1 font-sans text-amber-700">temporaire</span>}</td>
                    <td><div className="flex flex-wrap gap-1">{c.rattachements.length ? c.rattachements.map((r) => <Badge key={r.organisation.id} className={ORG_COLOR[r.organisation.type]}>{r.organisation.sigle ?? r.organisation.nom}</Badge>) : <span className="text-neutral-400">Aucune</span>}</div></td>
                    <td>{c._count.commissions ? `${c._count.commissions} définie(s)` : <span className="text-amber-700">À définir</span>}</td>
                    <td>{c.venteEnLigneActive ? "Active" : "—"}</td>
                    <td className="whitespace-nowrap text-right">
                      <button className="mr-3 text-sm font-semibold text-brand hover:underline" onClick={() => setRatt(c)}>Rattachements</button>
                      <Link className="mr-3 text-sm font-semibold text-brand hover:underline" to={`/cooperative?coop=${c.id}&onglet=caracteristiques`}>Modifier</Link>
                      <Link className="text-sm font-semibold text-brand hover:underline" to={`/cooperative?coop=${c.id}&onglet=commissions`}>Commissions</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>
      </section>

      {orgForm && <OrgForm org={orgForm === "new" ? null : orgForm} onClose={() => setOrgForm(null)} />}
      {coopForm && <CoopForm orgs={orgs.data ?? []} onClose={() => setCoopForm(false)} onCreated={(s) => { setCoopForm(false); setSecret(s); }} />}
      {ratt && <RattForm coop={ratt} orgs={orgs.data ?? []} onClose={() => setRatt(null)} />}
      {compte && <CompteForm org={compte} onClose={() => setCompte(null)} onCreated={(s) => { setCompte(null); setSecret(s); }} />}
      {secret && <SecretModal {...secret} onClose={() => setSecret(null)} />}
    </>
  );
}

function OrgForm({ org, onClose }: { org: OrganisationResume | null; onClose: () => void }) {
  const qc = useQueryClient();
  const arrets = useQuery({ queryKey: ["reseau", "arrets", "", ""], queryFn: () => api<Arret[]>("reseau/arrets?villeId=&search=") });
  const [f, setF] = useState({ nom: org?.nom ?? "", sigle: org?.sigle ?? "", type: org?.type ?? ("GARE" as OrgType), description: org?.description ?? "", telephone: org?.telephone ?? "", email: org?.email ?? "", arretId: org?.arretId ?? "", actif: org?.actif ?? true, maisonMereId: (org as { maisonMereId?: string | null } | null)?.maisonMereId ?? "", typesActivite: ((org as { typesActivite?: LigneType[] } | null)?.typesActivite ?? []) as LigneType[] });
  const toutes = useQuery({ queryKey: ["organisations"], queryFn: () => api<{ id: string; nom: string }[]>("organisations") });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, arretId: f.type === "GARE" ? f.arretId || null : null, maisonMereId: f.maisonMereId || null };
      return org ? put(`organisations/${org.id}`, body) : post("organisations", body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["org"] }); onClose(); },
    onError: (e) => setErr((e as Error).message),
  });
  return (
    <Modal title={org ? `Modifier ${org.nom}` : "Nouvelle organisation"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <div><label className="label" htmlFor="o-n">Nom</label><input id="o-n" className="input" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} required /></div>
          <div><label className="label" htmlFor="o-s">Sigle</label><input id="o-s" className="input font-mono uppercase" value={f.sigle} onChange={(e) => setF({ ...f, sigle: e.target.value.toUpperCase() })} /></div>
        </div>
        <div><label className="label" htmlFor="o-t">Type</label><select id="o-t" className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as OrgType })}>{Object.entries(ORG_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        {f.type === "GARE" && (
          <div>
            <label className="label" htmlFor="o-a">Gare routière</label>
            <select id="o-a" className="input" value={f.arretId} onChange={(e) => setF({ ...f, arretId: e.target.value })} required>
              <option value="">— Choisir —</option>
              {arrets.data?.filter((a) => a.type === "GARE_ROUTIERE").map((a) => <option key={a.id} value={a.id}>{a.nom} ({a.city.name})</option>)}
            </select>
          </div>
        )}
        <fieldset className="text-sm">
          <legend className="font-medium">Entité de rattachement (billetterie) pour les activités</legend>
          <div className="mt-1 flex flex-wrap gap-3">
            {ACTIVITES.filter((t) => t !== "AUTRE").map((t) => <label key={t} className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.typesActivite.includes(t)} onChange={(e) => setF({ ...f, typesActivite: e.target.checked ? [...f.typesActivite, t] : f.typesActivite.filter((x) => x !== t) })} /> {TYPE_LIGNE[t]}</label>)}
          </div>
          <p className="mt-1 text-xs text-neutral-500">Ex. la gare pour le taxi-brousse ; une entité dédiée au taxi-be. Aucune cochée : toutes.</p>
        </fieldset>
        <label className="block text-sm">Détenue par<select className="input mt-1" value={f.maisonMereId} onChange={(e) => setF({ ...f, maisonMereId: e.target.value })}><option value="">— Indépendante —</option>{toutes.data?.filter((o) => o.id !== org?.id).map((o) => <option key={o.id} value={o.id}>{o.nom}</option>)}</select></label>
        <textarea className="input" rows={2} placeholder="Description / rôle" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <input className="input" placeholder="Téléphone" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} aria-label="Téléphone" />
          <input className="input" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-label="Email" />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Active (ses commissions s'appliquent)</label>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Enregistrer</button></div>
      </form>
    </Modal>
  );
}

function OrgChoix({ orgs, value, onChange }: { orgs: OrganisationResume[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-1.5">
      {orgs.map((o) => (
        <label key={o.id} className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-brand" checked={value.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))} />
          <Badge className={ORG_COLOR[o.type]}>{ORG_TYPE[o.type]}</Badge> {o.nom}
          {o.commissions[0] && <span className="text-xs text-neutral-500">· {fmtCommission(o.commissions[0])}</span>}
        </label>
      ))}
    </div>
  );
}

function CoopForm({ orgs, onClose, onCreated }: { orgs: OrganisationResume[]; onClose: () => void; onCreated: (s: { titre: string; username: string; motDePasse: string }) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: "", sigle: "", phone: "", email: "", username: "", typesLignes: [] as LigneType[], organisationIds: [] as string[] });
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => post<{ name: string; username: string; motDePasseTemporaire: string }>("cooperatives", f),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["coop-v2"] }); qc.invalidateQueries({ queryKey: ["org"] }); onCreated({ titre: `Coopérative « ${r.name} » créée`, username: r.username, motDePasse: r.motDePasseTemporaire }); },
    onError: (e) => setErr((e as Error).message),
  });
  return (
    <Modal title="Nouvelle coopérative" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <div><label className="label" htmlFor="c-n">Nom</label><input id="c-n" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></div>
          <div><label className="label" htmlFor="c-s">Sigle</label><input id="c-s" className="input" value={f.sigle} onChange={(e) => setF({ ...f, sigle: e.target.value })} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input className="input" placeholder="Téléphone" aria-label="Téléphone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <input className="input" placeholder="Email" aria-label="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </div>
        <fieldset>
          <legend className="label">Types de lignes</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TYPE_LIGNE) as LigneType[]).map((t) => (
              <button type="button" key={t} aria-pressed={f.typesLignes.includes(t)} onClick={() => setF({ ...f, typesLignes: f.typesLignes.includes(t) ? f.typesLignes.filter((x) => x !== t) : [...f.typesLignes, t] })} className={`rounded-lg px-3 py-1 text-sm font-semibold ring-1 ${f.typesLignes.includes(t) ? "bg-ink text-white ring-ink" : "ring-neutral-200"}`}>{TYPE_LIGNE[t]}</button>
            ))}
          </div>
        </fieldset>
        <fieldset><legend className="label">Organisations de rattachement</legend><OrgChoix orgs={orgs} value={f.organisationIds} onChange={(v) => setF({ ...f, organisationIds: v })} /></fieldset>
        <div><label className="label" htmlFor="c-u">Identifiant du compte coopérative</label><input id="c-u" className="input font-mono" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase() })} placeholder="ex. coop.antsirabe" required /></div>
        <p className="text-xs text-neutral-500">Un mot de passe temporaire sera généré et affiché une seule fois ; il devra être changé à la première connexion.</p>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Créer la coopérative</button></div>
      </form>
    </Modal>
  );
}

function RattForm({ coop, orgs, onClose }: { coop: CoopAdmin; orgs: OrganisationResume[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [ids, setIds] = useState(coop.rattachements.map((r) => r.organisation.id));
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => put(`cooperatives/${coop.id}/rattachements`, { organisationIds: ids }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["coop-v2"] }); qc.invalidateQueries({ queryKey: ["org"] }); onClose(); },
    onError: (e) => setErr((e as Error).message),
  });
  return (
    <Modal title={`Rattachements — ${coop.name}`} onClose={onClose}>
      <OrgChoix orgs={orgs} value={ids} onChange={setIds} />
      <p className="mt-3 text-xs text-neutral-500">Les commissions des organisations cochées seront appliquées à la coopérative. Retirer un rattachement supprime aussi la commission spécifique de cette organisation pour la coopérative.</p>
      {err && <p role="alert" className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
      <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending} onClick={() => { setErr(""); save.mutate(); }}>Enregistrer</button></div>
    </Modal>
  );
}

function CompteForm({ org, onClose, onCreated }: { org: OrganisationResume; onClose: () => void; onCreated: (s: { titre: string; username: string; motDePasse: string }) => void }) {
  const qc = useQueryClient();
  const [username, setUsername] = useState("");
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => post<{ username: string; motDePasseTemporaire: string }>(`organisations/${org.id}/utilisateurs`, { username }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["org"] }); onCreated({ titre: `Compte créé pour ${org.nom}`, username: r.username, motDePasse: r.motDePasseTemporaire }); },
    onError: (e) => setErr((e as Error).message),
  });
  return (
    <Modal title={`Nouveau compte — ${org.nom}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); save.mutate(); }}>
        <div><label className="label" htmlFor="u-n">Identifiant</label><input id="u-n" className="input font-mono" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="ex. gare.antsirabe" required /></div>
        {err && <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Annuler</button><button className="btn-primary" disabled={save.isPending}>Créer le compte</button></div>
      </form>
    </Modal>
  );
}

/** Mot de passe temporaire : affiché une seule fois (jamais dans une alerte du navigateur). */
function SecretModal({ titre, username, motDePasse, onClose }: { titre: string; username: string; motDePasse: string; onClose: () => void }) {
  const [copie, setCopie] = useState(false);
  return (
    <Modal title={titre} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-800"><KeyRound className="h-4 w-4 shrink-0" /> Notez ce mot de passe maintenant : il ne sera plus affiché. Il devra être changé à la première connexion.</p>
        <dl className="grid grid-cols-[120px_1fr] gap-2">
          <dt className="text-neutral-500">Identifiant</dt><dd className="font-mono font-semibold">{username}</dd>
          <dt className="text-neutral-500">Mot de passe</dt><dd className="font-mono text-lg font-bold tracking-wider">{motDePasse}</dd>
        </dl>
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(`${username} / ${motDePasse}`).then(() => setCopie(true), () => setCopie(false))}><Copy className="h-4 w-4" /> {copie ? "Copié" : "Copier"}</button>
          <button className="btn-primary" onClick={onClose}>J'ai noté</button>
        </div>
      </div>
    </Modal>
  );
}
