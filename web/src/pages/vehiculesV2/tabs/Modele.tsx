import { SeatMap } from "../../planningV2/SeatMap";
import type { Fiche } from "../types";
import { Field, Section } from "./shared";

export function OngletModele({ f }: { f: Fiche }) {
  const m = f.modele;
  if (!m)
    return (
      <Section title="Modèle de véhicule">
        <p className="text-sm text-neutral-500">Aucun modèle associé. Choisissez-en un dans l'onglet « Caractéristiques » pour afficher le plan des sièges.</p>
      </Section>
    );
  const ecart = f.placeMax !== m.capacite;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
      <Section title={m.name}>
        <dl className="grid gap-5 sm:grid-cols-2">
          <Field label="Type de transport">{m.transportType}</Field>
          <Field label="Capacité du modèle">{m.capacite} places</Field>
          <Field label="Rangées">{m.rangees}</Field>
          <Field label="Places par rangée">{m.placesParRangee.join(" · ")}</Field>
          <Field label="Disposition avant">{m.avant}</Field>
          <Field label="Places déclarées pour ce véhicule">{f.placeMax}</Field>
        </dl>
        {ecart && (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Le véhicule déclare {f.placeMax} places alors que le modèle en prévoit {m.capacite}. Vérifiez l'aménagement ou corrigez les caractéristiques.
          </p>
        )}
      </Section>
      <Section title="Schéma des sièges">
        <div className="flex justify-center">
          <div className="origin-top scale-125 pb-10">
            <SeatMap model={m} />
          </div>
        </div>
      </Section>
    </div>
  );
}
