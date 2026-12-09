export type ProviderId = "anthropic" | "openai";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CompletionRequest {
  system: string;
  messages: ChatMessage[];
  maxTokens: number;
  model?: string;
}

export interface CompletionResult {
  text: string;
  provider: ProviderId;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
}

export type AiErrorCode = "unconfigured" | "unauthorized" | "rate_limited" | "timeout" | "upstream" | "blocked" | "budget" | "not_approved";

export class AiError extends Error {
  constructor(public code: AiErrorCode, message: string) {
    super(message);
    this.name = "AiError";
  }
}

/** Fournisseur de complétion de texte : interface commune (Anthropic, OpenAI, …). */
export interface TextProvider {
  id: ProviderId;
  complete(req: CompletionRequest): Promise<CompletionResult>;
}
