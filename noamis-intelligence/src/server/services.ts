import "server-only";
import {
  assert, canMoveMission, canSeeClientele, canViewClient, canViewMission, canWrite, isAdmin, isGatedStatus, isStaff,
  ForbiddenError, type Actor,
} from "@/lib/permissions";
import { computeDashboard } from "@/lib/dashboard";
import {
  clientInputSchema, dashboardFiltersSchema, missionInputSchema, observationInputSchema, offerOverrideSchema, riskInputSchema,
  scenarioInputSchema, thresholdsSchema, type ClientInput, type MissionInput,
} from "@/lib/schemas";
import { cleanAnswers, qualificationQuestionnaire, validateAnswers, type Answers } from "@/lib/questionnaires";
import { recommend, toQualificationInput, type Recommendation } from "@/lib/recommendation";
import { DEFAULT_THRESHOLDS, riskScore, validateThresholds, type Thresholds } from "@/lib/risk";
import { AGENTS } from "@/lib/ai/agents";
import { routeIntent } from "@/lib/ai/core";
import { AiError } from "@/lib/ai/types";
import { isValidator } from "@/lib/permissions";
import { isSensitiveClientele } from "@/config/universes";
import { aiAvailable, limits, pricing, providerStatuses } from "./ai/config";
import { monthlyUsage, monthStart, runAgent, type AgentResult } from "./ai/run";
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
  const [clients, missions, ai] = await Promise.all([listClients(actor), listMissions(actor), monthlyUsage(repositoryFor(actor), actor)]);
  return { filters, data: computeDashboard(clients, missions, filters, new Date(), ai), demo: actor.demo };
}

export async function listAudit(actor: Actor, limit = 100): Promise<AuditEntry[]> {
  assert(isAdmin(actor), "Journal d’activité réservé aux administrateurs");
  return repositoryFor(actor).listAudit(actor, limit);
}

export async function recordLogin(actor: Actor): Promise<void> {
  await repositoryFor(actor).recordEvent(actor, { action: "login", entityType: "session", entityId: actor.userId, metadata: { role: actor.role } });
}

// ───────────── Qualification et recommandation commerciale (phase 2) ─────────────

async function staffMission(actor: Actor, missionId: string): Promise<Mission> {
  assert(isStaff(actor), "Réservé au personnel NOAMIS");
  const m = await getMission(actor, missionId);
  assert(!!m, "Mission introuvable ou non autorisée");
  return m;
}

export async function getQualification(actor: Actor, missionId: string) {
  const mission = await staffMission(actor, missionId);
  const answers = (await repositoryFor(actor).getQualification(actor, missionId)) ?? null;
  const input = toQualificationInput(mission.clientele, answers ?? {});
  return { mission, answers, recommendation: answers ? recommend(input) : null as Recommendation | null };
}

export async function saveQualification(actor: Actor, missionId: string, raw: Answers) {
  assert(canWrite(actor), "Qualification non autorisée pour votre rôle");
  const mission = await staffMission(actor, missionId);
  const q = qualificationQuestionnaire(mission.clientele);
  const errors = validateAnswers(q, raw);
  if (Object.keys(errors).length) return { ok: false as const, errors };
  const answers = cleanAnswers(q, raw);
  const repo = repositoryFor(actor);
  await repo.saveQualification(actor, missionId, mission.clientele, answers);
  const rec = recommend(toQualificationInput(mission.clientele, answers));
  // L'offre « retenue » n'est renseignée automatiquement qu'une fois ; ensuite seul le consultant la modifie.
  if (rec.offer && rec.formula && !mission.recommendedOffer) await repo.setMissionOffer(actor, missionId, rec.offer, rec.formula);
  return { ok: true as const };
}

export async function overrideOffer(actor: Actor, missionId: string, raw: unknown) {
  assert(canWrite(actor), "Modification non autorisée pour votre rôle");
  await staffMission(actor, missionId);
  const input = offerOverrideSchema.parse(raw);
  return repositoryFor(actor).setMissionOffer(actor, missionId, input.offer, input.formula, input.reason);
}

// ───────────── Analyse des risques ─────────────

const RISK_VALIDATORS = ["super_admin", "admin", "consultant", "validator"];

export async function getRiskBoard(actor: Actor, missionId: string) {
  const mission = await staffMission(actor, missionId);
  const repo = repositoryFor(actor);
  const [risks, thresholds] = await Promise.all([repo.listRisks(actor, missionId), repo.getThresholds(actor)]);
  return {
    mission,
    thresholds: thresholds ?? DEFAULT_THRESHOLDS,
    risks: risks.map((r) => ({ ...r, score: riskScore(r.probability, r.impact) })),
  };
}

