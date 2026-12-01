import { z } from 'zod';

export const BOAT_DOCUMENTS = { navigation: 'Navigation certificate', insurance: 'Insurance', safe_manning: 'Safe manning document', captain_licence: 'Captain’s licence' } as const;
export const DOCUMENTS = { trade_licence: 'Trade licence', ...BOAT_DOCUMENTS } as const;
export type DocKind = keyof typeof DOCUMENTS;
export type Doc = { id: string; kind: DocKind; charter_id: string | null; status: 'pending' | 'approved' | 'rejected' | 'replaced'; expires_on: string; note: string | null };
/** The document of a kind that counts: waiting or approved, and in date. */
export const hasDoc = (docs: Doc[], kind: DocKind, boat: string | null, today: string, approved = false) => docs.some(d => d.kind === kind && d.charter_id === boat && d.expires_on >= today && (d.status === 'approved' || (!approved && d.status === 'pending')));
export const missingForBoat = (docs: Doc[], boat: string, today: string) => (Object.keys(BOAT_DOCUMENTS) as (keyof typeof BOAT_DOCUMENTS)[]).filter(k => !hasDoc(docs, k, boat, today)).map(k => BOAT_DOCUMENTS[k]);
export const MIN_DEPOSIT = 25, MAX_DEPOSIT = 40, COMMISSION_PERCENT = 10;

/** The guest pays the deposit online. UAEAngler keeps its commission on the full price out of it;
 *  the rest of the deposit goes to the operator, and the balance is paid to the operator on the day. */
export function depositSplit(priceFils: number, percent: number = MIN_DEPOSIT) {
  if (!Number.isSafeInteger(priceFils) || priceFils <= 0) throw new Error('Invalid trip price');
  if (!Number.isInteger(percent) || percent < MIN_DEPOSIT || percent > MAX_DEPOSIT) throw new Error('Deposit must be 25% to 40%');
  const deposit = Math.round(priceFils * percent / 100), commission = Math.round(priceFils * COMMISSION_PERCENT / 100);
  return { deposit, commission, toOperator: deposit - commission, onTheDay: priceFils - deposit };
}

export type Cancelled = { by: 'guest'; daysBefore: number } | { by: 'operator' };
/** Calendar days in the UAE from the cancellation to the day of the trip. */
export function daysBefore(now: Date, tripStart: Date) {
  const day = (d: Date) => Math.floor((d.getTime() + 4 * 3600e3) / 864e5);
  return day(tripStart) - day(now);
}
/** The owner's rules, 1 December 2026. A guest who cancels 3 or more days before the trip gets the deposit back; 2 days before,
 *  the operator keeps half the deposit; 1 day before or later, nothing is returned. If the operator cancels, all of it is returned. */
export function cancellationSplit(priceFils: number, percent: number, c: Cancelled) {
  const { deposit, commission, toOperator } = depositSplit(priceFils, percent);
  if (c.by === 'operator' || c.daysBefore >= 3) return { guestBack: deposit, operatorKeeps: 0, platformKeeps: 0 };
  if (c.daysBefore === 2) { const operatorKeeps = Math.floor(deposit / 2); return { guestBack: deposit - operatorKeeps, operatorKeeps, platformKeeps: 0 }; }
  return { guestBack: 0, operatorKeeps: toOperator, platformKeeps: commission };
}
export const CANCELLATION_TEXT = 'Cancel 3 or more days before the trip for a full refund of your deposit. Cancel 2 days before and half the deposit is refunded. Cancel 1 day before or on the day and the deposit is not refunded. If bad weather stops the trip, you agree a new date with the operator, or your deposit is refunded in full if no date works. If the operator cancels for any other reason, your deposit is refunded in full.';

export const OPERATOR_TERMS = 'UAEAngler keeps 10% of the trip price, which covers the card fee. The rest of the deposit is released to your bank 48 hours after the trip. If you cancel, or do not turn up and the guest is refunded in full, the card fee on that deposit is taken from your next one.';

/** What the bytes are, whatever the file says it is. */
export function fileKind(b: Uint8Array): 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | null {
  const at = (i: number, s: string) => [...s].every((c, n) => b[i + n] === c.charCodeAt(0));
  if (at(0, '%PDF-')) return 'application/pdf';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && at(1, 'PNG')) return 'image/png';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  return null;
}
export const EXT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
export const MAX_FILE = 4_000_000;

export const slugify = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const date = z.iso.date();
export const operatorAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('profile'), businessName: text(2, 100), contactName: text(2, 100), phone: z.string().trim().transform(p => p.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^\+[1-9][0-9]{7,14}$/, 'Use the full number with country code, such as +971501234567')), tradeLicenceNo: text(3, 60) }),
  z.object({ action: z.literal('submit') }),
  z.object({ action: z.literal('boat'), id: z.uuid().optional(), name: text(3, 80), marina: text(2, 80), emirate: z.enum(['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']), coast: z.enum(['Persian Gulf', 'Gulf of Oman']), description: text(40, 3000), meetingPoint: text(3, 200), lengthFt: z.number().int().min(10).max(300), year: z.number().int().min(1960).max(2100), guests: z.number().int().min(1).max(50), species: z.array(text(2, 40)).min(1).max(12), depositPercent: z.number().int().min(MIN_DEPOSIT).max(MAX_DEPOSIT), instantBook: z.boolean(), noticeHours: z.number().int().min(0).max(168) }),
  z.object({ action: z.literal('boatStatus'), id: z.uuid(), status: z.enum(['submitted', 'paused', 'published']) }),
  z.object({ action: z.literal('photoRemove'), id: z.uuid(), url: z.url() }),
  z.object({ action: z.literal('trip'), id: z.uuid().optional(), boatId: z.uuid(), name: text(3, 80), hours: z.number().min(1).max(72), startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), priceAed: z.number().min(100).max(100000), guests: z.number().int().min(1).max(50), included: z.string().trim().max(500) }),
  z.object({ action: z.literal('tripRemove'), id: z.uuid(), boatId: z.uuid() }),
  z.object({ action: z.literal('block'), boatId: z.uuid(), from: date, to: date }).refine(b => b.to >= b.from && Date.parse(b.to) - Date.parse(b.from) <= 366 * 864e5, 'Choose an end date after the start'),
  z.object({ action: z.literal('blockRemove'), id: z.uuid(), boatId: z.uuid() }),
]);
