import { randomUUID } from "node:crypto";
import type { Actor } from "@/lib/permissions";
import type { ClientInput, ObservationInput, RiskInput, ScenarioInput } from "@/lib/schemas";
import type { Thresholds } from "@/lib/risk";
import type { Answers } from "@/lib/questionnaires";
import type { MissionStatus } from "@/config/mission-statuses";
import { DEMO_USERS, seedClients, seedMissions, seedRisks } from "../demo-data";
import type { AiRun, AuditEntry, Client, Mission, NewMission, Observation, Repository, Risk, Scenario } from "./types";

interface Store {
  clients: Client[];
  missions: Mission[];
  audit: AuditEntry[];
  risks: Risk[];
  observations: Observation[];
  scenarios: Scenario[];
  qualifications: Map<string, Answers>;
  aiRuns: AiRun[];
  thresholds: Map<string, Thresholds>;
}

const g = globalThis as unknown as { __noamisDemoStore?: Store };

function store(): Store {
  if (!g.__noamisDemoStore) g.__noamisDemoStore = {
      clients: seedClients(), missions: seedMissions(), audit: [], risks: seedRisks(), observations: [], scenarios: [],
      qualifications: new Map(), aiRuns: [], thresholds: new Map(),
    };
  return g.__noamisDemoStore;
}

export function resetDemoStore() {
  g.__noamisDemoStore = undefined;
}

const now = () => new Date().toISOString();

function riskFields(i: RiskInput) {
  return {
    description: i.description, source: i.source, justification: i.justification, probability: i.probability,
    impact: i.impact, confidence: i.confidence, existingMeasures: i.existingMeasures,
    proposedMeasures: i.proposedMeasures, residualRisk: i.residualRisk,
  };
}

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


  async listRisks(actor, missionId) {
    return store().risks.filter((r) => r.orgId === actor.orgId && r.missionId === missionId).map((r) => ({ ...r }));
  },
  async createRisk(actor, missionId, input: RiskInput) {
    const r: Risk = { id: randomUUID(), orgId: actor.orgId, missionId, createdAt: now(), ...riskFields(input) };
    store().risks.push(r);
    log(actor, "insert", "risks", r.id, { changed: ["*"] }, missionId);
    return { ...r };
  },
  async updateRisk(actor, id, input: RiskInput) {
    const r = store().risks.find((x) => x.id === id && x.orgId === actor.orgId);
    if (!r) throw new Error("Risque introuvable");
    Object.assign(r, riskFields(input), { validatedById: undefined, validatedByName: undefined, validatedAt: undefined });
    log(actor, "update", "risks", r.id, { changed: ["content", "validation_reset"] }, r.missionId);
    return { ...r };
  },
  async validateRisk(actor, id) {
    const r = store().risks.find((x) => x.id === id && x.orgId === actor.orgId);
    if (!r) throw new Error("Risque introuvable");
    r.validatedById = actor.userId;
    r.validatedByName = actor.name;
    r.validatedAt = now();
    log(actor, "update", "risks", r.id, { changed: ["validated_by", "validated_at"] }, r.missionId);
    return { ...r };
  },
  async listObservations(actor, missionId) {
    return store().observations.filter((o) => o.orgId === actor.orgId && o.missionId === missionId).map((o) => ({ ...o }));
  },
  async createObservation(actor, missionId, input: ObservationInput) {
    const o: Observation = { id: randomUUID(), orgId: actor.orgId, missionId, kind: input.kind, content: input.content, location: input.location, createdAt: now() };
    store().observations.push(o);
    return { ...o };
  },
  async listScenarios(actor, missionId) {
    return store().scenarios.filter((x) => x.orgId === actor.orgId && x.missionId === missionId).map((x) => ({ ...x }));
  },
  async upsertScenario(actor, missionId, input: ScenarioInput, status) {
    const st = store();
    let sc = st.scenarios.find((x) => x.orgId === actor.orgId && x.missionId === missionId && x.level === input.level);
    const fields = {
      objectives: input.objectives, principles: input.principles, organizationalMeasures: input.organizationalMeasures,
      technicalFamilies: input.technicalFamilies, constraints: input.constraints,
      indicativeBudgetCents: input.indicativeBudgetEuros === undefined ? undefined : Math.round(input.indicativeBudgetEuros * 100),
      advantages: input.advantages, limits: input.limits, verifications: input.verifications,
    };
    if (sc) Object.assign(sc, fields, { status, validatedAt: undefined, updatedAt: now() });
    else {
      sc = { id: randomUUID(), orgId: actor.orgId, missionId, level: input.level, ...fields, status, updatedAt: now() };
      st.scenarios.push(sc);
    }
    log(actor, "update", "protection_scenarios", sc.id, { changed: ["content", "status"] }, missionId);
    return { ...sc };
  },
  async validateScenario(actor, id) {
    const sc = store().scenarios.find((x) => x.id === id && x.orgId === actor.orgId);
    if (!sc) throw new Error("Scénario introuvable");
    sc.status = "validated";
    sc.validatedAt = now();
    sc.updatedAt = now();
    log(actor, "update", "protection_scenarios", sc.id, { changed: ["status"], status_to: "validated" }, sc.missionId);
    return { ...sc };
  },
  async getQualification(actor, missionId) {
    return store().qualifications.get(`${actor.orgId}:${missionId}`) ?? null;
  },
  async saveQualification(actor, missionId, _clientele, answers) {
    store().qualifications.set(`${actor.orgId}:${missionId}`, answers);
    log(actor, "update", "questionnaire_responses", missionId, { changed: ["answers"] }, missionId);
  },
  async setMissionOffer(actor, missionId, offer, formula, reason) {
    const m = store().missions.find((x) => x.id === missionId && x.orgId === actor.orgId);
    if (!m) throw new Error("Mission introuvable");
    m.recommendedOffer = offer ?? undefined;
    m.offerFormula = formula ?? undefined;
    m.updatedAt = now();
    log(actor, "update", "missions", m.id, { changed: ["recommended_offer", "offer_formula"], offer, formula, ...(reason ? { override_reason: reason } : {}) }, m.id);
    return { ...m };
  },
  async recordAiRun(actor, run) {
    store().aiRuns.push({ id: randomUUID(), orgId: actor.orgId, createdAt: now(), ...run });
    log(actor, "ai_run", "ai_runs", undefined, { agent: run.agent, status: run.status }, run.missionId);
  },
  async listAiRuns(actor, sinceIso) {
    return store().aiRuns.filter((r) => r.orgId === actor.orgId && r.createdAt >= sinceIso).map((r) => ({ ...r }));
  },
  async getThresholds(actor) {
    return store().thresholds.get(actor.orgId) ?? null;
  },
  async setThresholds(actor, t) {
    store().thresholds.set(actor.orgId, t);
    log(actor, "update", "organization_settings", actor.orgId, { changed: ["risk_thresholds"] });
  },

  async listAudit(actor, limit) {
    return store().audit.filter((e) => e.orgId === actor.orgId).slice(0, limit);
  },
  async recordEvent(actor, entry) {
    log(actor, entry.action, entry.entityType, entry.entityId, entry.metadata);
  },
};

export { DEMO_USERS };
