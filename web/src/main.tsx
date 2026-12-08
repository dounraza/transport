import { EquipePage } from "./pages/equipe/EquipePage";
import { EquipeListesPage } from "./pages/equipe/EquipeListesPage";
import { ManifestesPage, ManifestePage, QuitusListePage, QuitusPage, VersementsPage } from "./pages/departs/DepartsPages";
import { ManifestePublic, QuitusPublic } from "./pages/departs/Documents";
import { ModelesVehiculesPage } from "./pages/planning/ModelesVehiculesPage";
import { ReservationsPage } from "./pages/reservations/ReservationsPage";
import { ApiGestionPage } from "./pages/apiGestion/ApiGestionPage";
import { MaterielPage, MonMaterielPage } from "./pages/materiel/MaterielPage";
import { LocauxGarePage } from "./pages/locaux/LocauxGarePage";
import { ExploitationPage } from "./pages/exploitation/ExploitationPage";
import { TiersFichePage } from "./pages/apiGestion/TiersFichePage";
import { MembresPage } from "./pages/membres/MembresPage";
import { MembreFichePage } from "./pages/membres/MembreFichePage";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import { AuthProvider, useAuth } from "./auth";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import { LoginPage } from "./pages/Login";
import { DashboardPage } from "./pages/Dashboard";
import { RapportsPage } from "./pages/RapportsPage";
import { ComingSoon } from "./pages/ComingSoon";
import { PlanningPage } from "./pages/planning/PlanningPage";
import { PlanningV2Page } from "./pages/planningV2/PlanningV2Page";
import { VehiculesV2Page } from "./pages/vehiculesV2/VehiculesV2Page";
import { FichePage } from "./pages/vehiculesV2/FichePage";
import { VillesPage } from "./pages/reseau/VillesPage";
import { ArretsPage } from "./pages/reseau/ArretsPage";
import { LignesReseauPage } from "./pages/reseau/LignesPage";
import { LigneEditorPage } from "./pages/reseau/LigneEditor";
import { CoopV2Page } from "./pages/coopV2/CoopV2Page";
import { CataloguePage } from "./pages/cppPay/CataloguePage";
import { CategoriesPage } from "./pages/cppPay/CategoriesPage";
import { OrganisationPage } from "./pages/organisations/OrganisationPage";
import { DocumentsV2Page } from "./pages/documentsV2/DocumentsV2Page";
import { EspaceCommandesPage, EspaceDashboardPage, EspaceDemandesPage, EspaceMembresPage, EspacePlanningPrestationPage, EspacePointsVentePage, EspaceVentePage, MesServicesPage, MonEspacePage } from "./pages/espace/EspacePages";
import { OrganisationsAdminPage } from "./pages/organisations/OrganisationsAdminPage";
import { ServicePage, ServicesPage } from "./pages/services/ServicesPage";
import { AdherentsPage, PartenaireAdminPage, PartenairesAdminPage, RapportPage, SuiviDemandesPage } from "./pages/services/AdminPages";
import { SmsCampagnesPage, SmsCreditsPage } from "./pages/sms/SmsPages";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } },
});

/** Anciennes adresses (V2) : redirection en gardant la suite du chemin et les paramètres (?onglet=…). */
function Redirection({ vers }: { vers: string }) {
  const { search } = useLocation();
  const { "*": reste } = useParams();
  return <Navigate to={`${vers}${reste ? `/${reste}` : ""}${search}`} replace />;
}

function Protected() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Spinner full />;
  if (!user) return <Navigate to="/login" replace />;
  // Comptes d'organisation (gare, régulateur, collectif) : leur espace remplace le tableau de bord coopérative
  if ((user.role === "ORGANISATION" || user.role === "PARTENAIRE") && ["/", "/dashboard"].includes(pathname)) return <Navigate to="/espace" replace />;
  return <Layout />;
}

