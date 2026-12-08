import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, Plus } from "lucide-react";
import { api, post, put } from "../../api";
import { useAuth } from "../../auth";
import { PageHeader, QueryState } from "../../components/ui";
import { LegendeSieges, SeatPicker } from "../../components/SeatPicker";
import type { VehicleModelV2 } from "../planningV2/types";

/** Modèles de véhicules : plan des sièges et places premium (supplément tarifaire défini par ligne). */
export function ModelesVehiculesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const q = useQuery({ queryKey: ["v2", "vehicle-models"], queryFn: () => api<VehicleModelV2[]>("v2/vehicle-models") });
  const types = useQuery({ queryKey: ["v2", "vehicle-model-types"], queryFn: () => api<{ id: string; name: string }[]>("v2/vehicle-model-types"), enabled: isAdmin });
  const createType = useMutation({
    mutationFn: (name: string) => post<{ id: string; name: string }>("v2/vehicle-model-types", { name }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["v2", "vehicle-model-types"] }),
  });
  const create = useMutation({
    mutationFn: (body: { name: string; transportTypeId: string; rangees: number; placesParRangee: number[]; avant: string | null }) => post("v2/vehicle-models", body),
    onSuccess: () => { setShowCreate(false); qc.invalidateQueries({ queryKey: ["v2", "vehicle-models"] }); },
  });
  return (
    <>
      {isAdmin && <div className="mb-5"><button className="btn-primary" onClick={() => setShowCreate((value) => !value)}><Plus className="h-4 w-4" /> Nouveau modèle</button></div>}
      {showCreate && isAdmin && <CreateModel types={types.data ?? []} pending={create.isPending} error={create.error as Error | null} typeError={createType.error as Error | null} onAddType={(name) => createType.mutate(name)} onCancel={() => setShowCreate(false)} onSubmit={(body) => create.mutate(body)} />}
      <PageHeader title="Modèles de véhicules" subtitle="Plan des sièges de chaque modèle et places premium (supplément défini sur chaque ligne du réseau)" />
      <QueryState isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} empty={q.data?.length === 0} emptyText="Aucun modèle de véhicule.">
        <div className="grid gap-4 lg:grid-cols-2">
          {q.data?.map((m) => <Modele key={m.id} m={m} isAdmin={isAdmin} />)}
        </div>
      </QueryState>
    </>
  );
}

function CreateModel({ types, pending, error, typeError, onAddType, onCancel, onSubmit }: { types: { id: string; name: string }[]; pending: boolean; error: Error | null; typeError: Error | null; onAddType: (name: string) => void; onCancel: () => void; onSubmit: (body: { name: string; transportTypeId: string; rangees: number; placesParRangee: number[]; avant: string | null }) => void }) {
  const [name, setName] = useState("");
  const [transportTypeId, setTransportTypeId] = useState("");
  const [rangees, setRangees] = useState("4");
  const [places, setPlaces] = useState("16,16,16,16");
  const [avant, setAvant] = useState("");
  const [newType, setNewType] = useState("");
  return <form className="card mb-5 grid gap-3 p-5 md:grid-cols-2" onSubmit={(event) => {
    event.preventDefault();
    const values = places.split(",").map((value) => Number(value.trim())).filter((value) => Number.isFinite(value));
    onSubmit({ name, transportTypeId, rangees: Number(rangees), placesParRangee: values, avant: avant || null });
  }}>
    <h2 className="font-semibold md:col-span-2">Nouveau modèle de véhicule</h2>
    <label className="label">Nom<input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Sprinter 16 places" required /></label>
    <label className="label">Type de transport<select className="input mt-1" value={transportTypeId} onChange={(e) => setTransportTypeId(e.target.value)} required><option value="">Choisir…</option>{types.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select><span className="mt-1 flex gap-2"><input className="input" value={newType} onChange={(e) => setNewType(e.target.value)} placeholder="Ajouter un type" /><button type="button" className="btn-secondary" onClick={() => { if (newType.trim()) { onAddType(newType.trim()); setNewType(""); } }}>Ajouter</button></span>{typeError && <span className="text-xs text-brand">{typeError.message}</span>}</label>
    <label className="label">Nombre de rangées<input className="input mt-1" type="number" min="1" max="20" value={rangees} onChange={(e) => setRangees(e.target.value)} required /></label>
    <label className="label">Places par rangée<input className="input mt-1" value={places} onChange={(e) => setPlaces(e.target.value)} placeholder="16,16,16,16" required /><span className="text-xs text-neutral-500">Séparez les nombres par des virgules.</span></label>
    <label className="label md:col-span-2">Disposition avant (facultatif)<input className="input mt-1" value={avant} onChange={(e) => setAvant(e.target.value)} placeholder="Chauffeur + 2 passagers" /></label>
    {error && <p className="text-sm text-brand md:col-span-2">{error.message}</p>}
    <div className="flex gap-2 md:col-span-2"><button className="btn-primary" disabled={pending || !types.length}><Plus className="h-4 w-4" /> Créer le modèle</button><button type="button" className="btn-secondary" onClick={onCancel}>Annuler</button></div>
  </form>;
}

function Modele({ m, isAdmin }: { m: VehicleModelV2; isAdmin: boolean }) {
  const qc = useQueryClient();
  const [premium, setPremium] = useState<number[]>(m.placesPremium ?? []);
  const [ok, setOk] = useState(false);
  const save = useMutation({
    mutationFn: () => put(`v2/vehicle-models/${m.id}/premium`, { placesPremium: premium }),
    onSuccess: () => { setOk(true); qc.invalidateQueries({ queryKey: ["v2", "vehicle-models"] }); },
  });
  const modifie = [...premium].sort().join() !== [...(m.placesPremium ?? [])].sort().join();
  return (
    <section className="card p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{m.name}</h2>
          <p className="text-sm text-neutral-500">{m.transportType} · {m.capacite} places · {m.rangees} rangées{m.flotte ? ` · ${m.flotte.total} véhicule(s) dans la flotte` : ""}</p>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800"><Crown className="h-3.5 w-3.5" /> {premium.length} place(s) premium</span>
      </div>
      <div className="flex flex-wrap items-start gap-5">
        <SeatPicker rangees={m.placesParRangee} avant={m.avant} premium={premium} onToggle={isAdmin ? (s) => { setOk(false); setPremium(premium.includes(s) ? premium.filter((x) => x !== s) : [...premium, s]); } : undefined} label={`Sièges du modèle ${m.name}`} />
        <div className="min-w-[200px] flex-1 space-y-3 text-sm">
          <LegendeSieges premium />
          <p className="text-neutral-600">{isAdmin ? "Cliquez sur un siège pour le marquer premium (ou le retirer)." : "Places premium définies par le super admin CPP."} À la réservation, une place premium coûte le tarif du trajet plus le supplément premium de la ligne.</p>
          {isAdmin && (
            <div className="flex items-center gap-3">
              <button className="btn-primary" disabled={!modifie || save.isPending} onClick={() => save.mutate()}>Enregistrer</button>
              {ok && <span className="text-green-700">Enregistré.</span>}
              {save.error && <span role="alert" className="text-brand">{(save.error as Error).message}</span>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
