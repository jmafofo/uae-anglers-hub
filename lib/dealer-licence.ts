import { z } from 'zod';
export const GOODS = ['Rod', 'Reel', 'Lure', 'Accessories', 'Boat', 'Other'] as const;
export const GOODS_LABEL: Record<(typeof GOODS)[number], string> = { Rod: 'Rods', Reel: 'Reels', Lure: 'Lures', Accessories: 'Accessories', Boat: 'Boats', Other: 'Other goods' };
export type Licence = { id: string; business_name: string; licence_no: string; activities: string; requested: string[]; covered: string[]; expires_on: string; status: 'pending' | 'approved' | 'rejected'; note: string | null };
const goods = z.array(z.enum(GOODS)).min(1).max(GOODS.length).refine(g => new Set(g).size === g.length);
export const licenceInput = z.object({ businessName: z.string().trim().min(2).max(100), licenceNo: z.string().trim().min(3).max(60), activities: z.string().trim().min(5).max(1000), goods, declared: z.literal('on'), expires: z.iso.date() });
export const currentLicence = (list: Licence[], today: string) => list.find(l => l.status === 'approved' && l.expires_on >= today) ?? null;
