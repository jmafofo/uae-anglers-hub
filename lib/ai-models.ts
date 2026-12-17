import type Anthropic from '@anthropic-ai/sdk';

/**
 * The Claude models the site calls. Change them here only.
 * Anthropic retires older models (claude-sonnet-4-5 stopped working on
 * 2026-11-30); the health check on /admin lists both, so a retired one shows.
 */
/** Photos: fish identification and the water pollution check. */
export const MODEL_VISION = 'claude-sonnet-5-5';
/** Quick, cheap work: the fishing assistant, translations, photo checks, short drafts. */
export const MODEL_FAST = 'claude-haiku-5-5';

/**
 * The answer text of a reply. These models may think first, so the reply can
 * start with a thinking block: read text blocks, never content[0]. A refused
 * request comes back as '' and the caller treats it like any failed answer.
 */
export function replyText(res: Anthropic.Message): string {
  if (res.stop_reason === 'refusal') return '';
  return res.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('');
}

/** List prices in USD per million tokens (checked 2026-12-17). Used only to estimate cost in ai_usage. */
const PRICES: Record<string, { input: number; output: number }> = {
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
};

export type TokenUsage = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
};

/** Estimated cost of one call: cache writes at 1.25× input, cache reads at 0.1×. */
export function estimateCostUsd(model: string, u: TokenUsage | null | undefined): number | null {
  const p = PRICES[model];
  if (!p || !u) return null;
  const perToken = (n: number | null | undefined, rate: number) => ((n ?? 0) * rate) / 1_000_000;
  return perToken(u.input_tokens, p.input)
    + perToken(u.cache_creation_input_tokens, p.input * 1.25)
    + perToken(u.cache_read_input_tokens, p.input * 0.1)
    + perToken(u.output_tokens, p.output);
}
