import Anthropic from '@anthropic-ai/sdk';
import { MODEL_FAST, replyText } from './ai-models';
import { parseSpeciesTranslations, TRANSLATED_LOCALES, type SpeciesTranslations } from './field-data';
import { localeEnglish } from './i18n/config';
import { parseSpotTranslations, type SpotTranslations } from './spot-guide';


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
      model: MODEL_FAST, max_tokens: 16000, output_config: { effort: 'low' },
      messages: [{ role: 'user', content: `Translate a species-guide entry of UAEAngler, a website for anglers in the UAE, into these languages: ${langs}.

Fish: ${s.name} (${s.scientific_name}${s.family ? `, ${s.family}` : ''})
English description: ${s.description}

The owner's rule: the aesthetics, meaning and intent must not be lost in translation. Write as a knowledgeable local angler would, in the natural register of UAE residents who speak each language; not word for word.
- name: the fish's common name as anglers who speak that language know it. If there is no settled name, keep the English name (transliterate only where that is usual). Never translate the scientific name; leave it out of the name.
- description: the same facts and tone as the English, nothing added or dropped. Keep the scientific name in Latin letters and keep numbers and units.
- The sea between the UAE and Iran is the "Arabian Gulf" in each language; never "Persian Gulf". In Persian write the neutral «خلیج».

Reply with JSON only, no other text: {"ar":{"name":"…","description":"…"},"hi":{…},…} with exactly these keys: ${TRANSLATED_LOCALES.join(', ')}.` }],
    });
    const text = replyText(res);
    return parseSpeciesTranslations(text);
  } catch (e) {
    console.error('[field-data] translate species', e instanceof Error ? e.message : e);
    return {};
  }
}

/**
 * An angler's spot text (description, how to get there, best time) in the 10
 * other website languages, in one model call. Returns {} on any failure, so
 * approving a spot never depends on it.
 */
export async function translateSpotText(s: { name: string; emirate: string | null; description: string | null; access: string | null; bestTime: string | null }): Promise<SpotTranslations> {
  if (!process.env.ANTHROPIC_API_KEY || !(s.description || s.access || s.bestTime)) return {};
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const langs = TRANSLATED_LOCALES.map(c => `${c} (${localeEnglish[c]})`).join(', ');
    const fields = { description: s.description || undefined, access: s.access || undefined, bestTime: s.bestTime || undefined };
    const res = await client.messages.create({
      model: MODEL_FAST, max_tokens: 16000, output_config: { effort: 'low' },
      messages: [{ role: 'user', content: `Translate an angler's notes about a fishing spot on UAEAngler, a website for anglers in the UAE, into these languages: ${langs}.

Spot: ${s.name}${s.emirate ? `, ${s.emirate}` : ''}
English (JSON): ${JSON.stringify(fields)}

The owner's rule: the aesthetics, meaning and intent must not be lost in translation. Write as a knowledgeable local angler would, in the natural register of UAE residents who speak each language; not word for word. Same facts and tone, nothing added or dropped. Keep place names, road numbers, numbers and units as they are.
The sea between the UAE and Iran is the "Arabian Gulf" in each language; never "Persian Gulf". In Persian write the neutral «خلیج».

Reply with JSON only, no other text: {"ar":{${Object.keys(fields).filter(k => fields[k as keyof typeof fields]).map(k => `"${k}":"…"`).join(',')}},"hi":{…},…} with exactly these language keys: ${TRANSLATED_LOCALES.join(', ')}.` }],
    });
    const text = replyText(res);
    return parseSpotTranslations(text);
  } catch (e) {
    console.error('[field-data] translate spot', e instanceof Error ? e.message : e);
    return {};
  }
}
