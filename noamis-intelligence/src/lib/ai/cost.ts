// Suivi et maîtrise des coûts IA. AUCUN tarif n'est codé en dur : les tarifs sont fournis par la configuration
// (variables d'environnement) ; sans tarif, le coût reste « non évalué » (null) et seuls les tokens sont comptés.

export interface Pricing {
  /** Centimes d'euro pour 1 million de tokens. */
  inputCentsPerMTok: number;
  outputCentsPerMTok: number;
}

export interface UsageSummary {
  runs: number;
  inputTokens: number;
  outputTokens: number;
  /** null si le tarif n'est pas configuré. */
  costCents: number | null;
}

export interface Limits {
  monthlyBudgetCents: number | null;
  monthlyTokenLimit: number | null;
  /** Au-delà de ce nombre de tokens estimés, une confirmation explicite est requise. */
  confirmAboveTokens: number;
}

export const DEFAULT_CONFIRM_ABOVE_TOKENS = 20_000;

export function estimateCostCents(input: number | null, output: number | null, pricing: Pricing | null): number | null {
  if (!pricing || input === null || output === null) return null;
  return (input * pricing.inputCentsPerMTok + output * pricing.outputCentsPerMTok) / 1_000_000;
}

/** Estimation grossière (≈ 4 caractères par token) — clairement une estimation. */
export const estimateTokens = (text: string): number => Math.ceil(text.length / 4);

export function summarize(entries: { inputTokens: number | null; outputTokens: number | null; costCents: number | null }[], pricingKnown: boolean): UsageSummary {
  const s: UsageSummary = { runs: entries.length, inputTokens: 0, outputTokens: 0, costCents: pricingKnown ? 0 : null };
  for (const e of entries) {
    s.inputTokens += e.inputTokens ?? 0;
    s.outputTokens += e.outputTokens ?? 0;
    if (pricingKnown && s.costCents !== null) s.costCents += e.costCents ?? 0;
  }
  return s;
}

export type BudgetDecision =
  | { ok: true; warning?: string; needsConfirmation: boolean }
  | { ok: false; reason: string };

export function checkBudget(month: UsageSummary, limits: Limits, estimatedTokens: number, confirmed: boolean): BudgetDecision {
  const { monthlyBudgetCents: b, monthlyTokenLimit: t } = limits;
  if (b !== null && month.costCents !== null && month.costCents >= b) return { ok: false, reason: "Limite budgétaire mensuelle atteinte." };
  const used = month.inputTokens + month.outputTokens;
  if (t !== null && used + estimatedTokens > t) return { ok: false, reason: "Limite mensuelle de tokens atteinte." };

  let warning: string | undefined;
  if (b !== null && month.costCents !== null && month.costCents >= 0.8 * b) warning = "Plus de 80 % du budget IA mensuel est consommé.";
  else if (t !== null && used + estimatedTokens >= 0.8 * t) warning = "Plus de 80 % du quota mensuel de tokens est consommé.";

  const needsConfirmation = estimatedTokens > limits.confirmAboveTokens;
  if (needsConfirmation && !confirmed) return { ok: false, reason: `Génération coûteuse (≈ ${estimatedTokens} tokens) : confirmation explicite requise.` };
  return { ok: true, warning, needsConfirmation };
}
