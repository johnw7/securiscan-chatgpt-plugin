import "server-only";
import type { ClientInput, ObservationInput, RiskInput, ScenarioInput } from "@/lib/schemas";
import type { Thresholds } from "@/lib/risk";
import type { Answers } from "@/lib/questionnaires";
import type { Formula, Offer } from "@/lib/recommendation";
import { qualificationQuestionnaire } from "@/lib/questionnaires";
import type { MissionStatus } from "@/config/mission-statuses";
import type { Clientele } from "@/config/universes";
import { createSupabaseAdminClient, createSupabaseServerClient } from "../supabase";
import type { AiRun, Client, Mission, NewMission, Observation, Repository, Risk, Scenario } from "./types";

/*
 * Implémentation Supabase. Les requêtes utilisent le client lié à la session de l'utilisateur :
 * la RLS (supabase/migrations/0002_rls.sql) filtre donc les lignes côté base.
 * ⚠️ Cette implémentation n'a pas été exécutée contre une instance Supabase réelle dans cette phase
 * (voir ROADMAP.md) ; le schéma et la RLS, eux, sont testés sur PostgreSQL (tests/unit/rls.test.ts).
 */

type Row = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : undefined);

const toClient = (r: Row): Client => ({
  id: r.id as string, orgId: r.org_id as string, reference: r.reference as string,
  kind: r.kind as Client["kind"], displayName: r.display_name as string, companyName: s(r.company_name),
  email: s(r.email), phone: s(r.phone), address: s(r.address), postalCode: s(r.postal_code), city: s(r.city),
  clientele: r.clientele as Clientele, lifecycle: r.lifecycle as Client["lifecycle"], source: s(r.source),
  createdAt: r.created_at as string, updatedAt: r.updated_at as string,
});

const toMission = (r: Row): Mission => {
  const owner = r.owner as { full_name?: string } | null | undefined;
  return {
    id: r.id as string, orgId: r.org_id as string, clientId: r.client_id as string, reference: r.reference as string,
    title: r.title as string, description: s(r.description), clientele: r.clientele as Clientele,
    status: r.status as MissionStatus, ownerId: s(r.owner_id), ownerName: owner?.full_name || undefined,
    indicativeBudgetCents: r.indicative_budget_cents == null ? undefined : Number(r.indicative_budget_cents),
    dueDate: s(r.due_date), confidentiality: r.confidentiality as Mission["confidentiality"],
    recommendedOffer: s(r.recommended_offer) as Offer | undefined, offerFormula: s(r.offer_formula) as Formula | undefined,
    createdAt: r.created_at as string, updatedAt: r.updated_at as string,
  };
};


const n = (v: unknown) => (v == null ? undefined : Number(v));
const toRisk = (r: Row): Risk => ({
  id: r.id as string, orgId: r.org_id as string, missionId: r.mission_id as string, description: r.description as string,
  source: s(r.source), justification: s(r.justification), probability: n(r.probability), impact: n(r.impact),
  confidence: s(r.confidence) as Risk["confidence"], existingMeasures: s(r.existing_measures),
  proposedMeasures: s(r.proposed_measures), residualRisk: n(r.residual_risk_estimate),
  validatedById: s(r.validated_by), validatedAt: s(r.validated_at), createdAt: r.created_at as string,
});
const riskRow = (i: RiskInput) => ({
  description: i.description, source: i.source ?? null, justification: i.justification ?? null,
  probability: i.probability ?? null, impact: i.impact ?? null, confidence: i.confidence ?? null,
  existing_measures: i.existingMeasures ?? null, proposed_measures: i.proposedMeasures ?? null,
  residual_risk_estimate: i.residualRisk ?? null,
});
const toScenario = (r: Row): Scenario => ({
  id: r.id as string, orgId: r.org_id as string, missionId: r.mission_id as string, level: r.level as Scenario["level"],
  objectives: s(r.objectives), principles: s(r.principles), organizationalMeasures: s(r.organizational_measures),
  technicalFamilies: Array.isArray(r.technical_families) ? (r.technical_families as string[]) : [],
  constraints: s(r.constraints), indicativeBudgetCents: n(r.indicative_budget_cents), advantages: s(r.advantages),
  limits: s(r.limits), verifications: s(r.verifications), status: r.status as Scenario["status"],
  validatedAt: s(r.validated_at), updatedAt: r.updated_at as string,
});

const MISSION_COLS = "*, owner:profiles!missions_owner_id_fkey(full_name)";

function fail(error: { message: string; code?: string } | null): never {
  // Les erreurs RLS / triggers (42501) deviennent des refus d'accès explicites.
  if (error?.code === "42501") throw new Error("Accès refusé par la base de données");
  throw new Error(error?.message ?? "Erreur de base de données");
}

