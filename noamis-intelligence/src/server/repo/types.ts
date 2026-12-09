import type { Actor } from "@/lib/permissions";
import type { Clientele } from "@/config/universes";
import type { MissionStatus } from "@/config/mission-statuses";
import type { ClientInput } from "@/lib/schemas";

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
  /** Journalise un évènement applicatif (connexion, accès…). En mode Supabase : via service role. */
  recordEvent(actor: Actor, entry: Pick<AuditEntry, "action" | "entityType" | "entityId" | "metadata">): Promise<void>;
}
