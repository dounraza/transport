import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { api, post, put } from "../../../api";
import { useAuth } from "../../../auth";
import { Badge, Modal, QueryState } from "../../../components/ui";
import { Section } from "../../vehiculesV2/tabs/shared";

interface Compte {
  id: string;
  username: string;
  displayName: string | null;
  role: "COOPERATIVE" | "AGENT";
  actif: boolean;
  mustChangePassword: boolean;
  derniereConnexion: string | null;
  createdAt: string;
}
interface Securite {
  mdpLongueurMin: number;
  sessionHeures: number;
  comptes: Compte[];
  moi: string;
}
const ROLE: Record<Compte["role"], string> = { COOPERATIVE: "Gestionnaire", AGENT: "Agent (guichet)" };

export function OngletSecurite({ qs, coopId }: { qs: string; coopId: string }) {
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["coop-v2", "securite", coopId], queryFn: () => api<Securite>(`coop-v2/securite${qs}`), enabled: canEdit });
  const [pol, setPol] = useState({ mdpLongueurMin: 8, sessionHeures: 12 });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [secret, setSecret] = useState<{ username: string; motDePasseTemporaire: string } | null>(null);
  const [nouveau, setNouveau] = useState({ username: "", displayName: "", role: "AGENT" as Compte["role"] });
  useEffect(() => {
    if (q.data) setPol({ mdpLongueurMin: q.data.mdpLongueurMin, sessionHeures: q.data.sessionHeures });
  }, [q.data]);
  const refresh = () => qc.invalidateQueries({ queryKey: ["coop-v2", "securite"] });
  const err = (e: Error) => setMsg({ ok: false, text: e.message });
  const savePol = useMutation({ mutationFn: () => put(`coop-v2/securite${qs}`, pol), onSuccess: () => { refresh(); setMsg({ ok: true, text: "Politique de sécurité enregistrée." }); }, onError: err });
  const creer = useMutation({
    mutationFn: () => post<Compte & { motDePasseTemporaire: string }>(`coop-v2/securite/comptes${qs}`, nouveau),
    onSuccess: (r) => { refresh(); setSecret(r); setNouveau({ username: "", displayName: "", role: "AGENT" }); setMsg(null); },
    onError: err,
  });
  const maj = useMutation({ mutationFn: ({ id, d }: { id: string; d: Partial<Compte> }) => put(`coop-v2/securite/comptes/${id}${qs}`, d), onSuccess: () => { refresh(); setMsg(null); }, onError: err });
  const reinit = useMutation({ mutationFn: (id: string) => post<{ username: string; motDePasseTemporaire: string }>(`coop-v2/securite/comptes/${id}/reinitialiser${qs}`, {}), onSuccess: setSecret, onError: err });

  if (!canEdit) return <p className="card p-6 text-sm text-neutral-500">Réservé aux gestionnaires de la coopérative.</p>;
  return (
    <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()}>
      {q.data && (
        <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
          <Section title="Politique de sécurité">
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); savePol.mutate(); }}>
              <label className="block text-sm">Longueur minimale des mots de passe
                <input type="number" min={8} max={32} className="input mt-1" value={pol.mdpLongueurMin} onChange={(e) => setPol({ ...pol, mdpLongueurMin: Number(e.target.value) })} />
                <span className="text-xs text-neutral-500">À partir de 10 caractères, lettres et chiffres sont exigés.</span>
              </label>
              <label className="block text-sm">Durée d'une session (heures)
                <input type="number" min={1} max={72} className="input mt-1" value={pol.sessionHeures} onChange={(e) => setPol({ ...pol, sessionHeures: Number(e.target.value) })} />
                <span className="text-xs text-neutral-500">Au-delà, l'utilisateur doit se reconnecter.</span>
              </label>
              <button className="btn-primary w-full" disabled={savePol.isPending}><ShieldCheck className="h-4 w-4" /> Enregistrer</button>
            </form>
            <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-neutral-500">
              <li>Tout compte créé ou réinitialisé reçoit un mot de passe temporaire à changer à la première connexion.</li>
              <li>Un compte désactivé ne peut plus se connecter.</li>
              <li>La coopérative garde toujours au moins un gestionnaire actif.</li>
            </ul>
          </Section>
          <Section title="Comptes de la coopérative">
            <div className="-mx-5 overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Compte</th><th>Rôle</th><th>Dernière connexion</th><th>État</th><th /></tr></thead>
                <tbody>
                  {q.data.comptes.map((c) => (
                    <tr key={c.id} className={c.actif ? "" : "text-neutral-400"}>
                      <td><p className="font-semibold">{c.displayName ?? c.username}{c.id === q.data.moi && <span className="ml-1 text-xs font-normal text-neutral-500">(vous)</span>}</p><p className="font-mono text-xs text-neutral-500">{c.username}</p></td>
                      <td>
                        <select className="input w-auto py-1" aria-label={`Rôle de ${c.username}`} value={c.role} disabled={c.id === q.data.moi} onChange={(e) => maj.mutate({ id: c.id, d: { role: e.target.value as Compte["role"] } })}>
                          {Object.entries(ROLE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                        </select>
                      </td>
                      <td className="text-sm">{c.derniereConnexion ? new Date(c.derniereConnexion).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "Jamais"}</td>
                      <td>
                        {c.actif ? <Badge className="bg-green-50 text-green-700 ring-green-600/20">Actif</Badge> : <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Désactivé</Badge>}
                        {c.mustChangePassword && <span className="ml-1 text-xs text-amber-700">mdp temporaire</span>}
                      </td>
                      <td className="whitespace-nowrap text-right text-sm">
                        {c.id !== q.data.moi && <button className="font-semibold text-brand hover:underline" onClick={() => maj.mutate({ id: c.id, d: { actif: !c.actif } })}>{c.actif ? "Désactiver" : "Réactiver"}</button>}
                        <button className="ml-3 font-semibold text-brand hover:underline" onClick={() => window.confirm(`Réinitialiser le mot de passe de ${c.username} ?`) && reinit.mutate(c.id)}>Réinitialiser</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]" onSubmit={(e) => { e.preventDefault(); creer.mutate(); }}>
              <input className="input font-mono" placeholder="identifiant" aria-label="Identifiant" value={nouveau.username} onChange={(e) => setNouveau({ ...nouveau, username: e.target.value.toLowerCase() })} required />
              <input className="input" placeholder="Nom affiché" aria-label="Nom affiché" value={nouveau.displayName} onChange={(e) => setNouveau({ ...nouveau, displayName: e.target.value })} required />
              <select className="input" aria-label="Rôle" value={nouveau.role} onChange={(e) => setNouveau({ ...nouveau, role: e.target.value as Compte["role"] })}>{Object.entries(ROLE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <button className="btn-primary" disabled={creer.isPending}><UserPlus className="h-4 w-4" /> Créer</button>
            </form>
            {msg && <p role="alert" className={`mt-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-brand-soft text-brand-dark"}`}>{msg.text}</p>}
          </Section>
          {secret && <MotDePasse s={secret} onClose={() => setSecret(null)} />}
        </div>
      )}
    </QueryState>
  );
}

function MotDePasse({ s, onClose }: { s: { username: string; motDePasseTemporaire: string }; onClose: () => void }) {
  const [copie, setCopie] = useState(false);
  return (
    <Modal title="Mot de passe temporaire" onClose={onClose}>
      <p className="mb-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800"><KeyRound className="h-4 w-4" /> Transmettez-le à l'utilisateur : il ne sera plus affiché et devra être changé à la première connexion.</p>
      <p className="font-mono">{s.username} / <strong className="text-lg tracking-wider">{s.motDePasseTemporaire}</strong></p>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(`${s.username} / ${s.motDePasseTemporaire}`).then(() => setCopie(true), () => setCopie(false))}><Copy className="h-4 w-4" /> {copie ? "Copié" : "Copier"}</button>
        <button className="btn-primary" onClick={onClose}>J'ai noté</button>
      </div>
    </Modal>
  );
}
