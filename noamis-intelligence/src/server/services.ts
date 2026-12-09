import "server-only";
import {
  assert, canMoveMission, canSeeClientele, canViewClient, canViewMission, canWrite, isAdmin, isGatedStatus, isStaff,
  ForbiddenError, type Actor,
} from "@/lib/permissions";
import { computeDashboard } from "@/lib/dashboard";
import { clientInputSchema, dashboardFiltersSchema, missionInputSchema, type ClientInput, type MissionInput } from "@/lib/schemas";
import type { MissionStatus } from "@/config/mission-statuses";
import { repositoryFor } from "./session";
import type { AuditEntry, Client, Mission } from "./repo/types";

/*
 * Couche de services : TOUT accès aux données depuis l'interface passe ici.
 * Chaque fonction (1) applique les règles d'autorisation côté serveur, (2) filtre les résultats
 * selon l'habilitation (défense en profondeur : la RLS fait de même côté base).
 */

export async function listClients(actor: Actor): Promise<Client[]> {
  const all = await repositoryFor(actor).listClients(actor);
  return all.filter((c) => canViewClient(actor, c));
}

export async function getClient(actor: Actor, id: string): Promise<Client | null> {
  const c = await repositoryFor(actor).getClient(actor, id);
  return c && canViewClient(actor, c) ? c : null;
}

export async function createClient(actor: Actor, raw: unknown): Promise<Client> {
  assert(canWrite(actor), "Création de client non autorisée pour votre rôle");
  const input: ClientInput = clientInputSchema.parse(raw);
  assert(canSeeClientele(actor, input.clientele), "Habilitation requise pour cette clientèle");
  return repositoryFor(actor).createClient(actor, input);
}

export async function listMissions(actor: Actor): Promise<Mission[]> {
  const all = await repositoryFor(actor).listMissions(actor);
  return all.filter((m) => canViewMission(actor, m));
}

export async function getMission(actor: Actor, id: string): Promise<Mission | null> {
  const m = await repositoryFor(actor).getMission(actor, id);
  return m && canViewMission(actor, m) ? m : null;
}

export async function createMission(actor: Actor, raw: unknown): Promise<Mission> {
  assert(canWrite(actor), "Création de mission non autorisée pour votre rôle");
  const input: MissionInput = missionInputSchema.parse(raw);
  const client = await getClient(actor, input.clientId);
  assert(!!client, "Client introuvable ou non autorisé");
  assert(canSeeClientele(actor, client.clientele), "Habilitation requise pour cette clientèle");
  return repositoryFor(actor).createMission(actor, {
    clientId: client.id,
    clientele: client.clientele,
    title: input.title,
    description: input.description,
    indicativeBudgetCents: input.indicativeBudgetEuros === undefined ? undefined : Math.round(input.indicativeBudgetEuros * 100),
    dueDate: input.dueDate,
  });
}

export async function moveMission(actor: Actor, missionId: string, to: MissionStatus): Promise<Mission> {
  const mission = await getMission(actor, missionId);
  assert(!!mission, "Mission introuvable ou non autorisée");
  if (!canMoveMission(actor, mission, to)) {
    throw new ForbiddenError(
      isGatedStatus(to, mission.clientele)
        ? "Cette étape de validation est réservée à un validateur ou à un administrateur"
        : "Modification non autorisée pour votre rôle",
    );
  }
  return repositoryFor(actor).updateMissionStatus(actor, mission.id, to);
}

export async function getDashboard(actor: Actor, rawFilters: unknown) {
  assert(isStaff(actor), "Tableau de bord réservé au personnel NOAMIS");
  const filters = dashboardFiltersSchema.parse(rawFilters);
  const [clients, missions] = await Promise.all([listClients(actor), listMissions(actor)]);
  return { filters, data: computeDashboard(clients, missions, filters), demo: actor.demo };
}

export async function listAudit(actor: Actor, limit = 100): Promise<AuditEntry[]> {
  assert(isAdmin(actor), "Journal d’activité réservé aux administrateurs");
  return repositoryFor(actor).listAudit(actor, limit);
}

export async function recordLogin(actor: Actor): Promise<void> {
  await repositoryFor(actor).recordEvent(actor, { action: "login", entityType: "session", entityId: actor.userId, metadata: { role: actor.role } });
}
