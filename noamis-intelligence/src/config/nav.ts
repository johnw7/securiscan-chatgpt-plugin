import {
  Bot, Building2, CalendarDays, ClipboardCheck, Compass, Cuboid, FileText, FolderKanban, Gauge, Globe2, Handshake,
  Library, LayoutTemplate, Layers, ListChecks, Camera, Clapperboard, Calculator, ScrollText, ScanSearch, Settings2,
  ShieldAlert, Sparkles, Users, UserSearch, Receipt, UserCog, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Absent = disponible. Sinon : phase du plan de développement où la fonctionnalité est livrée. */
  phase?: number;
  summary?: string;
  staffOnly?: boolean;
  adminOnly?: boolean;
}
export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    title: "Pilotage",
    items: [
      { label: "Tableau de bord", href: "/", icon: Gauge, staffOnly: true },
      { label: "Assistant IA NOAMIS", href: "/assistant", icon: Bot, phase: 2, staffOnly: true, summary: "Assistant conversationnel NOAMIS CORE : analyse de dossiers, questions de qualification, scénarios, budgets — sur les dossiers autorisés uniquement, avec validation avant toute action sensible." },
    ],
  },
  {
    title: "Clientèle",
    items: [
      { label: "Prospects", href: "/clients?lifecycle=prospect", icon: UserSearch, staffOnly: true },
      { label: "Clients", href: "/clients", icon: Users, staffOnly: true },
      { label: "Missions", href: "/missions", icon: FolderKanban },
      { label: "Univers métiers", href: "/univers", icon: Layers, staffOnly: true },
      { label: "Qualification intelligente", href: "/qualification", icon: Sparkles, phase: 2, staffOnly: true, summary: "Agent NOAMIS CONCIERGE : fiche de qualification structurée, moteur de recommandation commerciale (offres et formules) et questionnaires dynamiques." },
    ],
  },
  {
    title: "Études",
    items: [
      { label: "Audits et diagnostics", href: "/audits", icon: ClipboardCheck, phase: 2, staffOnly: true, summary: "Agent NOAMIS AUDITOR : checklists, grilles d’observation, fiches de visite, synthèses d’audit." },
      { label: "Analyse des risques", href: "/risques", icon: ShieldAlert, phase: 2, staffOnly: true, summary: "Matrice configurable probabilité × impact (1–5), « non évalué » si l’information manque, validation du consultant." },
      { label: "Conception de sûreté", href: "/conception", icon: Compass, phase: 2, staffOnly: true, summary: "Agent NOAMIS ARCHITECT : scénarios Essentiel / Renforcé / Complet à partir de conclusions validées." },
    ],
  },
  {
    title: "Studios",
    items: [
      { label: "Studio photographique", href: "/studio-photo", icon: Camera, phase: 4, staffOnly: true, summary: "Import de photographies et plans autorisés, annotation, simulation conceptuelle, comparateur avant/après." },
      { label: "Studio 3D", href: "/studio-3d", icon: Cuboid, phase: 4, staffOnly: true, summary: "Visualisation 3D conceptuelle (non dimensionnée) des aménagements." },
      { label: "Studio vidéo", href: "/studio-video", icon: Clapperboard, phase: 5, staffOnly: true, summary: "NOAMIS SECURITY VISION : storyboard, script, narration, montage et export MP4 de 30 à 120 secondes." },
    ],
  },
  {
    title: "Livrables",
    items: [
      { label: "Générateur de dossiers", href: "/dossiers", icon: FileText, phase: 3, staffOnly: true, summary: "Dossier de Sûreté (26 sections) et modèles NOA-01 à NOA-16, éditeur, versions, validation, export PDF/Word." },
      { label: "Cahiers des charges", href: "/cahiers-des-charges", icon: ScrollText, phase: 3, staffOnly: true, summary: "Génération et édition des cahiers des charges à partir des préconisations validées." },
      { label: "Budgets", href: "/budgets", icon: Calculator, phase: 3, staffOnly: true, summary: "Budgets prévisionnels distinguant honoraires, équipements, installation, maintenance, abonnements et TVA." },
      { label: "Analyse des devis", href: "/devis", icon: Receipt, phase: 6, staffOnly: true, summary: "Import de devis PDF, extraction des lignes, tableau comparatif et aide à la décision." },
      { label: "Prestataires", href: "/prestataires", icon: Building2, phase: 6, staffOnly: true, summary: "Annuaire des fournisseurs et prestataires, suivi et critères de sélection." },
      { label: "Propositions commerciales", href: "/propositions", icon: Handshake, phase: 3, staffOnly: true, summary: "Propositions d’accompagnement et propositions commerciales (NOA-02, NOA-03)." },
    ],
  },
  {
    title: "Suivi",
    items: [
      { label: "Suivi des projets", href: "/suivi", icon: ListChecks, phase: 6, staffOnly: true, summary: "Agent NOAMIS MANAGER : tâches, échéances, décisions, rapports d’avancement, bilan de mission." },
      { label: "Calendrier", href: "/calendrier", icon: CalendarDays, phase: 6, staffOnly: true, summary: "Rendez-vous et échéances des missions, synchronisation calendrier." },
    ],
  },
  {
    title: "Connaissances",
    items: [
      { label: "Base de connaissances", href: "/connaissances", icon: Library, phase: 6, staffOnly: true, summary: "RAG propriétaire : import, indexation, recherche sémantique et par mots-clés, citations des sources, droits d’accès." },
      { label: "Modèles documentaires", href: "/modeles", icon: LayoutTemplate, phase: 3, staffOnly: true, summary: "Modèles NOA-01 à NOA-16 aux couleurs NOAMIS." },
    ],
  },
  {
    title: "Portail",
    items: [
      { label: "Espace client", href: "/espace-client", icon: Globe2, phase: 6, summary: "Portail sécurisé : missions, dépôt de documents, validation des propositions, messagerie." },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Administration", href: "/administration", icon: UserCog, adminOnly: true },
      { label: "Paramètres IA", href: "/parametres-ia", icon: Settings2, phase: 2, adminOnly: true, summary: "Fournisseurs approuvés, limites mensuelles, alertes budgétaires, confirmation des générations coûteuses." },
      { label: "Journal d’activité", href: "/journal", icon: ScanSearch, adminOnly: true },
    ],
  },
];

export const PLACEHOLDERS = NAV.flatMap((g) => g.items).filter((i) => i.phase);
export const PHASE_NAMES: Record<number, string> = {
  1: "Socle", 2: "Intelligence métier", 3: "Documents", 4: "Vision", 5: "Cinéma", 6: "Automatisation", 7: "Production",
};
