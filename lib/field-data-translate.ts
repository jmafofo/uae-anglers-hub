import Anthropic from '@anthropic-ai/sdk';
import { parseSpeciesTranslations, TRANSLATED_LOCALES, type SpeciesTranslations } from './field-data';
import { localeEnglish } from './i18n/config';

const MODEL = 'claude-haiku-4-5-20251001';

/**
 * Name and description of a discovered species in the 10 other website
 * languages, in one model call. Returns {} on any failure, so confirming or
 * saving a species never depends on it; an admin can translate again later.
 */
export async function translateDiscovered(s: { name: string; scientific_name: string; family?: string | null; description: string | null }): Promise<SpeciesTranslations> {
  if (!process.env.ANTHROPIC_API_KEY || !s.description) return {};
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const langs = TRANSLATED_LOCALES.map(c => `${c} (${localeEnglish[c]})`).join(', ');
    const res = await client.messages.create({
      model: MODEL, max_tokens: 4000,
      messages: [{ role: 'user', content: `Translate a species-guide entry of UAEAngler, a website for anglers in the UAE, into these languages: ${langs}.

Fish: ${s.name} (${s.scientific_name}${s.family ? `, ${s.family}` : ''})
English description: ${s.description}

The owner's rule: the aesthetics, meaning and intent must not be lost in translation. Write as a knowledgeable local angler would, in the natural register of UAE residents who speak each language; not word for word.
- name: the fish's common name as anglers who speak that language know it. If there is no settled name, keep the English name (transliterate only where that is usual). Never translate the scientific name; leave it out of the name.
- description: the same facts and tone as the English, nothing added or dropped. Keep the scientific name in Latin letters and keep numbers and units.
- The sea between the UAE and Iran is the "Arabian Gulf" in each language; never "Persian Gulf". In Persian write the neutral «خلیج».

Reply with JSON only, no other text: {"ar":{"name":"…","description":"…"},"hi":{…},…} with exactly these keys: ${TRANSLATED_LOCALES.join(', ')}.` }],
    });
    const text = res.content[0]?.type === 'text' ? res.content[0].text : '';
    return parseSpeciesTranslations(text);
  } catch (e) {
    console.error('[field-data] translate species', e instanceof Error ? e.message : e);
    return {};
  }
}
