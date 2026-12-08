import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import type { DocState, VehiculeStatut } from "../api";

export function Spinner({ full }: { full?: boolean }) {
  return (
    <div className={`flex items-center justify-center ${full ? "min-h-screen" : "py-16"}`} role="status" aria-label="Chargement">
      <Loader2 className="h-6 w-6 animate-spin text-brand" />
    </div>
  );
}

/** Jamais de chargement infini : toute erreur s'affiche avec « Réessayer » (défaut n°7). */
export function QueryState({
  isLoading,
  error,
  onRetry,
  empty,
  emptyText = "Aucun élément.",
  children,
}: {
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  empty?: boolean;
  emptyText?: string;
  children: ReactNode;
}) {
  if (isLoading) return <Spinner />;
  if (error)
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <AlertTriangle className="h-6 w-6 text-brand" />
        <p className="text-sm text-neutral-600">{(error as Error).message}</p>
        <button className="btn-ghost" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" /> Réessayer
        </button>
      </div>
    );
  if (empty) return <p className="py-12 text-center text-sm text-neutral-500">{emptyText}</p>;
  return <>{children}</>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-neutral-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const STATUT: Record<VehiculeStatut, [string, string]> = {
  DISPONIBLE: ["Disponible", "bg-green-50 text-green-700 ring-green-600/20"],
  EN_SERVICE: ["En service", "bg-blue-50 text-blue-700 ring-blue-600/20"],
  MAINTENANCE: ["Maintenance", "bg-amber-50 text-amber-700 ring-amber-600/20"],
  HORS_SERVICE: ["Hors service", "bg-red-50 text-red-700 ring-red-600/20"],
};

export function Badge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}>{children}</span>;
}

export function StatutBadge({ statut }: { statut: VehiculeStatut }) {
  const [label, cls] = STATUT[statut];
  return <Badge className={cls}>{label}</Badge>;
}

const DOC: Record<DocState, [string, string]> = {
  OK: ["Valide", "bg-green-500"],
  EXPIRE_BIENTOT: ["Expire bientôt", "bg-amber-400"],
  EXPIRE: ["Expiré", "bg-red-600"],
  MANQUANT: ["Manquant", "bg-neutral-300"],
};

export const DOC_LABEL: Record<string, string> = {
  ASSURANCE: "Assurance",
  LICENCE: "Licence",
  CARTE_GRISE: "Carte grise",
  VISITE_TECHNIQUE: "Visite technique",
};

export function DocDot({ type, etat, date }: { type: string; etat: DocState; date: string | null }) {
  const [label, cls] = DOC[etat];
  const title = `${DOC_LABEL[type]} : ${label}${date ? ` (${new Date(date).toLocaleDateString("fr-FR")})` : ""}`;
  return <span title={title} aria-label={title} className={`inline-block h-3 w-3 rounded-full ${cls}`} />;
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between px-4 py-3 text-sm text-neutral-500">
      <span>
        {total} élément{total > 1 ? "s" : ""}
      </span>
      <div className="flex items-center gap-2">
        <button className="btn-ghost px-3 py-1" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Précédent
        </button>
        <span>
          {page} / {pages}
        </span>
        <button className="btn-ghost px-3 py-1" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Suivant
        </button>
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="text-neutral-400 hover:text-neutral-700" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * Texte long (descriptif, conditions) : limité à quelques lignes avec « Voir plus » pour ne pas
 * élargir les tableaux ni décaler l'affichage, notamment sur mobile.
 */
export function TexteLong({ texte, lignes = 2, className = "text-xs text-neutral-500" }: { texte?: string | null; lignes?: 1 | 2 | 3 | 4; className?: string }) {
  const [ouvert, setOuvert] = useState(false);
  if (!texte) return null;
  const long = texte.length > lignes * 70 || texte.includes("\n");
  const clamp = { 1: "line-clamp-1", 2: "line-clamp-2", 3: "line-clamp-3", 4: "line-clamp-4" }[lignes];
  return (
    <div className={`min-w-0 max-w-full break-words ${className}`}>
      <p className={`whitespace-pre-line ${ouvert || !long ? "" : clamp}`}>{texte}</p>
      {long && (
        <button type="button" className="mt-0.5 text-xs font-semibold text-brand hover:underline" aria-expanded={ouvert} onClick={(e) => { e.stopPropagation(); setOuvert(!ouvert); }}>
          {ouvert ? "Voir moins" : "Voir plus"}
        </button>
      )}
    </div>
  );
}
