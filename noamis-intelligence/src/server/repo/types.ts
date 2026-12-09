import type { Actor } from "@/lib/permissions";
import type { Clientele } from "@/config/universes";
import type { MissionStatus } from "@/config/mission-statuses";
import type { ClientInput, ObservationInput, RiskInput, ScenarioInput } from "@/lib/schemas";
import type { Thresholds } from "@/lib/risk";
import type { Answers } from "@/lib/questionnaires";
import type { Formula, Offer } from "@/lib/recommendation";

export interface Client {
  id: string;
  orgId: string;
  reference: string;
  kind: "company" | "individual";
  displayName: string;
  companyName?: string;
  email?: string;
  phone?: string;
  address?: string;
  postalCode?: string;
  city?: string;
  clientele: Clientele;
  lifecycle: "prospect" | "client" | "archived";
  source?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Mission {
  id: string;
  orgId: string;
  clientId: string;
  reference: string;
  title: string;
  description?: string;
  clientele: Clientele;
  status: MissionStatus;
  ownerId?: string;
  ownerName?: string;
  indicativeBudgetCents?: number;
  dueDate?: string;
  confidentiality: "standard" | "confidential" | "strict";
  recommendedOffer?: Offer;
  offerFormula?: Formula;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEntry {
  id: string;
  orgId: string;
  actorId?: string;
  actorName?: string;
  action: string;
  entityType: string;
  entityId?: string;
  missionId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Risk {
  id: string;
  orgId: string;
  missionId: string;
  description: string;
  source?: string;
  justification?: string;
  probability?: number;
  impact?: number;
  confidence?: "low" | "medium" | "high";
  existingMeasures?: string;
  proposedMeasures?: string;
  residualRisk?: number;
  validatedById?: string;
  validatedByName?: string;
  validatedAt?: string;
  createdAt: string;
}

export interface Observation {
  id: string;
  orgId: string;
  missionId: string;
  kind: ObservationInput["kind"];
  content: string;
  location?: string;
  createdAt: string;
}

export type ScenarioStatus = "draft" | "ai_generated" | "to_review" | "validated" | "rejected";
export interface Scenario {
  id: string;
  orgId: string;
  missionId: string;
  level: ScenarioInput["level"];
  objectives?: string;
  principles?: string;
  organizationalMeasures?: string;
  technicalFamilies: string[];
  constraints?: string;
  indicativeBudgetCents?: number;
  advantages?: string;
  limits?: string;
  verifications?: string;
  status: ScenarioStatus;
  validatedAt?: string;
  updatedAt: string;
}

export interface AiRun {
  id: string;
  orgId: string;
  missionId?: string;
  actorId?: string;
  agent: string;
  provider: string;
  model?: string;
  status: "completed" | "failed" | "blocked";
  inputTokens: number | null;
  outputTokens: number | null;
  /** null = coût non évalué (tarif non configuré). */
  costCents: number | null;
  createdAt: string;
}

export interface NewMission {
  clientId: string;
  clientele: Clientele;
  title: string;
  description?: string;
  indicativeBudgetCents?: number;
  dueDate?: string;
}

/**
 * Accès aux données. Les implémentations garantissent l'isolation par organisation ;
 * les règles métier (rôles, habilitations) sont appliquées par `services.ts`
 * ET, en mode Supabase, par la base elle-même (RLS + triggers).
 */
export interface Repository {
  readonly kind: "demo" | "supabase";
  listClients(actor: Actor): Promise<Client[]>;
  getClient(actor: Actor, id: string): Promise<Client | null>;
  createClient(actor: Actor, input: ClientInput): Promise<Client>;
  listMissions(actor: Actor): Promise<Mission[]>;
  getMission(actor: Actor, id: string): Promise<Mission | null>;
  createMission(actor: Actor, input: NewMission): Promise<Mission>;
  updateMissionStatus(actor: Actor, id: string, status: MissionStatus): Promise<Mission>;
  listAudit(actor: Actor, limit: number): Promise<AuditEntry[]>;
  listRisks(actor: Actor, missionId: string): Promise<Risk[]>;
  createRisk(actor: Actor, missionId: string, input: RiskInput): Promise<Risk>;
  /** Toute modification d'un risque retire sa validation. */
  updateRisk(actor: Actor, id: string, input: RiskInput): Promise<Risk>;
  validateRisk(actor: Actor, id: string): Promise<Risk>;
  listObservations(actor: Actor, missionId: string): Promise<Observation[]>;
  createObservation(actor: Actor, missionId: string, input: ObservationInput): Promise<Observation>;
  listScenarios(actor: Actor, missionId: string): Promise<Scenario[]>;
  upsertScenario(actor: Actor, missionId: string, input: ScenarioInput, status: ScenarioStatus): Promise<Scenario>;
  validateScenario(actor: Actor, id: string): Promise<Scenario>;
  getQualification(actor: Actor, missionId: string): Promise<Answers | null>;
  saveQualification(actor: Actor, missionId: string, clientele: Clientele, answers: Answers): Promise<void>;
  setMissionOffer(actor: Actor, missionId: string, offer: Offer | null, formula: Formula | null, reason?: string): Promise<Mission>;
  recordAiRun(actor: Actor, run: Omit<AiRun, "id" | "orgId" | "createdAt">): Promise<void>;
  listAiRuns(actor: Actor, sinceIso: string): Promise<AiRun[]>;
  getThresholds(actor: Actor): Promise<Thresholds | null>;
  setThresholds(actor: Actor, t: Thresholds): Promise<void>;
  /** Journalise un évènement applicatif (connexion, accès…). En mode Supabase : via service role. */
  recordEvent(actor: Actor, entry: Pick<AuditEntry, "action" | "entityType" | "entityId" | "metadata">): Promise<void>;
}
