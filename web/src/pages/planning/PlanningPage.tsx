import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ListChecks, Table2, Wand2 } from "lucide-react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { PageHeader } from "../../components/ui";
import { MonthCalendar } from "./Calendar";
import { DayPanel } from "./DayPanel";
import { GenerateDialog } from "./Generate";
import { DestinationsTable } from "./DestinationsTable";
import { PlanningV2Page } from "../planningV2/PlanningV2Page";
import { isoDay, type Ligne } from "./types";
import { FiltreActivite } from "../../components/FiltreActivite";
import type { LigneType } from "../reseau/types";

export function PlanningPage() {
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const [tab, setTab] = useState<"calendrier" | "destinations" | "modeles">("calendrier");
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [day, setDay] = useState<string | null>(isoDay(new Date()));
  const [ligneId, setLigneId] = useState("");
  const [activite, setActivite] = useState<LigneType | "">("");
  const [generating, setGenerating] = useState(false);
  const lignes = useQuery({ queryKey: ["lignes"], queryFn: () => api<Ligne[]>("lignes") });

  return (
    <>
      <PageHeader
        title="Planning trajet"
        subtitle="Départs prévisionnels, affectation des véhicules et des chauffeurs, remplissage par destination"
        actions={
          canEdit && (
            <button className="btn-primary" onClick={() => setGenerating(true)}>
              <Wand2 className="h-4 w-4" /> Générer le prévisionnel
            </button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist">
          <button role="tab" aria-selected={tab === "calendrier"} className={tab === "calendrier" ? "btn-primary" : "btn-ghost"} onClick={() => setTab("calendrier")}>
            <CalendarDays className="h-4 w-4" /> Calendrier
          </button>
          <button role="tab" aria-selected={tab === "destinations"} className={tab === "destinations" ? "btn-primary" : "btn-ghost"} onClick={() => setTab("destinations")}>
            <Table2 className="h-4 w-4" /> Vue destinations
          </button>
          <button role="tab" aria-selected={tab === "modeles"} className={tab === "modeles" ? "btn-primary" : "btn-ghost"} onClick={() => setTab("modeles")}>
            <ListChecks className="h-4 w-4" /> Modèles de planning
          </button>
        </div>
        {tab === "calendrier" && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par destination">
            <Chip active={!ligneId} onClick={() => setLigneId("")}>Toutes</Chip>
            {lignes.data?.map((l) => (
              <Chip key={l.id} active={ligneId === l.id} onClick={() => setLigneId(ligneId === l.id ? "" : l.id)} color={l.color ?? "#999"}>
                {l.destination.name}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {tab === "calendrier" && <FiltreActivite className="mb-4" value={activite} onChange={setActivite} />}
      {tab === "modeles" ? (
        <PlanningV2Page embedded />
      ) : tab === "destinations" ? (
        <DestinationsTable month={month} setMonth={setMonth} onSelectDay={(d) => { setDay(d); setTab("calendrier"); }} />
      ) : (
        <div className={`grid gap-4 ${day ? "xl:grid-cols-[1fr_380px]" : ""}`}>
          <MonthCalendar month={month} setMonth={setMonth} ligneId={ligneId} activite={activite} lignes={lignes.data ?? []} selectedDay={day} onSelectDay={setDay} />
          {day && <DayPanel key={`${day}-${activite}`} day={day} lignes={lignes.data ?? []} ligneId={ligneId} activite={activite} onClose={() => setDay(null)} />}
        </div>
      )}

      {generating && (
        <GenerateDialog
          onClose={() => setGenerating(false)}
          onDone={(first) => {
            setGenerating(false);
            setTab("calendrier");
            const d = new Date(`${first}T12:00:00`);
            setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
            setDay(first);
          }}
        />
      )}
    </>
  );
}

function Chip({ active, onClick, color, children }: { active: boolean; onClick: () => void; color?: string; children: React.ReactNode }) {
  return (
    <button
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 transition ${active ? "bg-ink text-white ring-ink" : "bg-white text-neutral-600 ring-neutral-200 hover:ring-neutral-400"}`}
    >
      {color && <span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} aria-hidden />}
      {children}
    </button>
  );
}