export async function createRisk(actor: Actor, missionId: string, raw: unknown) {
  assert(canWrite(actor), "Création non autorisée pour votre rôle");
  await staffMission(actor, missionId);
  return repositoryFor(actor).createRisk(actor, missionId, riskInputSchema.parse(raw));
}

export async function updateRisk(actor: Actor, missionId: string, riskId: string, raw: unknown) {
  assert(canWrite(actor), "Modification non autorisée pour votre rôle");
  await staffMission(actor, missionId);
  const risks = await repositoryFor(actor).listRisks(actor, missionId);
  assert(risks.some((r) => r.id === riskId), "Risque introuvable");
  return repositoryFor(actor).updateRisk(actor, riskId, riskInputSchema.parse(raw));
}

export async function validateRisk(actor: Actor, missionId: string, riskId: string) {
  assert(RISK_VALIDATORS.includes(actor.role), "Validation réservée au consultant, au validateur ou à l'administrateur");
  await staffMission(actor, missionId);
  const risk = (await repositoryFor(actor).listRisks(actor, missionId)).find((r) => r.id === riskId);
  assert(!!risk, "Risque introuvable");
  // Un risque « non évalué » ne peut pas être validé : on ne valide pas une évaluation qui n'existe pas.
  assert(riskScore(risk.probability, risk.impact) !== null, "Un risque non évalué ne peut pas être validé");
  return repositoryFor(actor).validateRisk(actor, riskId);
}

export async function saveThresholds(actor: Actor, raw: unknown) {
  assert(isAdmin(actor), "Seuils réservés aux administrateurs");
  const t: Thresholds = thresholdsSchema.parse(raw);
  const err = validateThresholds(t);
  if (err) throw new ForbiddenError(err);
  await repositoryFor(actor).setThresholds(actor, t);
}

// ───────────── Audits : observations ─────────────

export async function listObservations(actor: Actor, missionId: string) {
  const mission = await staffMission(actor, missionId);
  return { mission, observations: await repositoryFor(actor).listObservations(actor, missionId) };
}

export async function createObservation(actor: Actor, missionId: string, raw: unknown) {
  assert(canWrite(actor), "Saisie non autorisée pour votre rôle");
  await staffMission(actor, missionId);
  return repositoryFor(actor).createObservation(actor, missionId, observationInputSchema.parse(raw));
}

// ───────────── Scénarios de protection ─────────────

export async function getScenarios(actor: Actor, missionId: string) {
  const mission = await staffMission(actor, missionId);
  const repo = repositoryFor(actor);
  const [scenarios, risks] = await Promise.all([repo.listScenarios(actor, missionId), repo.listRisks(actor, missionId)]);
  const validatedRisks = risks.filter((r) => r.validatedAt && riskScore(r.probability, r.impact) !== null);
  return { mission, scenarios, validatedRiskCount: validatedRisks.length };
}

export async function saveScenario(actor: Actor, missionId: string, raw: unknown) {
  assert(canWrite(actor), "Modification non autorisée pour votre rôle");
  await staffMission(actor, missionId);
  // Enregistrement manuel : brouillon à vérifier. Un scénario n'est « validé » que par validateScenario.
  return repositoryFor(actor).upsertScenario(actor, missionId, scenarioInputSchema.parse(raw), "draft");
}

export async function validateScenario(actor: Actor, missionId: string, scenarioId: string) {
  assert(isValidator(actor), "Validation réservée à un validateur ou à un administrateur");
  await staffMission(actor, missionId);
  const sc = (await repositoryFor(actor).listScenarios(actor, missionId)).find((x) => x.id === scenarioId);
  assert(!!sc, "Scénario introuvable");
  return repositoryFor(actor).validateScenario(actor, scenarioId);
}

// ───────────── NOAMIS CORE et agents IA ─────────────

