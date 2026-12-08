import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { post } from "../../api";
import { Badge, Modal } from "../../components/ui";

interface Resultat {
  ligneId: string;
  code: string;
  nom: string;
  statut: "SYNCHRONISEE" | "IGNOREE" | "ERREUR";
  publies: number;
  message: string | null;
}
const STYLE = { SYNCHRONISEE: "bg-green-50 text-green-700 ring-green-600/20", IGNOREE: "bg-neutral-100 text-neutral-500 ring-neutral-300", ERREUR: "bg-red-50 text-red-700 ring-red-600/20" };
const LIB = { SYNCHRONISEE: "Synchronisée", IGNOREE: "Ignorée", ERREUR: "Erreur" };

/** Demande la synchronisation : transpose toutes les lignes en vente en ligne dans le catalogue produit CPP PAY. */
export function BoutonSynchro({ className = "btn-ghost" }: { className?: string }) {
  const qc = useQueryClient();
  const [res, setRes] = useState<Resultat[] | null>(null);
  const m = useMutation({
    mutationFn: () => post<{ resultats: Resultat[] }>("pay/synchroniser", {}),
    onSuccess: (r) => {
      setRes(r.resultats);
      qc.invalidateQueries({ queryKey: ["reseau"] });
      qc.invalidateQueries({ queryKey: ["pay"] });
    },
  });
  return (
    <>
      <button className={className} disabled={m.isPending} onClick={() => m.mutate()}>
        <RefreshCw className={`h-4 w-4 ${m.isPending ? "animate-spin" : ""}`} /> Synchroniser le catalogue
      </button>
      {m.error && <span role="alert" className="text-sm text-brand">{(m.error as Error).message}</span>}
      {res && (
        <Modal title="Synchronisation du catalogue produit" onClose={() => setRes(null)}>
          <p className="mb-3 text-sm text-neutral-500">Chaque ligne en vente en ligne est republiée depuis sa matrice tarifaire.</p>
          <ul className="divide-y divide-neutral-100 text-sm">
            {res.map((r) => (
              <li key={r.ligneId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><span className="font-mono text-xs font-bold">{r.code}</span> {r.nom}{r.message && <span className="block text-xs text-neutral-500">{r.message}</span>}</span>
                <span className="flex items-center gap-2">{r.publies > 0 && <span className="text-xs text-neutral-500">{r.publies} produit(s)</span>}<Badge className={STYLE[r.statut]}>{LIB[r.statut]}</Badge></span>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}
