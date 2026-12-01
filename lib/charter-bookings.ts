import { z } from 'zod';

export type BookingStatus = 'requested' | 'accepted' | 'confirmed' | 'rescheduling' | 'declined' | 'expired' | 'cancelled' | 'completed';
export const STATUS_TEXT: Record<BookingStatus, string> = { requested: 'Waiting for the operator', accepted: 'Accepted, deposit due', confirmed: 'Confirmed', rescheduling: 'New date offered', declined: 'Declined', expired: 'Expired', cancelled: 'Cancelled', completed: 'Completed' };

/** Phone numbers and email addresses stay hidden until the deposit is paid. */
export function maskContacts(text: string) {
  const hidden = '[hidden until confirmed]';
  return text.replace(/[^\s@]+\s*(?:@|\[at\]|\(at\))\s*[^\s@]+\.[a-z]{2,}/gi, hidden)
    .replace(/(?:https?:\/\/|www\.)\S+/gi, hidden)
    .replace(/(?:\+|00)?[\d٠-٩۰-۹](?:[\s().-]{0,2}[\d٠-٩۰-۹]){7,}/g, hidden);
}
export function timeLeft(until: string | null, now: number) {
  if (!until) return '';
  const m = Math.floor((Date.parse(until) - now) / 60000);
  if (m <= 0) return 'Time is up';
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min left` : `${m} min left`;
}
/** Contact details are shared only once both sides are committed. */
export const contactsShared = (s: BookingStatus) => s === 'confirmed' || s === 'rescheduling' || s === 'completed';

const date = z.iso.date();
export const requestInput = z.object({ tripId: z.uuid(), date, guests: z.number().int().min(1).max(50), note: z.string().trim().max(1000).default(''), key: z.uuid() });
export const bookingAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('accept') }), z.object({ action: z.literal('decline') }), z.object({ action: z.literal('cancel') }),
  z.object({ action: z.literal('propose'), date }), z.object({ action: z.literal('acceptDate') }),
  z.object({ action: z.literal('message'), body: z.string().trim().min(1).max(2000) }),
  z.object({ action: z.literal('review'), rating: z.number().int().min(1).max(5), body: z.string().trim().min(10).max(2000) }),
  z.object({ action: z.literal('report'), body: z.string().trim().min(10).max(2000) }),
  z.object({ action: z.literal('reply'), body: z.string().trim().min(2).max(1000) }),
]);
export const bookingsOpen = () => process.env.CHARTER_BOOKINGS_ENABLED === 'true';
