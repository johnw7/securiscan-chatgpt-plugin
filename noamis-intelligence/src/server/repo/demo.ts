import { randomUUID } from "node:crypto";
import type { Actor } from "@/lib/permissions";
import type { ClientInput } from "@/lib/schemas";
import type { MissionStatus } from "@/config/mission-statuses";
import { DEMO_USERS, seedClients, seedMissions } from "../demo-data";
import type { AuditEntry, Client, Mission, NewMission, Repository } from "./types";

interface Store {
  clients: Client[];
  missions: Mission[];
  audit: AuditEntry[];
}

const g = globalThis as unknown as { __noamisDemoStore?: Store };

function store(): Store {
  if (!g.__noamisDemoStore) g.__noamisDemoStore = { clients: seedClients(), missions: seedMissions(), audit: [] };
  return g.__noamisDemoStore;
}

export function resetDemoStore() {
  g.__noamisDemoStore = undefined;
}

const now = () => new Date().toISOString();

function nextRef(prefix: "CLI" | "NOA", orgId: string, items: { orgId: string; reference: string }[]): string {
  const year = new Date().getFullYear();
  const max = items
    .filter((i) => i.orgId === orgId && i.reference.startsWith(`${prefix}-${year}-`))
    .reduce((acc, i) => Math.max(acc, Number(i.reference.split("-")[2])), 0);
  return `${prefix}-${year}-${String(max + 1).padStart(3, "0")}`;
}

function log(actor: Actor, action: string, entityType: string, entityId: string | undefined, metadata: Record<string, unknown>, missionId?: string) {
  store().audit.unshift({
    id: randomUUID(), orgId: actor.orgId, actorId: actor.userId, actorName: actor.name,
    action, entityType, entityId, missionId, metadata, createdAt: now(),
  });
}

export const demoRepository: Repository = {
  kind: "demo",

  async listClients(actor) {
    return store().clients.filter((c) => c.orgId === actor.orgId).map((c) => ({ ...c }));
  },
  async getClient(actor, id) {
    const c = store().clients.find((x) => x.id === id && x.orgId === actor.orgId);
    return c ? { ...c } : null;
  },
  async createClient(actor, input: ClientInput) {
    const s = store();
    const client: Client = {
      id: randomUUID(), orgId: actor.orgId, reference: nextRef("CLI", actor.orgId, s.clients),
      kind: input.kind, displayName: input.displayName, companyName: input.companyName, email: input.email,
      phone: input.phone, address: input.address, postalCode: input.postalCode, city: input.city,
      clientele: input.clientele, lifecycle: input.lifecycle, source: input.source,
      createdAt: now(), updatedAt: now(),
    };
    s.clients.push(client);
    log(actor, "insert", "clients", client.id, { changed: ["*"] });
    return { ...client };
  },

  async listMissions(actor) {
    return store().missions.filter((m) => m.orgId === actor.orgId).map((m) => ({ ...m }));
  },
  async getMission(actor, id) {
    const m = store().missions.find((x) => x.id === id && x.orgId === actor.orgId);
    return m ? { ...m } : null;
  },
  async createMission(actor, input: NewMission) {
    const s = store();
    const client = s.clients.find((c) => c.id === input.clientId && c.orgId === actor.orgId);
    if (!client) throw new Error("Client introuvable");
    if (client.clientele !== input.clientele) throw new Error("La clientèle de la mission doit correspondre à celle du client");
    const mission: Mission = {
      id: randomUUID(), orgId: actor.orgId, clientId: client.id, reference: nextRef("NOA", actor.orgId, s.missions),
      title: input.title, description: input.description, clientele: input.clientele,
      status: "nouveau_prospect", ownerId: actor.userId, ownerName: actor.name,
      indicativeBudgetCents: input.indicativeBudgetCents, dueDate: input.dueDate,
      confidentiality: input.clientele === "executive" || input.clientele === "private" ? "strict" : "standard",
      createdAt: now(), updatedAt: now(),
    };
    s.missions.push(mission);
    log(actor, "insert", "missions", mission.id, { changed: ["*"] }, mission.id);
    return { ...mission };
  },
  async updateMissionStatus(actor, id, status: MissionStatus) {
    const m = store().missions.find((x) => x.id === id && x.orgId === actor.orgId);
    if (!m) throw new Error("Mission introuvable");
    const from = m.status;
    m.status = status;
    m.updatedAt = now();
    log(actor, "update", "missions", m.id, { changed: ["status"], status_from: from, status_to: status }, m.id);
    return { ...m };
  },

  async listAudit(actor, limit) {
    return store().audit.filter((e) => e.orgId === actor.orgId).slice(0, limit);
  },
  async recordEvent(actor, entry) {
    log(actor, entry.action, entry.entityType, entry.entityId, entry.metadata);
  },
};

export { DEMO_USERS };