function App() {
  const { user, loading } = useAuth();
  return (
    <Routes>
      <Route path="/p/manifeste/:jeton" element={<ManifestePublic />} />
      <Route path="/p/quitus/:jeton" element={<QuitusPublic />} />
      <Route path="/login" element={loading ? <Spinner full /> : user ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
      <Route element={<Protected />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/cooperative" element={<CoopV2Page />} />
        <Route path="/cooperative-v2" element={<Redirection vers="/cooperative" />} />
        <Route path="/organisation" element={<OrganisationPage />} />
        <Route path="/documents" element={<DocumentsV2Page />} />
        <Route path="/documents-v2" element={<Redirection vers="/documents" />} />
        <Route path="/espace" element={<EspaceDashboardPage />} />
        <Route path="/espace/profil" element={<MonEspacePage />} />
        <Route path="/espace/services" element={<MesServicesPage />} />
        <Route path="/espace/membres" element={<EspaceMembresPage />} />
        <Route path="/espace/membres/:type" element={<EspaceMembresPage />} />
        <Route path="/espace/points-vente" element={<EspacePointsVentePage />} />
        <Route path="/espace/demandes" element={<EspaceDemandesPage />} />
        <Route path="/espace/planning-prestation" element={<EspacePlanningPrestationPage />} />
        <Route path="/espace/commandes" element={<EspaceCommandesPage />} />
        <Route path="/espace/transactions" element={<EspaceVentePage groupe="transactions" />} />
        <Route path="/espace/versements" element={<EspaceVentePage groupe="versements" />} />
        <Route path="/espace/vente" element={<Navigate to="/espace/transactions" replace />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/:id" element={<ServicePage />} />
        <Route path="/ma-gare" element={<Navigate to="/cooperative?onglet=activites" replace />} />
        <Route path="/materiel" element={<MaterielPage />} />
        <Route path="/mon-materiel" element={<MonMaterielPage />} />
        <Route path="/locaux" element={<LocauxGarePage />} />
        <Route path="/exploitation" element={<ExploitationPage />} />
        <Route path="/partenaire" element={<PartenaireAdminPage />} />
        <Route path="/caisse-services" element={<Navigate to="/espace/commandes" replace />} />
        <Route path="/admin/services" element={<Navigate to="/admin/services/partenaires" replace />} />
        <Route path="/admin/services/partenaires" element={<PartenairesAdminPage />} />
        <Route path="/admin/services/partenaires/:id" element={<PartenaireAdminPage />} />
        <Route path="/admin/services/demandes" element={<SuiviDemandesPage />} />
        <Route path="/admin/services/declarations" element={<SuiviDemandesPage type="DECLARATION" />} />
        <Route path="/admin/services/adherents" element={<AdherentsPage />} />
        <Route path="/admin/services/rapport" element={<RapportPage />} />
        <Route path="/admin/organisations" element={<OrganisationsAdminPage />} />
        <Route path="/admin/organisations/:id" element={<OrganisationPage />} />
        <Route path="/cpp-pay" element={<Navigate to="/cpp-pay/catalogue" replace />} />
        <Route path="/cpp-pay/catalogue" element={<CataloguePage />} />
        <Route path="/cpp-pay/categories" element={<CategoriesPage />} />
        <Route path="/proprietaires" element={<Navigate to="/membres/proprietaires" replace />} />
        <Route path="/membres" element={<Navigate to="/membres/chauffeurs" replace />} />
        <Route path="/membres/:type" element={<MembresPage />} />
        <Route path="/membres/:type/:id" element={<MembreFichePage />} />
        <Route path="/lignes" element={<Navigate to="/reseau/lignes" replace />} />
        <Route path="/reseau" element={<Navigate to="/reseau/lignes" replace />} />
        <Route path="/reseau/villes" element={<VillesPage />} />
        <Route path="/reseau/arrets" element={<ArretsPage />} />
        <Route path="/reseau/lignes" element={<LignesReseauPage />} />
        <Route path="/reseau/lignes/:id" element={<LigneEditorPage />} />
        <Route path="/vehicules" element={<VehiculesV2Page />} />
        <Route path="/vehicules/:id" element={<FichePage />} />
        <Route path="/vehicules-v2/*" element={<Redirection vers="/vehicules" />} />
        <Route path="/chauffeurs" element={<Navigate to="/membres/chauffeurs" replace />} />
        <Route path="/planning" element={<PlanningPage />} />
        <Route path="/planning/modeles" element={<PlanningV2Page />} />
        <Route path="/planning-v2" element={<Redirection vers="/planning/modeles" />} />
        <Route path="/planning-menu" element={<Navigate to="/planning" replace />} />
        <Route path="/modeles-vehicules" element={<ModelesVehiculesPage />} />
        <Route path="/planning-equipe" element={<EquipePage />} />
        <Route path="/planning-equipes" element={<EquipeListesPage />} />
        <Route path="/reservations" element={<ReservationsPage />} />
        <Route path="/departs" element={<Navigate to="/departs/manifestes" replace />} />
        <Route path="/departs/manifestes" element={<ManifestesPage />} />
        <Route path="/departs/manifestes/:id" element={<ManifestePage />} />
        <Route path="/departs/versements" element={<VersementsPage />} />
        <Route path="/departs/quitus" element={<QuitusListePage />} />
        <Route path="/departs/quitus/:id" element={<QuitusPage />} />
        <Route path="/admin/api" element={<ApiGestionPage />} />
        <Route path="/admin/api/tiers/:id" element={<TiersFichePage />} />
        <Route path="/admin/sms" element={<Navigate to="/admin/sms/campagnes" replace />} />
        <Route path="/admin/sms/credits" element={<SmsCreditsPage />} />
        <Route path="/admin/sms/campagnes" element={<SmsCampagnesPage />} />
        <Route path="/rapport-cooperative" element={<RapportsPage />} />
        <Route path="/admin/api-reservation" element={<Navigate to="/admin/api" replace />} />
        <Route path="/manifestes" element={<Navigate to="/departs/manifestes" replace />} />
        <Route path="/parametres" element={<ComingSoon title="Paramètres" step="À préciser (couleurs des destinations, jours de week-end…)" />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
