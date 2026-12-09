import "server-only";
import { DEFAULT_CONFIRM_ABOVE_TOKENS, type Limits, type Pricing } from "@/lib/ai/cost";
import { anthropicProvider, openaiProvider } from "@/lib/ai/providers";
import { AiError, type ProviderId, type TextProvider } from "@/lib/ai/types";

const env = (k: string) => process.env[k]?.trim() || undefined;
const numEnv = (k: string) => {
  const v = env(k);
  const n = v === undefined ? NaN : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export interface ProviderStatus {
  id: ProviderId;
  label: string;
  configured: boolean;
  approved: boolean;
  model: string | null;
  /** Précision affichée à l'utilisateur lorsque la fonctionnalité est indisponible. */
  note?: string;
}

/** Fournisseurs approuvés pour recevoir des données (AI_APPROVED_PROVIDERS, liste séparée par des virgules). */
export function approvedProviders(): ProviderId[] {
  return (env("AI_APPROVED_PROVIDERS") ?? "").split(",").map((s) => s.trim()).filter((s): s is ProviderId => s === "anthropic" || s === "openai");
}

export function providerStatuses(): ProviderStatus[] {
  const approved = approvedProviders();
  const openaiModel = env("OPENAI_MODEL") ?? null;
  return [
    { id: "anthropic", label: "Anthropic Claude", configured: !!env("ANTHROPIC_API_KEY"), approved: approved.includes("anthropic"), model: env("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5" },
    {
      id: "openai", label: "OpenAI", configured: !!env("OPENAI_API_KEY") && !!openaiModel, approved: approved.includes("openai"), model: openaiModel,
      note: env("OPENAI_API_KEY") && !openaiModel ? "OPENAI_MODEL doit être renseigné (aucun modèle par défaut n'est supposé)." : undefined,
    },
  ];
}

export function pricing(): Pricing | null {
  const i = numEnv("AI_PRICE_INPUT_CENTS_PER_MTOK");
  const o = numEnv("AI_PRICE_OUTPUT_CENTS_PER_MTOK");
  return i !== null && o !== null ? { inputCentsPerMTok: i, outputCentsPerMTok: o } : null;
}

export function limits(): Limits {
  return {
    monthlyBudgetCents: numEnv("AI_MONTHLY_BUDGET_CENTS"),
    monthlyTokenLimit: numEnv("AI_MONTHLY_TOKEN_LIMIT"),
    confirmAboveTokens: numEnv("AI_CONFIRM_ABOVE_TOKENS") ?? DEFAULT_CONFIRM_ABOVE_TOKENS,
  };
}

/** Claude est le moteur principal lorsqu'il est configuré ET approuvé ; sinon OpenAI ; sinon indisponible. */
export function selectProvider(): { provider: TextProvider; status: ProviderStatus } {
  const statuses = providerStatuses();
  const configured = statuses.filter((s) => s.configured);
  if (configured.length === 0) throw new AiError("unconfigured", "Aucun fournisseur d'IA n'est configuré : fonctionnalité indisponible.");
  const usable = configured.find((s) => s.approved);
  if (!usable) throw new AiError("not_approved", "Aucun fournisseur configuré n'est approuvé pour recevoir des données (AI_APPROVED_PROVIDERS).");
  const provider =
    usable.id === "anthropic"
      ? anthropicProvider({ apiKey: env("ANTHROPIC_API_KEY")!, model: usable.model! })
      : openaiProvider({ apiKey: env("OPENAI_API_KEY")!, model: usable.model! });
  return { provider, status: usable };
}

export function aiAvailable(): boolean {
  try {
    selectProvider();
    return true;
  } catch {
    return false;
  }
}
