import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Globe } from "lucide-react";
import { api, post } from "../../../api";
import { useAuth } from "../../../auth";
import { Badge, QueryState } from "../../../components/ui";
import { Section } from "../../vehiculesV2/tabs/shared";
import { TYPE_LIGNE, type LigneReseau } from "../../reseau/types";
import type { Conditions, ProfilV2 } from "../types";

export function OngletVenteEnLigne({ p, qs }: { p: ProfilV2; qs: string }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const isCoop = user?.role === "COOPERATIVE";
  const qc = useQueryClient();
  const cond = useQuery({ queryKey: ["coop-v2", "conditions"], queryFn: () => api<Conditions | null>("coop-v2/conditions") });
  const lignes = useQuery({ queryKey: ["reseau", "lignes", "", qs], queryFn: () => api<(LigneReseau & { publication: { produitsPublies: number; publieLe: string | null; modifieDepuis: boolean } })[]>(`reseau/lignes${qs}`) });
  const [accepte, setAccepte] = useState(false);
  const [err, setErr] = useState("");
  const v = p.venteEnLigne;

  const toggle = useMutation({
    mutationFn: (activer: boolean) => post(`coop-v2/vente-en-ligne`, { activer, accepte, version: cond.data?.version }),
    onSuccess: () => {
      setErr("");
      qc.invalidateQueries({ queryKey: ["coop-v2"] });
      qc.invalidateQueries({ queryKey: ["reseau"] });
    },
    onError: (e) => setErr((e as Error).message),
  });

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
      <Section title={cond.data ? `${cond.data.titre} — version ${cond.data.version}` : "Conditions de vente en ligne"} actions={isAdmin && <NouvelleVersion />}>
        <QueryState isLoading={cond.isLoading} error={cond.error} onRetry={() => cond.refetch()} empty={!cond.data} emptyText="CPP n'a pas encore publié les conditions de vente en ligne.">
          {cond.data && (
            <>
              <div className="max-h-80 overflow-y-auto whitespace-pre-line rounded-lg bg-neutral-50 p-4 text-sm leading-relaxed">{cond.data.contenu}</div>
              <p className="mt-2 text-xs text-neutral-500">Publiée le {new Date(cond.data.publieLe).toLocaleDateString("fr-FR")}{cond.data.publiePar ? ` par ${cond.data.publiePar}` : ""}.</p>
            </>
          )}
        </QueryState>
      </Section>

      <div className="space-y-4">
        <Section title="Activation">
          {v.active ? (
            <div className="space-y-3">
              <p className="flex items-center gap-2 font-semibold text-green-700"><CheckCircle2 className="h-5 w-5" /> Vente en ligne active</p>
              <p className="text-sm text-neutral-600">Conditions version {v.versionAcceptee} acceptées le {v.accepteeLe ? new Date(v.accepteeLe).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "—"}{v.accepteePar ? ` par ${v.accepteePar}` : ""}.</p>
              {!v.aJour && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Une nouvelle version des conditions (v{v.versionCourante}) doit être acceptée pour publier de nouveaux tarifs.</p>}
              {isCoop && <button className="btn-ghost w-full" disabled={toggle.isPending} onClick={() => window.confirm("Désactiver la vente en ligne ? Tous vos produits CPP PAY seront retirés.") && toggle.mutate(false)}>Désactiver la vente en ligne</button>}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-neutral-600">Pour vendre vos lignes en ligne et dans le réseau CPP, acceptez les conditions puis activez la vente.</p>
              {isCoop ? (
                <>
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={accepte} onChange={(e) => setAccepte(e.target.checked)} disabled={!cond.data} />
                    J'ai lu et j'accepte les conditions de vente en ligne{cond.data ? ` (version ${cond.data.version})` : ""} au nom de la coopérative.
                  </label>
                  <button className="btn-primary w-full" disabled={!accepte || toggle.isPending} onClick={() => toggle.mutate(true)}><Globe className="h-4 w-4" /> Activer la vente en ligne</button>
                </>
              ) : (
                <p className="text-sm text-neutral-500">Seule la coopérative peut accepter les conditions et activer la vente en ligne.</p>
              )}
            </div>
          )}
          {err && <p role="alert" className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{err}</p>}
        </Section>

        <Section title="Lignes en vente en ligne">
          <QueryState isLoading={lignes.isLoading} error={lignes.error} onRetry={() => lignes.refetch()} empty={lignes.data?.length === 0} emptyText="Aucune ligne dans le réseau.">
            <ul className="divide-y divide-neutral-100">
              {lignes.data?.map((l) => (
                <li key={l.id} className="flex items-center gap-2 py-2 text-sm">
                  <span className="rounded px-1.5 py-0.5 font-mono text-[11px] font-bold text-white" style={{ background: l.couleur }}>{l.code}</span>
                  <span className="min-w-0 flex-1 truncate">{TYPE_LIGNE[l.type]}</span>
                  {l.venteEnLigne ? (
                    <Badge className="bg-green-50 text-green-700 ring-green-600/20">{l.publication.produitsPublies} produit{l.publication.produitsPublies > 1 ? "s" : ""}</Badge>
                  ) : (
                    <Badge className="bg-neutral-100 text-neutral-500 ring-neutral-300">Hors ligne</Badge>
                  )}
                  {l.publication.modifieDepuis && <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20">À republier</Badge>}
                  <Link className="font-semibold text-brand hover:underline" to={`/reseau/lignes/${l.id}`}>Gérer</Link>
                </li>
              ))}
            </ul>
          </QueryState>
        </Section>
      </div>
    </div>
  );
}

function NouvelleVersion() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ titre: "Conditions de vente en ligne CPP PAY", contenu: "" });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => post("coop-v2/conditions", f),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["coop-v2"] });
      setOpen(false);
    },
    onError: (e) => setErr((e as Error).message),
  });
  if (!open) return <button className="btn-ghost" onClick={() => setOpen(true)}>Publier une nouvelle version</button>;
  return (
    <form className="w-full space-y-2" onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }}>
      <input className="input" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} aria-label="Titre" />
      <textarea className="input" rows={6} placeholder="Texte des conditions" value={f.contenu} onChange={(e) => setF({ ...f, contenu: e.target.value })} aria-label="Contenu" />
      <p className="text-xs text-amber-700">Les coopératives devront accepter cette nouvelle version pour publier de nouveaux tarifs.</p>
      {err && <p role="alert" className="text-sm text-brand-dark">{err}</p>}
      <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Annuler</button><button className="btn-primary" disabled={m.isPending}>Publier</button></div>
    </form>
  );
}
