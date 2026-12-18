import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Phone, Trash2, UserRound } from "lucide-react";
import { api, del, post, type Chauffeur, type Paged } from "../../../api";
import { fmtDate, ROLE_LABEL, type Fiche } from "../types";
import { ErrorMsg, Section, useRefreshVehicule } from "./shared";

export function OngletEquipe({ f, canEdit }: { f: Fiche; canEdit: boolean }) {
  const refresh = useRefreshVehicule(f.id);
  const [role, setRole] = useState<"TITULAIRE" | "SUPPLEANT" | "AIDE">(f.equipe.some((e) => e.role === "TITULAIRE") ? "SUPPLEANT" : "TITULAIRE");
  const [chauffeurId, setChauffeurId] = useState("");
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [err, setErr] = useState("");
  const chauffeurs = useQuery({
    queryKey: ["chauffeurs", f.cooperative.id, 1, 100],
    queryFn: () => api<Paged<Chauffeur>>(`chauffeurs?cooperativeId=${encodeURIComponent(f.cooperative.id)}&page=1&pageSize=100`),
    enabled: canEdit && Boolean(f.cooperative.id),
  });

  const add = useMutation({
    mutationFn: () => post(`v2/vehicules/${f.id}/equipe`, role === "AIDE" ? { role, nom, telephone: telephone || null } : { role, chauffeurId }),
    onSuccess: () => {
      setChauffeurId("");
      setNom("");
      setTelephone("");
      setErr("");
      refresh();
    },
    onError: (e) => setErr((e as Error).message),
  });
  const remove = useMutation({ mutationFn: (eid: string) => del(`v2/vehicules/${f.id}/equipe/${eid}`), onSuccess: refresh, onError: (e) => setErr((e as Error).message) });
  const dejaLa = new Set(f.equipe.map((e) => e.chauffeur?.id).filter(Boolean));

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="xl:col-span-2">
        <Section title="Équipe du véhicule">
          {f.equipe.length === 0 ? (
            <p className="text-sm text-neutral-500">Aucun membre d'équipe.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {f.equipe.map((m) => (
                <li key={m.id} className={`flex items-start gap-3 rounded-xl p-4 ring-1 ${m.role === "TITULAIRE" ? "bg-brand-soft/50 ring-brand/30" : "bg-white ring-neutral-200"}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-white"><UserRound className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-brand">{ROLE_LABEL[m.role]}</p>
                    <p className="font-semibold">{m.chauffeur ? `${m.chauffeur.nom} ${m.chauffeur.prenom ?? ""}` : m.nom}</p>
                    <p className="flex items-center gap-1 text-sm text-neutral-500">
                      {(m.chauffeur?.telephone ?? m.telephone) && <><Phone className="h-3 w-3" /> {m.chauffeur?.telephone ?? m.telephone}</>}
                    </p>
                    <p className="text-xs text-neutral-400">
                      {m.chauffeur?.categoriePermis ? `Permis ${m.chauffeur.categoriePermis} · ` : ""}Depuis le {fmtDate(m.depuis)}
                    </p>
                  </div>
                  {canEdit && (
                    <button className="text-neutral-400 hover:text-brand" aria-label="Retirer de l'équipe" onClick={() => remove.mutate(m.id)}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
      {canEdit && (
        <Section title="Ajouter un membre">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setErr(""); add.mutate(); }}>
            <select className="input" aria-label="Rôle" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
              <option value="TITULAIRE">Chauffeur titulaire</option>
              <option value="SUPPLEANT">Chauffeur suppléant</option>
              <option value="AIDE">Aide / receveur</option>
            </select>
            {role === "AIDE" ? (
              <>
                <input className="input" placeholder="Nom de l'aide" value={nom} onChange={(e) => setNom(e.target.value)} required />
                <input className="input" placeholder="Téléphone" value={telephone} onChange={(e) => setTelephone(e.target.value)} />
              </>
            ) : (
              <select className="input" aria-label="Chauffeur" value={chauffeurId} onChange={(e) => setChauffeurId(e.target.value)} required>
                <option value="">— Choisir un chauffeur —</option>
                {chauffeurs.data?.items.filter((c) => c.statut === "ACTIF" && !dejaLa.has(c.id)).map((c) => (
                  <option key={c.id} value={c.id}>{c.nom} {c.prenom ?? ""} · permis {c.categoriePermis ?? "?"}</option>
                ))}
              </select>
            )}
            <ErrorMsg msg={err} />
            <button className="btn-primary w-full" disabled={add.isPending}>Ajouter à l'équipe</button>
          </form>
        </Section>
      )}
    </div>
  );
}
