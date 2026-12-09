import { isSensitiveClientele, type Clientele } from "@/config/universes";
import { SENSITIVE_EXTRA_GATED, VALIDATOR_GATED, type MissionStatus } from "@/config/mission-statuses";

export const ROLES = ["super_admin", "admin", "consultant", "collaborator", "validator", "client"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super administrateur",
  admin: "Administrateur NOAMIS",
  consultant: "Consultant",
  collaborator: "Collaborateur",
  validator: "Validateur",
  client: "Client",
};

export const STAFF_ROLES: readonly Role[] = ["super_admin", "admin", "consultant", "collaborator", "validator"];
const WRITE_ROLES: readonly Role[] = ["super_admin", "admin", "consultant", "collaborator"];
const VALIDATOR_ROLES: readonly Role[] = ["super_admin", "admin", "validator"];

/** Contexte d'autorisation d'une requête (toujours dérivé côté serveur). */
export interface Actor {
  userId: string;
  orgId: string;
  role: Role;
  name: string;
  /** Habilitation nominative pour les missions EXECUTIVE / PRIVATE. */
  sensitiveClearance: boolean;
  /** Pour le rôle client : l'unique fiche client à laquelle il est rattaché. */
  clientId: string | null;
  demo: boolean;
}

export class ForbiddenError extends Error {
  constructor(message = "Accès refusé") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export const isStaff = (a: Actor) => STAFF_ROLES.includes(a.role);
export const canWrite = (a: Actor) => WRITE_ROLES.includes(a.role);
export const isAdmin = (a: Actor) => a.role === "admin" || a.role === "super_admin";
export const isValidator = (a: Actor) => VALIDATOR_ROLES.includes(a.role);

/** Visibilité d'une clientèle : EXECUTIVE / PRIVATE exigent l'habilitation (même pour un admin). */
export function canSeeClientele(a: Actor, clientele: Clientele): boolean {
  if (!isStaff(a)) return false;
  return !isSensitiveClientele(clientele) || a.sensitiveClearance;
}

export function canViewClient(a: Actor, c: { id: string; orgId: string; clientele: Clientele }): boolean {
  if (c.orgId !== a.orgId) return false;
  if (a.role === "client") return a.clientId === c.id;
  return canSeeClientele(a, c.clientele);
}

export function canViewMission(a: Actor, m: { orgId: string; clientId: string; clientele: Clientele }): boolean {
  if (m.orgId !== a.orgId) return false;
  if (a.role === "client") return a.clientId === m.clientId;
  return canSeeClientele(a, m.clientele);
}

/** Étape réservée à un validateur / administrateur ? (validation humaine, renforcée si sensible) */
export function isGatedStatus(status: MissionStatus, clientele: Clientele): boolean {
  if (VALIDATOR_GATED.includes(status)) return true;
  return isSensitiveClientele(clientele) && SENSITIVE_EXTRA_GATED.includes(status);
}

export function canMoveMission(
  a: Actor,
  m: { orgId: string; clientId: string; clientele: Clientele },
  to: MissionStatus,
): boolean {
  if (!canViewMission(a, m)) return false;
  if (isGatedStatus(to, m.clientele)) return isValidator(a);
  return canWrite(a);
}

export function assert(condition: boolean, message?: string): asserts condition {
  if (!condition) throw new ForbiddenError(message);
}
