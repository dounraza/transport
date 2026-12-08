import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CreditCard, Phone, Plus, ScanLine, Search } from "lucide-react";
import { api, post } from "../../api";
import { Modal, QueryState, useDebounced } from "../../components/ui";
import { EpassBadge } from "./EpassCard";
import { MembreForm } from "./MembreForm";
import { Avatar, StatutMembre } from "./MembresPage";
import { BadgerModal } from "./Badgeage";
import { nomComplet, type MembreResume } from "./types";

type Ligne = MembreResume & { equipe?: string | null; matricule?: string | null };

/**
 * Personnel d'un partenaire ou d'une organisation (Membres → Personnel), par équipe : fiche salarié
 * (détail, pièces jointes, agenda), carte CPP EPASS, badgeage. Recherche et filtre d'équipe côté serveur.
 */
export function PersonnelListe() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [texte, setTexte] = useState("");
  const recherche = useDebounced(texte);
  const [equipe, setEquipe] = useState("");
  const tous = useQuery({ queryKey: ["membres", "personnel", "", ""], queryFn: () => api<Ligne[]>("membres/personnel") });
  const equipesCreees = useQuery({ queryKey: ["equipe", "modeles", "personnel-form"], queryFn: () => api<{ nom: string }[]>("equipe/modeles") });
  const q = useQuery({
    queryKey: ["membres", "personnel", recherche, equipe],
    queryFn: () => api<Ligne[]>(`membres/personnel?${new URLSearchParams({ ...(recherche ? { search: recherche } : {}), ...(equipe ? { fonction: equipe } : {}) })}`),
    placeholderData: (p) => p,
  });
  const equipes = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of tous.data ?? []) m.set(p.equipe ?? "", (m.get(p.equipe ?? "") ?? 0) + 1);
    return [...m.entries()].sort(([a], [b]) => (a ? a.localeCompare(b, "fr") : 1));
  }, [tous.data]);
  const equipesDisponibles = useMemo(() => [...new Set([...(equipesCreees.data ?? []).map((e) => e.nom), ...equipes.map(([e]) => e).filter(Boolean)])].sort((a, b) => a.localeCompare(b, "fr")), [equipesCreees.data, equipes]);
  const groupes = useMemo(() => {
    const m = new Map<string, Ligne[]>();
    for (const p of q.data ?? []) m.set(p.equipe ?? "Sans équipe", [...(m.get(p.equipe ?? "Sans équipe") ?? []), p]);
    return [...m.entries()].sort(([a], [b]) => (a === "Sans équipe" ? 1 : b === "Sans équipe" ? -1 : a.localeCompare(b, "fr")));
  }, [q.data]);
  const [ajout, setAjout] = useState(false);
  const [badger, setBadger] = useState(false);
  const [info, setInfo] = useState("");
  const sansCarte = (tous.data ?? []).filter((p) => p.actif && !p.epass);
  const emettre = useMutation({
    mutationFn: async () => { let n = 0; for (const p of sansCarte) { await post("epass", { titulaireType: "PERSONNEL", titulaireId: p.id }); n++; } return n; },
    onSuccess: (n) => { setInfo(`${n} carte(s) CPP EPASS émise(s).`); qc.invalidateQueries({ queryKey: ["membres"] }); },
    onError: (e: Error) => setInfo(e.message),
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" aria-hidden />
          <input className="input pl-9" placeholder="Nom, matricule ou fonction" aria-label="Rechercher une personne" value={texte} onChange={(e) => setTexte(e.target.value)} />
        </label>
        <button className="btn-ghost" onClick={() => setBadger(true)}><ScanLine className="h-4 w-4" /> Badger / vérifier une carte</button>
        {sansCarte.length > 0 && <button className="btn-ghost" disabled={emettre.isPending} onClick={() => window.confirm(`Émettre une carte CPP EPASS pour ${sansCarte.length} personne(s) sans carte ?`) && emettre.mutate()}><CreditCard className="h-4 w-4" /> Cartes manquantes ({sansCarte.length})</button>}
        <button className="btn-primary" onClick={() => setAjout(true)}><Plus className="h-4 w-4" /> Ajouter une personne</button>
      </div>
      {equipes.length > 1 && (
        <div role="tablist" aria-label="Équipes" className="flex flex-wrap gap-2">
          <button role="tab" aria-selected={!equipe} onClick={() => setEquipe("")} className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${!equipe ? "bg-brand text-white ring-brand" : "bg-white text-neutral-600 ring-neutral-300"}`}>Toutes ({tous.data?.length ?? 0})</button>
          {equipes.map(([e, n]) => <button key={e || "_"} role="tab" aria-selected={equipe === (e || "__aucune__")} onClick={() => setEquipe(e || "__aucune__")} className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${equipe === (e || "__aucune__") ? "bg-brand text-white ring-brand" : "bg-white text-neutral-600 ring-neutral-300"}`}>{e || "Sans équipe"} ({n})</button>)}
        </div>
      )}
      {info && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{info}</p>}
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText={recherche || equipe ? "Aucune personne pour ce filtre." : "Aucun personnel : ajoutez la première personne."}>
        <div className="space-y-5">
          {groupes.map(([g, ps]) => (
            <section key={g}>
              <h3 className="mb-2 text-sm font-semibold text-neutral-700">{g} <span className="font-normal text-neutral-400">· {ps.length} personne(s){ps.some((p) => !p.epass) ? ` · ${ps.filter((p) => !p.epass).length} sans carte` : ""}</span></h3>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {ps.map((p) => (
                  <Link key={p.id} to={`/membres/personnel/${p.id}`} className={`card flex items-start gap-3 p-4 hover:ring-brand/40 ${p.actif ? "" : "opacity-60"}`}>
                    <Avatar m={p} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{nomComplet(p)}</p>
                      <p className="truncate text-sm text-neutral-600">{p.fonction}{p.matricule ? ` · ${p.matricule}` : ""}</p>
                      {p.telephone && <p className="flex items-center gap-1 text-xs text-neutral-500"><Phone className="h-3 w-3" aria-hidden /> {p.telephone}</p>}
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        <EpassBadge c={p.epass} />
                        {!p.actif && <StatutMembre s="INACTIF" />}
                        {p.documentsAlertes > 0 && <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700"><AlertTriangle className="h-3 w-3" aria-hidden /> {p.documentsAlertes} pièce(s) à fournir</span>}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </QueryState>
      {ajout && (
        <Modal title="Ajouter une personne" onClose={() => setAjout(false)}>
          <MembreForm type="personnel" equipes={equipesDisponibles} onDone={(id) => { qc.invalidateQueries({ queryKey: ["membres"] }); qc.invalidateQueries({ queryKey: ["equipe"] }); navigate(`/membres/personnel/${id}`); }} />
        </Modal>
      )}
      {badger && <BadgerModal onClose={() => setBadger(false)} />}
    </div>
  );
}
