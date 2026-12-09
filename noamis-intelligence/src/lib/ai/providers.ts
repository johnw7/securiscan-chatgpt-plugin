import { AiError, type CompletionRequest, type CompletionResult, type TextProvider } from "./types";

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

interface Options {
  apiKey: string;
  model: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}

async function post(url: string, headers: Record<string, string>, body: unknown, { fetchImpl = fetch, timeoutMs = 60_000 }: Options): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    if (res.status === 401 || res.status === 403) throw new AiError("unauthorized", "Clé API refusée par le fournisseur.");
    if (res.status === 429) throw new AiError("rate_limited", "Limite de débit du fournisseur atteinte. Réessayez plus tard.");
    if (!res.ok) throw new AiError("upstream", `Erreur du fournisseur (HTTP ${res.status}).`); // le corps n'est jamais relayé tel quel
    return await res.json();
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Error && e.name === "AbortError") throw new AiError("timeout", "Délai dépassé lors de l'appel au fournisseur.");
    throw new AiError("upstream", "Fournisseur injoignable.");
  } finally {
    clearTimeout(timer);
  }
}

const num = (v: unknown) => (typeof v === "number" ? v : null);

/** API Messages d'Anthropic (https://docs.anthropic.com — POST /v1/messages). */
export function anthropicProvider(opts: Options): TextProvider {
  return {
    id: "anthropic",
    async complete(req: CompletionRequest): Promise<CompletionResult> {
      const model = req.model ?? opts.model;
      const json = (await post(
        "https://api.anthropic.com/v1/messages",
        { "x-api-key": opts.apiKey, "anthropic-version": "2023-06-01" },
        { model, max_tokens: req.maxTokens, system: req.system, messages: req.messages },
        opts,
      )) as { content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number } };
      const text = (json.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
      if (!text) throw new AiError("upstream", "Réponse vide du fournisseur.");
      return { text, provider: "anthropic", model, inputTokens: num(json.usage?.input_tokens), outputTokens: num(json.usage?.output_tokens) };
    },
  };
}

/** API Chat Completions d'OpenAI (POST /v1/chat/completions). */
export function openaiProvider(opts: Options): TextProvider {
  return {
    id: "openai",
    async complete(req: CompletionRequest): Promise<CompletionResult> {
      const model = req.model ?? opts.model;
      const json = (await post(
        "https://api.openai.com/v1/chat/completions",
        { authorization: `Bearer ${opts.apiKey}` },
        { model, max_completion_tokens: req.maxTokens, messages: [{ role: "system", content: req.system }, ...req.messages] },
        opts,
      )) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
      const text = json.choices?.[0]?.message?.content ?? "";
      if (!text) throw new AiError("upstream", "Réponse vide du fournisseur.");
      return { text, provider: "openai", model, inputTokens: num(json.usage?.prompt_tokens), outputTokens: num(json.usage?.completion_tokens) };
    },
  };
}