/** Contexte transmis à l'IA. Missions EXECUTIVE/PRIVATE : métadonnées minimales uniquement (jamais le texte libre ni les réponses). */
async function buildContext(actor: Actor, mission: Mission, opts: { validatedRisksOnly?: boolean } = {}): Promise<string> {
  const repo = repositoryFor(actor);
  const lines = [`Clientèle : ${mission.clientele}`, `Étape de mission : ${mission.status}`];
  if (!isSensitiveClientele(mission.clientele)) {
    lines.push(`Titre : ${mission.title}`);
    if (mission.description) lines.push(`Description : ${mission.description}`);
    const answers = await repo.getQualification(actor, mission.id);
    if (answers) {
      const q = qualificationQuestionnaire(mission.clientele);
      for (const question of q.questions) {
        const v = answers[question.id];
        if (v !== undefined && !question.sensitive) lines.push(`${question.label} : ${Array.isArray(v) ? v.join(", ") : String(v)}`);
      }
    }
  }
  if (opts.validatedRisksOnly) {
    const risks = (await repo.listRisks(actor, mission.id)).filter((r) => r.validatedAt && riskScore(r.probability, r.impact) !== null);
    if (!isSensitiveClientele(mission.clientele)) {
      for (const r of risks) lines.push(`Risque validé : ${r.description} (probabilité ${r.probability}, impact ${r.impact}, confiance ${r.confidence})`);
    } else lines.push(`Nombre de risques validés : ${risks.length}`);
  }
  return lines.join("\n");
}

export interface CoreReply {
  intent: string;
  label: string;
  kind: "ai" | "recommendation" | "unavailable" | "need_mission" | "unknown";
  text?: string;
  recommendation?: Recommendation | null;
  phase?: number;
  result?: AgentResult;
  nextAction?: string;
}

export async function askCore(
  actor: Actor,
  input: { message: string; missionId?: string; confirmTransfer: boolean; confirmCost: boolean },
): Promise<CoreReply> {
  assert(isStaff(actor), "Assistant réservé au personnel NOAMIS");
  const message = input.message.trim().slice(0, 4000);
  assert(message.length >= 3, "Message trop court");
  const intent = routeIntent(message);
  const base = { intent: intent.id, label: intent.label };

  if (intent.id === "unknown") {
    return { ...base, kind: "unknown", text: "Je n'ai pas identifié de demande réalisable. Exemples : « Prépare les questions de qualification », « Quel accompagnement dois-je proposer ? », « Prépare un audit pour ce commerce », « Propose trois scénarios de protection »." };
  }
  if (!intent.target) {
    return { ...base, kind: "unavailable", phase: intent.phase, text: `Cette demande relève d'un module prévu en phase ${intent.phase}. Il n'est pas encore disponible.` };
  }

  const mission = input.missionId ? await staffMission(actor, input.missionId) : null;
  if (intent.needsMission && !mission) return { ...base, kind: "need_mission", text: "Sélectionnez la mission concernée : l'assistant n'accède qu'aux dossiers que vous désignez." };

  if (intent.target === "recommendation") {
    const q = await getQualification(actor, mission!.id);
    return { ...base, kind: "recommendation", recommendation: q.recommendation, text: q.recommendation ? undefined : "La mission n'a pas encore été qualifiée : renseignez le questionnaire de qualification.", nextAction: `/qualification/${mission!.id}` };
  }

  if (intent.target === "architect") {
    const { validatedRiskCount } = await getScenarios(actor, mission!.id);
    if (validatedRiskCount === 0) {
      return { ...base, kind: "unavailable", text: "Les scénarios ne se conçoivent qu'à partir de conclusions validées : aucun risque validé pour cette mission. Validez d'abord l'analyse des risques.", nextAction: `/risques/${mission!.id}` };
    }
  }

  const context = await buildContext(actor, mission!, { validatedRisksOnly: intent.target === "architect" });
  const result = await runAgent(repositoryFor(actor), actor, {
    agent: intent.target, missionId: mission!.id, instruction: message, context, confirmTransfer: input.confirmTransfer, confirmCost: input.confirmCost,
  });
  return { ...base, kind: "ai", result, text: result.text };
}

export async function getAiStatus(actor: Actor) {
  assert(isAdmin(actor), "Paramètres IA réservés aux administrateurs");
  const repo = repositoryFor(actor);
  const runs = await repo.listAiRuns(actor, monthStart());
  const usage = await monthlyUsage(repo, actor);
  const byAgent = Object.keys(AGENTS).map((a) => ({ agent: AGENTS[a as keyof typeof AGENTS].name, runs: runs.filter((r) => r.agent === a).length }));
  const missions = await listMissions(actor);
  const byMission = missions
    .map((m) => ({ ref: m.reference, title: m.title, runs: runs.filter((r) => r.missionId === m.id).length }))
    .filter((x) => x.runs > 0);
  return { providers: providerStatuses(), available: aiAvailable(), limits: limits(), pricingKnown: pricing() !== null, usage, byAgent, byMission };
}

export async function aiIsAvailable(actor: Actor) {
  assert(isStaff(actor), "Réservé au personnel NOAMIS");
  return aiAvailable();
}

export { AiError };
