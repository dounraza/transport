import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <h2 className="font-semibold">{title}</h2>
        {actions}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-neutral-500">{label}</dt>
      <dd className="mt-0.5 font-medium">{children ?? <span className="text-neutral-400">Non renseigné</span>}</dd>
    </div>
  );
}

export function ErrorMsg({ msg }: { msg: string }) {
  return msg ? <p role="alert" className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">{msg}</p> : null;
}

/** Invalide la fiche, la liste et le journal après une modification. */
export function useRefreshVehicule(id: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["v2", "fiche", id] });
    qc.invalidateQueries({ queryKey: ["v2", "vehicules"] });
    qc.invalidateQueries({ queryKey: ["v2", "veh", id] });
    qc.invalidateQueries({ queryKey: ["vehicules"] });
  };
}