export const supabaseRepository: Repository = {
  kind: "supabase",

  async listClients(actor) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("clients").select("*").eq("org_id", actor.orgId).order("created_at", { ascending: false });
    if (error) fail(error);
    return (data as Row[]).map(toClient);
  },
  async getClient(actor, id) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("clients").select("*").eq("org_id", actor.orgId).eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toClient(data as Row) : null;
  },
  async createClient(actor, input: ClientInput) {
    const db = await createSupabaseServerClient();
    const ref = await db.rpc("next_reference", { p_org: actor.orgId, p_kind: "client" });
    if (ref.error) fail(ref.error);
    const { data, error } = await db.from("clients").insert({
      org_id: actor.orgId, reference: ref.data, kind: input.kind, display_name: input.displayName,
      company_name: input.companyName, email: input.email, phone: input.phone, address: input.address,
      postal_code: input.postalCode, city: input.city, clientele: input.clientele, lifecycle: input.lifecycle,
      source: input.source, created_by: actor.userId,
    }).select("*").single();
    if (error) fail(error);
    return toClient(data as Row);
  },

  async listMissions(actor) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("missions").select(MISSION_COLS).eq("org_id", actor.orgId).order("created_at", { ascending: false });
    if (error) fail(error);
    return (data as Row[]).map(toMission);
  },
  async getMission(actor, id) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("missions").select(MISSION_COLS).eq("org_id", actor.orgId).eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toMission(data as Row) : null;
  },
  async createMission(actor, input: NewMission) {
    const db = await createSupabaseServerClient();
    const ref = await db.rpc("next_reference", { p_org: actor.orgId, p_kind: "mission" });
    if (ref.error) fail(ref.error);
    const { data, error } = await db.from("missions").insert({
      org_id: actor.orgId, client_id: input.clientId, reference: ref.data, title: input.title,
      description: input.description, clientele: input.clientele, owner_id: actor.userId,
      indicative_budget_cents: input.indicativeBudgetCents, due_date: input.dueDate,
      confidentiality: input.clientele === "executive" || input.clientele === "private" ? "strict" : "standard",
      created_by: actor.userId,
    }).select(MISSION_COLS).single();
    if (error) fail(error);
    return toMission(data as Row);
  },
  async updateMissionStatus(actor, id, status) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("missions").update({ status }).eq("org_id", actor.orgId).eq("id", id).select(MISSION_COLS).single();
    if (error) fail(error);
    return toMission(data as Row);
  },


  async listRisks(actor, missionId) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("risks").select("*").eq("org_id", actor.orgId).eq("mission_id", missionId).order("created_at");
    if (error) fail(error);
    return (data as Row[]).map(toRisk);
  },
  async createRisk(actor, missionId, input: RiskInput) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("risks").insert({ org_id: actor.orgId, mission_id: missionId, ...riskRow(input) }).select("*").single();
    if (error) fail(error);
    return toRisk(data as Row);
  },
  async updateRisk(actor, id, input: RiskInput) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("risks").update({ ...riskRow(input), validated_by: null, validated_at: null }).eq("org_id", actor.orgId).eq("id", id).select("*").single();
    if (error) fail(error);
    return toRisk(data as Row);
  },
  async validateRisk(actor, id) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("risks").update({ validated_by: actor.userId, validated_at: new Date().toISOString() }).eq("org_id", actor.orgId).eq("id", id).select("*").single();
    if (error) fail(error);
    return toRisk(data as Row);
  },
  async listObservations(actor, missionId) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("observations").select("*").eq("org_id", actor.orgId).eq("mission_id", missionId).order("created_at");
    if (error) fail(error);
    return (data as Row[]).map((r): Observation => ({ id: r.id as string, orgId: r.org_id as string, missionId: r.mission_id as string, kind: r.kind as Observation["kind"], content: r.content as string, location: s(r.location), createdAt: r.created_at as string }));
  },
  async createObservation(actor, missionId, input: ObservationInput) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("observations").insert({ org_id: actor.orgId, mission_id: missionId, kind: input.kind, content: input.content, location: input.location ?? null, created_by: actor.userId }).select("*").single();
    if (error) fail(error);
    const r = data as Row;
    return { id: r.id as string, orgId: r.org_id as string, missionId, kind: input.kind, content: input.content, location: input.location, createdAt: r.created_at as string };
  },
  async listScenarios(actor, missionId) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("protection_scenarios").select("*").eq("org_id", actor.orgId).eq("mission_id", missionId);
    if (error) fail(error);
    return (data as Row[]).map(toScenario);
  },
  async upsertScenario(actor, missionId, input: ScenarioInput, status) {
    const db = await createSupabaseServerClient();
    const row = {
      objectives: input.objectives ?? null, principles: input.principles ?? null, organizational_measures: input.organizationalMeasures ?? null,
      technical_families: input.technicalFamilies, constraints: input.constraints ?? null,
      indicative_budget_cents: input.indicativeBudgetEuros === undefined ? null : Math.round(input.indicativeBudgetEuros * 100),
      advantages: input.advantages ?? null, limits: input.limits ?? null, verifications: input.verifications ?? null, status,
      validated_by: null, validated_at: null,
    };
    const existing = await db.from("protection_scenarios").select("id").eq("org_id", actor.orgId).eq("mission_id", missionId).eq("level", input.level).maybeSingle();
    if (existing.error) fail(existing.error);
    const q = existing.data
      ? db.from("protection_scenarios").update(row).eq("id", (existing.data as Row).id as string)
      : db.from("protection_scenarios").insert({ org_id: actor.orgId, mission_id: missionId, level: input.level, ...row });
    const { data, error } = await q.select("*").single();
    if (error) fail(error);
    return toScenario(data as Row);
  },
  async validateScenario(actor, id) {
    // Le trigger enforce_validation_gate impose le rôle validateur/admin et écrit l'identité du validateur.
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("protection_scenarios").update({ status: "validated" }).eq("org_id", actor.orgId).eq("id", id).select("*").single();
    if (error) fail(error);
    return toScenario(data as Row);
  },
  async getQualification(actor, missionId) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("questionnaire_responses").select("answers").eq("org_id", actor.orgId).eq("mission_id", missionId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) fail(error);
    return data ? ((data as Row).answers as Answers) : null;
  },
  async saveQualification(actor, missionId, clientele, answers) {
    const db = await createSupabaseServerClient();
    const q = qualificationQuestionnaire(clientele);
    const qn = await db.from("questionnaires").upsert({ org_id: actor.orgId, key: q.key, title: q.title, audience: clientele, version: 1, is_public: q.isPublic, definition: { builtin: true } }, { onConflict: "org_id,key,version" }).select("id").single();
    if (qn.error) fail(qn.error);
    const qid = (qn.data as Row).id as string;
    const existing = await db.from("questionnaire_responses").select("id").eq("org_id", actor.orgId).eq("mission_id", missionId).eq("questionnaire_id", qid).maybeSingle();
    if (existing.error) fail(existing.error);
    const res = existing.data
      ? await db.from("questionnaire_responses").update({ answers, respondent_id: actor.userId }).eq("id", (existing.data as Row).id as string)
      : await db.from("questionnaire_responses").insert({ org_id: actor.orgId, questionnaire_id: qid, mission_id: missionId, respondent_id: actor.userId, answers });
    if (res.error) fail(res.error);
  },
  async setMissionOffer(actor, missionId, offer, formula) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("missions").update({ recommended_offer: offer, offer_formula: formula }).eq("org_id", actor.orgId).eq("id", missionId).select(MISSION_COLS).single();
    if (error) fail(error);
    return toMission(data as Row);
  },
  async recordAiRun(actor, run) {
    const admin = createSupabaseAdminClient();
    const ins = await admin.from("ai_runs").insert({
      org_id: actor.orgId, mission_id: run.missionId ?? null, agent: run.agent, provider: run.provider, model: run.model ?? null,
      status: run.status, input_tokens: run.inputTokens, output_tokens: run.outputTokens, cost_cents: run.costCents,
      cost_is_estimate: true, created_by: actor.userId,
    });
    if (ins.error) fail(ins.error);
  },
  async listAiRuns(actor, sinceIso) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("ai_runs").select("*").eq("org_id", actor.orgId).gte("created_at", sinceIso);
    if (error) fail(error);
    return (data as Row[]).map((r): AiRun => ({ id: r.id as string, orgId: r.org_id as string, missionId: s(r.mission_id), actorId: s(r.created_by), agent: r.agent as string, provider: r.provider as string, model: s(r.model), status: r.status as AiRun["status"], inputTokens: r.input_tokens == null ? null : Number(r.input_tokens), outputTokens: r.output_tokens == null ? null : Number(r.output_tokens), costCents: r.cost_cents == null ? null : Number(r.cost_cents), createdAt: r.created_at as string }));
  },
  async getThresholds(actor) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("organization_settings").select("risk_thresholds").eq("org_id", actor.orgId).maybeSingle();
    if (error) fail(error);
    const t = data ? ((data as Row).risk_thresholds as { low?: number[]; moderate?: number[]; high?: number[] }) : null;
    return t?.low && t.moderate && t.high ? { lowMax: t.low[1]!, moderateMax: t.moderate[1]!, highMax: t.high[1]! } : null;
  },
  async setThresholds(actor, t: Thresholds) {
    const db = await createSupabaseServerClient();
    const risk_thresholds = { low: [1, t.lowMax], moderate: [t.lowMax + 1, t.moderateMax], high: [t.moderateMax + 1, t.highMax], critical: [t.highMax + 1, 25] };
    const { error } = await db.from("organization_settings").upsert({ org_id: actor.orgId, risk_thresholds }, { onConflict: "org_id" });
    if (error) fail(error);
  },

  async listAudit(actor, limit) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("audit_logs").select("*").eq("org_id", actor.orgId).order("created_at", { ascending: false }).limit(limit);
    if (error) fail(error);
    return (data as Row[]).map((r) => ({
      id: r.id as string, orgId: r.org_id as string, actorId: s(r.actor_id), action: r.action as string,
      entityType: r.entity_type as string, entityId: s(r.entity_id), missionId: s(r.mission_id),
      metadata: (r.metadata as Record<string, unknown>) ?? {}, createdAt: r.created_at as string,
    }));
  },
  async recordEvent(actor, entry) {
    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      org_id: actor.orgId, actor_id: actor.userId, action: entry.action, entity_type: entry.entityType,
      entity_id: entry.entityId, metadata: entry.metadata,
    });
  },
};
