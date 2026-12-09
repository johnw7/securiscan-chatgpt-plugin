import "server-only";
import { AGENTS, type AgentId } from "@/lib/ai/agents";
import { estimateCostCents, estimateTokens, checkBudget, summarize, type UsageSummary } from "@/lib/ai/cost";
import { detectInjection, forbiddenReason, wrapUntrusted } from "@/lib/ai/guard";
import { AiError } from "@/lib/ai/types";
import type { Actor } from "@/lib/permissions";
import type { Repository } from "../repo/types";
import { limits, pricing, selectProvider } from "./config";

export interface AgentRequest {
  agent: AgentId;
  missionId?: string;
  instruction: string;
  /** Données issues de la base (jamais des instructions) : encapsulées comme contenu non fiable. */
  context?: string;
  untrusted?: { label: string; text: string }[];
  /** L'utilisateur a explicitement autorisé l'envoi de ce contenu au fournisseur indiqué. */
  confirmTransfer: boolean;
  /** L'utilisateur a confirmé une génération coûteuse. */
  confirmCost: boolean;
}

export interface AgentResult {
  text: string;
  provider: string;
  model: string;
  /** Rappel permanent : un contenu IA n'est jamais validé automatiquement. */
  status: "ai_generated";
  warnings: string[];
  inputTokens: number | null;
  outputTokens: number | null;
  costCents: number | null;
}

export const monthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();

export async function monthlyUsage(repo: Repository, actor: Actor): Promise<UsageSummary> {
  const runs = await repo.listAiRuns(actor, monthStart());
  return summarize(runs.filter((r) => r.status === "completed"), pricing() !== null);
}

export async function runAgent(repo: Repository, actor: Actor, req: AgentRequest): Promise<AgentResult> {
  const def = AGENTS[req.agent];
  const base = { missionId: req.missionId, actorId: actor.userId, agent: def.id, provider: "-", inputTokens: null, outputTokens: null, costCents: null };
  const block = async (code: "blocked" | "budget" | "unconfigured" | "not_approved", message: string): Promise<never> => {
    await repo.recordAiRun(actor, { ...base, status: "blocked" });
    throw new AiError(code, message);
  };

  const forbidden = forbiddenReason(req.instruction);
  if (forbidden) await block("blocked", `Demande refusée par la politique NOAMIS (${forbidden}). Orientez le client vers un professionnel habilité.`);
  if (!req.confirmTransfer) await block("blocked", "Autorisation d'envoi requise : confirmez l'envoi de ce contenu au fournisseur d'IA.");

  // Indisponibilité (non configuré / non approuvé) : ce n'est pas une exécution, rien à journaliser.
  const selected = selectProvider();

  const warnings: string[] = [];
  const docs = (req.untrusted ?? []).map((d) => {
    const flags = detectInjection(d.text);
    if (flags.length) warnings.push(`Le document « ${d.label} » contient des formulations ressemblant à des instructions (${flags.join(", ")}). Elles ont été traitées comme des données et ignorées.`);
    return wrapUntrusted(d.label, d.text);
  });
  const ctx = req.context ? [wrapUntrusted("contexte de mission", req.context)] : [];
  const userContent = [req.instruction, ...ctx, ...docs].join("\n\n");

  const estimated = estimateTokens(def.system + userContent) + def.maxTokens;
  const decision = checkBudget(await monthlyUsage(repo, actor), limits(), estimated, req.confirmCost);
  if (!decision.ok) await block("budget", decision.reason);
  if (decision.ok && decision.warning) warnings.push(decision.warning);

  try {
    const res = await selected.provider.complete({ system: def.system, messages: [{ role: "user", content: userContent }], maxTokens: def.maxTokens });
    const costCents = estimateCostCents(res.inputTokens, res.outputTokens, pricing());
    await repo.recordAiRun(actor, { ...base, provider: res.provider, model: res.model, status: "completed", inputTokens: res.inputTokens, outputTokens: res.outputTokens, costCents });
    return { text: res.text, provider: res.provider, model: res.model, status: "ai_generated", warnings, inputTokens: res.inputTokens, outputTokens: res.outputTokens, costCents };
  } catch (e) {
    await repo.recordAiRun(actor, { ...base, provider: selected.status.id, status: "failed" });
    throw e;
  }
}
