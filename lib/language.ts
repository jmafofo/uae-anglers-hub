/** Languages Ocean Sentinel offers. The app sends its choice in the X-App-Language header. */
export const APP_LANGUAGES: Record<string, string> = {
  en: 'English', ar: 'Arabic', hi: 'Hindi', ur: 'Urdu', ml: 'Malayalam', bn: 'Bengali',
  ta: 'Tamil', tl: 'Filipino (Tagalog)', ru: 'Russian', zh: 'Simplified Chinese', fa: 'Persian (Farsi)',
};

/** The language to answer in, or null for English (the default). */
export function answerLanguage(headers: Headers): string | null {
  const code = (headers.get('x-app-language') ?? '').trim().toLowerCase().slice(0, 5);
  const name = APP_LANGUAGES[code];
  return name && code !== 'en' ? name : null;
}

/** Instruction appended to an AI prompt so the reader gets text in their language. */
export function languageInstruction(language: string | null, fields: string): string {
  if (!language) return '';
  return `\n\nLANGUAGE: The angler reads ${language}. Write ${fields} in ${language}, in simple everyday words. Keep JSON keys, enum values and species names exactly as specified in English; you may add the ${language} common name in brackets after a species name inside free text.`;
}
