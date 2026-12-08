import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Coins,
  MonitorSmartphone,
  BarChart3,
  Building,
  FileCheck,
  Handshake,
  Inbox,
  Landmark,
  ShoppingBag,
  Store,
  Tags,
  ChevronDown,
  KeyRound,
  ShieldCheck,
  Wallet,
  Ticket,
  MapPin,
  Milestone,
  Network,
  Waypoints,
  Building2,
  Bus,
  CarFront,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  FileWarning,
  LayoutDashboard,
  LogOut,
  Menu,
  Route,
  Settings,
  UserRound,
  Users,
  X,
  MessageSquareText,
  Send,
} from "lucide-react";
import { ROLE_LABEL, useAuth } from "../auth";
import type { Role } from "../api";
import { ForcePassword } from "./ForcePassword";

interface NavItem {
  to: string;
  label: string;
  icon: typeof Route;
  badge?: string;
  children?: NavItem[];
  roles?: Role[]; // rôles autorisés (par défaut : tous sauf ORGANISATION et PARTENAIRE)
  gare?: boolean; // organisation : réservé aux gares
  end?: boolean; // lien actif seulement sur ce chemin exact
}

const ESPACE: Role[] = ["PARTENAIRE", "ORGANISATION"];

const NAV: NavItem[] = [
  // Espaces partenaire et organisation (gare) : même structure
  { to: "/espace", label: "Tableau de bord", icon: LayoutDashboard, roles: ESPACE, end: true },
  { to: "/espace/profil", label: "Mon espace", icon: Building2, roles: ESPACE },
  {
    to: "/mes-services",
    label: "Mes services",
    icon: Handshake,
    roles: ESPACE,
    children: [
      { to: "/espace/services", label: "Prestations proposées", icon: Store },
      { to: "/espace/points-vente", label: "Points de vente", icon: MapPin },
      { to: "/locaux", label: "Locaux et locations", icon: Building, roles: ["ORGANISATION"], gare: true },
      { to: "/espace/demandes", label: "Les demandes", icon: Inbox },
    ],
  },
  {
    to: "/espace-membres",
    label: "Membres",
    icon: Users,
    roles: ["PARTENAIRE"],
    children: [
      { to: "/espace/membres/vehicule", label: "Véhicules", icon: CarFront },
      { to: "/espace/membres/personne", label: "Personnes", icon: UserRound },
      { to: "/espace/membres/cooperative", label: "Coopératives", icon: Building },
      { to: "/espace/membres/bureau", label: "Personnel", icon: Users },
    ],
  },
  {
    to: "/espace-membres",
    label: "Membres",
    icon: Users,
    roles: ["ORGANISATION"],
    children: [
      { to: "/espace/membres/cooperative", label: "Coopératives", icon: Building },
      { to: "/espace/membres/vehicule", label: "Véhicules", icon: CarFront },
      { to: "/espace/membres/personne", label: "Chauffeurs et receveurs", icon: UserRound },
      { to: "/espace/membres/bureau", label: "Personnel", icon: Users },
    ],
  },
  {
    to: "/espace-planning",
    label: "Planning",
    icon: CalendarDays,
    roles: ESPACE,
    children: [
      { to: "/espace/planning-prestation", label: "Planning de prestation", icon: CalendarRange },
      { to: "/planning-equipe", label: "Planning de l'équipe", icon: CalendarDays },
      { to: "/planning-equipes", label: "Listes des equipes", icon: Users },
    ],
  },
  {
    to: "/espace-vente",
    label: "Vente",
    icon: ShoppingBag,
    roles: ESPACE,
    children: [
      { to: "/espace/commandes", label: "Les commandes", icon: Inbox },
      { to: "/espace/transactions", label: "Les transactions", icon: Coins },
      { to: "/espace/versements", label: "Versements", icon: Wallet },
    ],
  },
  { to: "/exploitation", label: "Exploitation", icon: ClipboardList, roles: ["ORGANISATION"], gare: true },
  { to: "/mon-materiel", label: "Mon matériel", icon: MonitorSmartphone, roles: ESPACE },
  { to: "/documents", label: "Mes documents", icon: FileCheck, roles: ESPACE },
  { to: "/admin/organisations", label: "Organisations", icon: Network, badge: "Admin", roles: ["ADMIN"] },
  {
    to: "/admin/services",
    label: "Services partenaires",
    icon: Handshake,
    badge: "Admin",
    roles: ["ADMIN"],
    children: [
      { to: "/admin/services/partenaires", label: "Partenaires et opérations", icon: Building },
      { to: "/admin/services/demandes", label: "Demandes", icon: Inbox },
      { to: "/admin/services/declarations", label: "Déclarations", icon: FileCheck },
      { to: "/admin/services/adherents", label: "Adhésions", icon: Users },
      { to: "/admin/services/rapport", label: "Rapport des paiements", icon: BarChart3 },
    ],
  },
  { to: "/admin/api", label: "Gestion des API", icon: KeyRound, badge: "Admin", roles: ["ADMIN"] },
  {
    to: "/admin/sms",
    label: "Campagnes SMS",
    icon: MessageSquareText,
    badge: "Admin",
    roles: ["ADMIN"],
    children: [
      { to: "/admin/sms/credits", label: "Crédits des coopératives", icon: Wallet },
      { to: "/admin/sms/campagnes", label: "Lancer une campagne", icon: Send },
    ],
  },
  { to: "/locaux", label: "Locaux des gares", icon: Building, badge: "Admin", roles: ["ADMIN"] },
  { to: "/exploitation", label: "Exploitation des gares", icon: ClipboardList, badge: "Admin", roles: ["ADMIN"] },
  { to: "/materiel", label: "Gestion du matériel", icon: MonitorSmartphone, badge: "Admin", roles: ["ADMIN"] },
  { to: "/mon-materiel", label: "Mon matériel", icon: MonitorSmartphone, roles: ["COOPERATIVE"] },
  { to: "/services", label: "Mes services", icon: Handshake, badge: "Nouveau", roles: ["COOPERATIVE"] },
  { to: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { to: "/cooperative", label: "Ma coopérative", icon: Landmark },
  {
    to: "/membres",
    label: "Membres",
    icon: Users,
    badge: "Nouveau",
    children: [
      { to: "/membres/proprietaires", label: "Propriétaires", icon: Users },
      { to: "/membres/chauffeurs", label: "Chauffeurs et receveurs", icon: UserRound },
      { to: "/membres/bureau", label: "Membres de bureau", icon: Building },
    ],
  },
  {
    to: "/reseau",
    label: "Réseau",
    icon: Network,
    badge: "Nouveau",
    children: [
      { to: "/reseau/villes", label: "Villes", icon: MapPin },
      { to: "/reseau/arrets", label: "Arrêts", icon: Milestone },
      { to: "/reseau/lignes", label: "Lignes", icon: Waypoints },
    ],
  },
  {
    to: "/cpp-pay",
    label: "Vente",
    icon: ShoppingBag,
    badge: "Nouveau",
    children: [
      { to: "/reservations", label: "Réservations", icon: Ticket, roles: ["ADMIN", "COOPERATIVE", "AGENT"] },
      { to: "/cpp-pay/catalogue", label: "Catalogue", icon: Store },
      { to: "/cpp-pay/categories", label: "Catégories de vente", icon: Tags, roles: ["ADMIN", "COOPERATIVE"] },
    ],
  },
  { to: "/vehicules", label: "Véhicules", icon: CarFront },
  {
    to: "/planning-menu",
    label: "Planning",
    icon: CalendarDays,
    children: [
      { to: "/planning", label: "Planning trajet", icon: CalendarDays },
      { to: "/planning-equipe", label: "Planning équipe", icon: Users },
      { to: "/planning-equipes", label: "Listes des equipes", icon: Users },
      { to: "/planning/modeles", label: "Modèles de planning", icon: CalendarRange },
      { to: "/modeles-vehicules", label: "Modèles de véhicules", icon: Bus },
    ],
  },
  {
    to: "/departs",
    label: "Départs",
    icon: ClipboardList,
    badge: "Nouveau",
    roles: ["ADMIN", "COOPERATIVE", "AGENT"],
    children: [
      { to: "/departs/manifestes", label: "Manifestes", icon: ClipboardList },
      { to: "/departs/versements", label: "Versements", icon: Wallet },
      { to: "/departs/quitus", label: "Quitus", icon: ShieldCheck },
    ],
  },
  { to: "/documents", label: "Gestion des documents", icon: FileCheck, roles: ["ADMIN", "COOPERATIVE"] },
  { to: "/rapport-cooperative", label: "Rapport coopérative", icon: BarChart3 },
  { to: "/parametres", label: "Paramètres", icon: Settings },
];

/** Les comptes partenaire et organisation ne voient que leur espace. */
function visibleFor(item: NavItem, role?: Role) {
  if (!role) return false;
  if (item.roles) return item.roles.includes(role);
  if (role === "ORGANISATION" || role === "PARTENAIRE") return false;
  return true;
}

export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-xs font-bold text-white">CPP</span>
      <div className="leading-tight">
        <div className={`text-sm font-bold ${light ? "text-white" : "text-neutral-900"}`}>CPP-Transport</div>
        <div className="text-[11px] uppercase tracking-wider text-brand">Mobilité Madagascar</div>
      </div>
    </div>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  async function onLogout() {
    await logout();
    navigate("/login");
  }

  const linkCls = (isActive: boolean, sub = false) =>
    `flex items-center gap-3 rounded-lg px-3 ${sub ? "py-2" : "py-2.5"} text-sm font-medium transition ${
      isActive ? "bg-brand text-white" : "text-neutral-300 hover:bg-white/10 hover:text-white"
    }`;

  const sidebar = (
    <nav aria-label="Menu principal" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3">
      {NAV.filter((item) => visibleFor(item, user?.role) && (!item.gare || user?.organisationType === "GARE")).map((item) =>
        item.children ? (
          <NavGroup key={`${item.to}-${item.label}`} item={item} onNavigate={() => setOpen(false)} linkCls={linkCls} />
        ) : (
          <NavLink key={`${item.to}-${item.label}`} to={item.to} end={item.end} onClick={() => setOpen(false)} className={({ isActive }) => linkCls(isActive)}>
            <item.icon className="h-4 w-4 shrink-0" aria-hidden />
            {item.label}
            {item.badge && <span className="ml-auto rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase">{item.badge}</span>}
          </NavLink>
        ),
      )}
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      {/* Menu latéral — fixe sur grand écran, tiroir sur mobile (agents en gare) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden h-screen w-60 shrink-0 flex-col overflow-hidden bg-ink lg:flex">
        <div className="shrink-0 border-b border-white/10 p-4">
          <Logo light />
        </div>
        {sidebar}
        <p className="shrink-0 p-4 text-[11px] text-neutral-500">Version 0.1.0 · Powered by Cpp-system</p>
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="relative flex h-dvh max-h-dvh w-64 flex-col overflow-hidden bg-ink">
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 p-4">
              <Logo light />
              <button aria-label="Fermer le menu" className="text-neutral-400" onClick={() => setOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:ml-60">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-neutral-200 bg-white px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button aria-label="Ouvrir le menu" className="lg:hidden" onClick={() => setOpen(true)}>
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-semibold text-neutral-700">{user?.cooperativeName ?? user?.organisationNom ?? user?.partenaireNom ?? "Réseau CPP"}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-semibold">{user?.displayName}</div>
              <div className="text-xs text-neutral-500">{user && ROLE_LABEL[user.role]}</div>
            </div>
            <button className="btn-ghost" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Se déconnecter</span>
            </button>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
        <ForcePassword />
      </div>
    </div>
  );
}

/** Sous-menus vers la même page avec des onglets différents (?onglet=…) : un seul est surligné. */
function actifAvecQuery(to: string, freres: NavItem[], search: string) {
  const [chemin, query] = to.split("?");
  if (query) return search.includes(query);
  return !freres.some((f) => f.to.startsWith(`${chemin}?`) && search.includes(f.to.split("?")[1]));
}

function NavGroup({ item, onNavigate, linkCls }: { item: NavItem; onNavigate: () => void; linkCls: (active: boolean, sub?: boolean) => string }) {
  const { pathname, search } = useLocation();
  const { user } = useAuth();
  const inside = pathname.startsWith(item.to) || !!item.children?.some((c) => pathname === c.to || pathname.startsWith(`${c.to}/`));
  const [open, setOpen] = useState(inside);
  const expanded = open || inside;
  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setOpen(!expanded)}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${inside ? "text-white" : "text-neutral-300 hover:bg-white/10 hover:text-white"}`}
      >
        <item.icon className="h-4 w-4 shrink-0" aria-hidden />
        {item.label}
        {item.badge && <span className="ml-auto rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase">{item.badge}</span>}
        <ChevronDown className={`h-4 w-4 shrink-0 transition ${item.badge ? "" : "ml-auto"} ${expanded ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {expanded && (
        <div className="ml-4 mt-1 flex flex-col gap-1 border-l border-white/10 pl-2">
          {item.children!.filter((c) => (!c.roles || (!!user && c.roles.includes(user.role))) && (!c.gare || user?.organisationType === "GARE")).map((c) => (
            <NavLink key={c.to} to={c.to} onClick={onNavigate} className={({ isActive }) => linkCls(isActive && actifAvecQuery(c.to, item.children!, search), true)}>
              <c.icon className="h-4 w-4 shrink-0" aria-hidden />
              {c.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
