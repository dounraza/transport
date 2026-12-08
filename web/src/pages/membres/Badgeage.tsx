import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, LogIn, LogOut, ScanLine, XCircle } from "lucide-react";
import { api, post } from "../../api";
import { Badge, Modal, Pager, QueryState } from "../../components/ui";

export interface Passage { id: string; titulaireNom: string; titulaireType: string; sens: "ENTREE" | "SORTIE" | "CONTROLE"; lieuNom: string; auteurNom: string | null; createdAt: string; entite?: string | null }
interface PagePassages { total: number; page: number; taille: number; lignes: Passage[] }

const SENS: Record<Passage["sens"], [string, string]> = {
  ENTREE: ["Entrée", "bg-green-50 text-green-700 ring-green-600/20"],
  SORTIE: ["Sortie", "bg-neutral-100 text-neutral-700 ring-neutral-300"],
  CONTROLE: ["Présentée", "bg-blue-50 text-blue-700 ring-blue-600/20"],
};
const quand = (d: string) => new Date(d).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Passages de la carte CPP EPASS d'un titulaire : badgeages (entrée, sortie) et présentations chez les partenaires. */
export function PassagesCarte({ titulaireId }: { titulaireId: string }) {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ["epass", "passages", titulaireId, page], queryFn: () => api<PagePassages>(`epass/passages?titulaireId=${titulaireId}&page=${page}&taille=10`), retry: false });
  const sansCarte = (q.error as Error | null)?.message?.includes("introuvable");
  return (
    <QueryState isLoading={q.isLoading} error={sansCarte ? null : q.error} onRetry={() => q.refetch()} empty={sansCarte || q.data?.lignes.length === 0} emptyText={sansCarte ? "Pas encore de carte CPP EPASS : émettez-la dans l'onglet Info." : "Aucun passage enregistré."}>
      <ul className="divide-y divide-neutral-100 text-sm">
        {q.data?.lignes.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
            <span className="flex items-center gap-2"><Badge className={SENS[p.sens][1]}>{SENS[p.sens][0]}</Badge>{p.lieuNom}</span>
            <span className="text-xs text-neutral-500">{quand(p.createdAt)}</span>
          </li>
        ))}
      </ul>
      {q.data && q.data.total > q.data.taille && <Pager page={page} pageSize={q.data.taille} total={q.data.total} onPage={setPage} />}
    </QueryState>
  );
}

interface Verif { numero: string; statut: string; valide: boolean; expireLe: string; titulaireType: string; titulaireNom: string; entite: string | null }
const TYPE_TITULAIRE: Record<string, string> = { PERSONNEL: "Personnel", CHAUFFEUR: "Chauffeur ou receveur", MEMBRE: "Membre de bureau", PROPRIETAIRE: "Propriétaire", VEHICULE: "Véhicule" };

/**
 * Lecture d'une carte (numéro saisi ou lu par le lecteur) : vérification, puis badgeage d'entrée ou de sortie
 * (personnel de la gare) ou présentation de la carte (membre d'une coopérative, personnel d'un partenaire).
 */
export function BadgerModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [numero, setNumero] = useState("");
  const [verif, setVerif] = useState<Verif | null>(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const verifier = useMutation({ mutationFn: () => api<Verif>(`epass/verifier?numero=${encodeURIComponent(numero.trim().toUpperCase())}`), onSuccess: (v) => { setVerif(v); setErr(""); }, onError: (e: Error) => { setVerif(null); setErr(e.message); } });
  const badger = useMutation({
    mutationFn: (sens: Passage["sens"]) => post<Passage>("epass/badger", { numero: numero.trim().toUpperCase(), sens }),
    onSuccess: (p) => { setOk(`${SENS[p.sens][0]} enregistrée pour ${p.titulaireNom} à ${new Date(p.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.`); setVerif(null); setNumero(""); qc.invalidateQueries({ queryKey: ["epass"] }); },
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title="Badger ou vérifier une carte CPP EPASS" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setOk(""); verifier.mutate(); }}>
        <label className="label" htmlFor="bg-n">Numéro de la carte (saisi ou lu par le lecteur)</label>
        <div className="flex gap-2">
          <input id="bg-n" className="input font-mono" placeholder="EP-0000-0000-0" autoFocus value={numero} onChange={(e) => { setNumero(e.target.value); setVerif(null); }} required />
          <button className="btn-primary" disabled={verifier.isPending}><ScanLine className="h-4 w-4" /> Vérifier</button>
        </div>
      </form>
      {err && <p role="alert" className="mt-3 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"><XCircle className="h-4 w-4 shrink-0" aria-hidden /> {err}</p>}
      {ok && <p role="status" className="mt-3 flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800"><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> {ok}</p>}
      {verif && (
        <div className={`mt-3 rounded-xl p-4 ring-1 ${verif.valide ? "ring-green-600/30" : "ring-red-600/30"}`}>
          <p className="flex items-center gap-2 font-semibold">{verif.valide ? <CheckCircle2 className="h-5 w-5 text-green-600" aria-hidden /> : <XCircle className="h-5 w-5 text-red-600" aria-hidden />}{verif.titulaireNom}</p>
          <p className="text-sm text-neutral-600">{TYPE_TITULAIRE[verif.titulaireType] ?? verif.titulaireType}{verif.entite ? ` · ${verif.entite}` : ""}</p>
          <p className="text-xs text-neutral-500">{verif.numero} · {verif.valide ? `valide jusqu'au ${new Date(verif.expireLe).toLocaleDateString("fr-FR")}` : `carte ${verif.statut === "ACTIVE" ? "expirée" : verif.statut.toLowerCase()} : passage refusé`}</p>
          {verif.valide && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-primary" disabled={badger.isPending} onClick={() => badger.mutate("ENTREE")}><LogIn className="h-4 w-4" /> Entrée</button>
              <button className="btn-ghost" disabled={badger.isPending} onClick={() => badger.mutate("SORTIE")}><LogOut className="h-4 w-4" /> Sortie</button>
              <button className="btn-ghost" disabled={badger.isPending} onClick={() => badger.mutate("CONTROLE")}>Carte présentée (service)</button>
            </div>
          )}
        </div>
      )}
      <PassagesDuJour />
    </Modal>
  );
}

/** Passages enregistrés aujourd'hui au lieu de l'utilisateur. */
function PassagesDuJour() {
  const q = useQuery({ queryKey: ["epass", "passages", "jour"], queryFn: () => api<PagePassages>("epass/passages?taille=8") });
  return (
    <div className="mt-4 border-t border-neutral-100 pt-3">
      <p className="mb-1 text-xs uppercase tracking-wide text-neutral-500">Aujourd'hui ici ({q.data?.total ?? 0})</p>
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.lignes.length === 0} emptyText="Aucun passage aujourd'hui.">
        <ul className="divide-y divide-neutral-100 text-sm">
          {q.data?.lignes.map((p) => <li key={p.id} className="flex items-center justify-between gap-2 py-1"><span><Badge className={SENS[p.sens][1]}>{SENS[p.sens][0]}</Badge> {p.titulaireNom}</span><span className="text-xs text-neutral-500">{new Date(p.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span></li>)}
        </ul>
      </QueryState>
    </div>
  );
}
