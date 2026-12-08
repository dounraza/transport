import { IndisposPanel } from "../equipe/Indispos";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Bus } from "lucide-react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { QueryState, StatutBadge } from "../../components/ui";
import { fileUrl, type Fiche } from "./types";
import { OngletDetail } from "./tabs/Detail";
import { OngletCaracteristiques } from "./tabs/Caracteristiques";
import { OngletEquipe } from "./tabs/Equipe";
import { OngletPhotos } from "./tabs/Photos";
import { OngletRecensement } from "./tabs/Recensement";
import { OngletDocuments } from "./tabs/Documents";
import { OngletModele } from "./tabs/Modele";
import { OngletPlanning } from "./tabs/Planning";
import { OngletStatistiques } from "./tabs/Statistiques";
import { OngletJournal } from "./tabs/Journal";

const ONGLETS = [
  ["detail", "Détail"],
  ["caracteristiques", "Caractéristiques"],
  ["equipe", "Équipe"],
  ["photos", "Photos"],
  ["recensement", "Recensement"],
  ["documents", "Documents"],
  ["modele", "Modèle"],
  ["planning", "Planning"],
  ["statistiques", "Statistiques"],
  ["journal", "Journal"],
] as const;
type Onglet = (typeof ONGLETS)[number][0];

export function FichePage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const onglet = (ONGLETS.find(([k]) => k === params.get("onglet"))?.[0] ?? "detail") as Onglet;
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "COOPERATIVE";
  const fiche = useQuery({ queryKey: ["v2", "fiche", id], queryFn: () => api<Fiche>(`v2/vehicules/${id}`) });
  const f = fiche.data;
  const principale = f?.photos.find((p) => p.principale);

  return (
    <>
      <Link to="/vehicules" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-neutral-500 hover:text-brand">
        <ArrowLeft className="h-4 w-4" /> Tous les véhicules
      </Link>
      <QueryState isLoading={fiche.isLoading} error={fiche.error} onRetry={() => fiche.refetch()}>
        {f && (
          <>
            <header className="card mb-4 flex flex-wrap items-center gap-5 overflow-hidden p-0">
              {principale ? (
                <img src={fileUrl(principale.fichier)} alt={`Photo principale de ${f.numero}`} className="h-28 w-40 object-cover" />
              ) : (
                <div className="grid h-28 w-40 place-items-center bg-gradient-to-br from-neutral-800 to-neutral-950" aria-hidden>
                  <Bus className="h-10 w-10 text-neutral-600" />
                </div>
              )}
              <div className="min-w-0 flex-1 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-bold tracking-tight">{f.numero}</h1>
                  <StatutBadge statut={f.statut} />
                  {!f.papiersOk && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white">Papiers à régulariser</span>}
                </div>
                <p className="mt-1 text-sm text-neutral-500">
                  {[f.caracteristiques.marque, f.caracteristiques.modeleCommercial, f.modele?.name].filter(Boolean).join(" · ") || "Modèle non renseigné"} · {f.placeMax} places
                </p>
              </div>
              <dl className="flex gap-6 px-5 py-3 text-sm">
                <div><dt className="text-neutral-500">Kilométrage</dt><dd className="font-semibold">{f.caracteristiques.kilometrage?.toLocaleString("fr-FR") ?? "—"} km</dd></div>
                <div><dt className="text-neutral-500">Équipe</dt><dd className="font-semibold">{f.equipe.length} membre{f.equipe.length > 1 ? "s" : ""}</dd></div>
              </dl>
            </header>

            <nav className="mb-4 overflow-x-auto" aria-label="Onglets de la fiche">
              <div className="flex min-w-max gap-1 border-b border-neutral-200" role="tablist">
                {ONGLETS.map(([k, label]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={onglet === k}
                    onClick={() => setParams({ onglet: k }, { replace: true })}
                    className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${onglet === k ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </nav>

            <div role="tabpanel">
              {onglet === "detail" && <OngletDetail f={f} canEdit={canEdit} goto={(o) => setParams({ onglet: o }, { replace: true })} />}
              {onglet === "caracteristiques" && <OngletCaracteristiques f={f} canEdit={canEdit} />}
              {onglet === "equipe" && <OngletEquipe f={f} canEdit={canEdit} />}
              {onglet === "photos" && <OngletPhotos f={f} canEdit={canEdit} />}
              {onglet === "recensement" && <OngletRecensement id={f.id} canEdit={canEdit || user?.role === "AGENT"} />}
              {onglet === "documents" && <OngletDocuments id={f.id} canEdit={canEdit} />}
              {onglet === "modele" && <OngletModele f={f} />}
              {onglet === "planning" && (
                <div className="space-y-4">
                  <IndisposPanel coop personnes={[]} titulaire={{ type: "VEHICULE", id: f.id, nom: f.numero }} />
                  <OngletPlanning id={f.id} />
                </div>
              )}
              {onglet === "statistiques" && <OngletStatistiques f={f} />}
              {onglet === "journal" && <OngletJournal id={f.id} />}
            </div>
          </>
        )}
      </QueryState>
    </>
  );
}
