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
