import { useQuery } from "@tanstack/react-query";
import { Camera, ClipboardCheck, FileText, Info, Settings2, Users } from "lucide-react";
import { api } from "../../../api";
import { QueryState } from "../../../components/ui";
import type { EventV2 } from "../types";
import { Section } from "./shared";

const ICON: Record<string, typeof Info> = { STATUT: Settings2, CARACTERISTIQUES: Settings2, EQUIPE: Users, PHOTO: Camera, DOCUMENT: FileText, RECENSEMENT: ClipboardCheck };

export function OngletJournal({ id }: { id: string }) {
  const q = useQuery({ queryKey: ["v2", "veh", id, "events"], queryFn: () => api<EventV2[]>(`v2/vehicules/${id}/events`) });
  return (
    <Section title="Journal du véhicule">
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun événement.">
        <ul className="divide-y divide-neutral-100">
          {q.data?.map((e) => {
            const Icon = ICON[e.type] ?? Info;
            return (
              <li key={e.id} className="flex items-start gap-3 py-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-neutral-100"><Icon className="h-4 w-4 text-neutral-600" /></span>
                <div className="flex-1">
                  <p className="text-sm font-medium">{e.message}</p>
                  <p className="text-xs text-neutral-500">
                    {new Date(e.createdAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}
                    {e.auteurNom ? ` · ${e.auteurNom}` : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </QueryState>
    </Section>
  );
}
