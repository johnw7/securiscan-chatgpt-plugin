import { CLIENTELES, type Clientele } from "@/config/universes";
import { MISSION_STATUSES, STATUS_LABELS, type MissionStatus } from "@/config/mission-statuses";
import type { DashboardFilters } from "./schemas";
import type { Client, Mission } from "@/server/repo/types";

const PERIOD_DAYS = { "30d": 30, "90d": 90, "365d": 365 } as const;

export interface Kpi {
  key: string;
  label: string;
  /** null = fonctionnalité non encore disponible (jamais de chiffre inventé). */
  value: number | null;
  /** Libellé prioritaire sur `value` (ex. « 12 345 tokens · coût non évalué »). */
  display?: string;
  availableFrom?: string;
  hint?: string;
}

export interface DashboardData {
  kpis: Kpi[];
  byStatus: { status: MissionStatus; label: string; count: number }[];
  byClientele: { clientele: Clientele; count: number }[];
  upcoming: Mission[];
  totalMissions: number;
}

const ACTIVE_EXCLUDED: MissionStatus[] = ["nouveau_prospect", "cloture"];
const inStatus = (ms: Mission[], ...st: MissionStatus[]) => ms.filter((m) => st.includes(m.status)).length;

export function computeDashboard(
  clients: Client[],
  missions: Mission[],
  filters: DashboardFilters,
  now: Date = new Date(),
  ai?: { runs: number; inputTokens: number; outputTokens: number; costCents: number | null },
): DashboardData {
  const since = filters.period === "all" ? null : now.getTime() - PERIOD_DAYS[filters.period] * 86_400_000;
  const inPeriod = (iso: string) => since === null || new Date(iso).getTime() >= since;

  const fm = missions.filter(
    (m) => inPeriod(m.createdAt) && (!filters.clientele || m.clientele === filters.clientele) && (!filters.status || m.status === filters.status),
  );
  const fc = clients.filter((c) => (!filters.clientele || c.clientele === filters.clientele) && inPeriod(c.createdAt));

  const horizon = now.getTime() + 30 * 86_400_000;
  const upcoming = fm
    .filter((m) => m.dueDate && m.status !== "cloture" && new Date(m.dueDate).getTime() <= horizon)
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1));

  const kpis: Kpi[] = [
    { key: "clients", label: "Clients", value: fc.filter((c) => c.lifecycle === "client").length },
    { key: "prospects", label: "Prospects à qualifier", value: fc.filter((c) => c.lifecycle === "prospect").length },
    { key: "active", label: "Missions actives", value: fm.filter((m) => !ACTIVE_EXCLUDED.includes(m.status)).length },
    { key: "diagnostics", label: "Diagnostics en cours", value: inStatus(fm, "audit", "analyse") },
    { key: "validate", label: "Dossiers à valider", value: inStatus(fm, "validation_preconisations", "validation_finale") },
    { key: "design", label: "Projets en conception", value: inStatus(fm, "conception") },
    { key: "simulations", label: "Simulations en cours", value: inStatus(fm, "simulation_visuelle") },
    { key: "videos", label: "Vidéos disponibles", value: null, availableFrom: "Phase 5" },
    { key: "deliver", label: "Documents à remettre", value: inStatus(fm, "preparation_documentaire", "livraison") },
    { key: "deadlines", label: "Échéances (30 jours)", value: upcoming.length },
    { key: "proposals", label: "Propositions commerciales", value: inStatus(fm, "proposition_accompagnement") },
    { key: "revenue", label: "Chiffre d’affaires enregistré", value: null, availableFrom: "Phase 3" },
    aiKpi(ai),
  ];

  return {
    kpis,
    byStatus: MISSION_STATUSES.map((status) => ({ status, label: STATUS_LABELS[status], count: fm.filter((m) => m.status === status).length })),
    byClientele: CLIENTELES.map((clientele) => ({ clientele, count: fm.filter((m) => m.clientele === clientele).length })),
    upcoming: upcoming.slice(0, 6),
    totalMissions: fm.length,
  };
}

function aiKpi(ai?: { runs: number; inputTokens: number; outputTokens: number; costCents: number | null }): Kpi {
  const label = "Consommation IA (mois)";
  if (!ai) return { key: "ai", label, value: null, availableFrom: "données indisponibles" };
  const tokens = ai.inputTokens + ai.outputTokens;
  const cost = ai.costCents === null ? "coût non évalué (tarif non configuré)" : `${(ai.costCents / 100).toFixed(2).replace(".", ",")} €`;
  return { key: "ai", label, value: ai.runs, display: `${ai.runs} exéc. · ${tokens.toLocaleString("fr-FR")} tokens`, hint: cost };
}
