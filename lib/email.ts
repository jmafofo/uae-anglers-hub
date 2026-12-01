/**
 * Email utility using Resend.
 * Sends banner bid, contact and member suggestion emails.
 */

import { Resend } from 'resend';

const ADMIN_EMAIL = 'info@uaeangler.com';
const SUPPORT_EMAIL = 'support@uaeangler.com';
// Keep automated notifications distinct from the connected support mailbox so
// inbound contact submissions are not classified as the mailbox's sent mail.
const FROM_EMAIL = 'UAEAngler Website <notifications@uaeangler.com>';

function getResend(): Resend | null {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not set, emails will be logged only');
    return null;
  }
  return new Resend(process.env.RESEND_API_KEY);
}

export async function sendBidApprovalRequest(params: {
  bidId: string;
  businessName: string;
  businessEmail: string;
  slotLabel: string;
  durationDays: number;
  totalAmount: number;
  imageUrl: string;
  targetUrl: string;
  adminUrl: string;
}): Promise<void> {
  const resend = getResend();
  const subject = `New Banner Bid: ${params.businessName} — ${params.slotLabel}`;

  const html = `
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
      <h2 style="color: #0d1f33;">New Banner Bid Pending Approval</h2>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Business</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(params.businessName)}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Email</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(params.businessEmail)}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Slot</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(params.slotLabel)}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Duration</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${params.durationDays} days</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Total Amount</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">AED ${params.totalAmount.toFixed(2)}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Target URL</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><a href="${escapeHtml(params.targetUrl)}">${escapeHtml(params.targetUrl)}</a></td></tr>
      </table>
      ${params.imageUrl ? `<p><strong>Banner Preview:</strong></p><img src="${escapeHtml(params.imageUrl)}" alt="Banner" style="max-width: 100%; border: 1px solid #ddd; border-radius: 8px;" />` : ''}
      <p style="margin-top: 24px;">
        <a href="${escapeHtml(params.adminUrl)}" style="display: inline-block; background: #0d1f33; color: #fff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">Review in Admin Dashboard</a>
      </p>
      <p style="color: #666; font-size: 12px; margin-top: 24px;">This bid requires manual approval before the banner goes live and payment is captured.</p>
    </div>
  `;

  if (!resend) {
    console.log('[email] Would send:', { to: ADMIN_EMAIL, subject, html: html.slice(0, 200) + '...' });
    return;
  }

  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: ADMIN_EMAIL,
    replyTo: ADMIN_EMAIL,
    subject,
    html,
  });

  if (error) {
    console.error('[email] Failed to send approval request:', error);
  }
}

export async function sendBidStatusUpdate(params: {
  to: string;
  businessName: string;
  slotLabel: string;
  status: 'approved' | 'rejected';
  adminNotes?: string | null;
}): Promise<void> {
  const resend = getResend();
  const subject = params.status === 'approved'
    ? `Your banner ad on UAE Anglers Hub is now live`
    : `Your banner bid was not approved`;

  const html = params.status === 'approved'
    ? `
      <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
        <h2 style="color: #0d1f33;">Banner ad approved</h2>
        <p>Hi ${escapeHtml(params.businessName)},</p>
        <p>Your banner ad for <strong>${escapeHtml(params.slotLabel)}</strong> has been approved and is now live on UAE Anglers Hub.</p>
        <p>Payment has been processed. Thank you for advertising with us!</p>
        ${params.adminNotes ? `<p style="color: #666; font-size: 13px;"><strong>Note from admin:</strong> ${escapeHtml(params.adminNotes)}</p>` : ''}
        <p style="margin-top: 24px; color: #666; font-size: 12px;">UAE Anglers Hub — <a href="https://uaeangler.com">uaeangler.com</a></p>
      </div>
    `
    : `
      <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
        <h2 style="color: #0d1f33;">Banner Bid Not Approved</h2>
        <p>Hi ${escapeHtml(params.businessName)},</p>
        <p>Unfortunately, your banner bid for <strong>${escapeHtml(params.slotLabel)}</strong> was not approved at this time.</p>
        <p>No payment has been charged. If you have any questions, please reply to this email or contact us at info@uaeangler.com.</p>
        ${params.adminNotes ? `<p style="color: #666; font-size: 13px;"><strong>Note from admin:</strong> ${escapeHtml(params.adminNotes)}</p>` : ''}
        <p style="margin-top: 24px; color: #666; font-size: 12px;">UAE Anglers Hub — <a href="https://uaeangler.com">uaeangler.com</a></p>
      </div>
    `;

  if (!resend) {
    console.log('[email] Would send:', { to: params.to, subject, html: html.slice(0, 200) + '...' });
    return;
  }

  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: params.to,
    replyTo: ADMIN_EMAIL,
    subject,
    html,
  });

  if (error) {
    console.error('[email] Failed to send status update:', error);
  }
}

export async function sendContactMessage(params: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const resend = getResend();
  const recipient = params.subject === 'Press / media'
    ? 'press@uaeangler.com'
    : params.subject === 'Partnership / advertising'
      ? 'partnerships@uaeangler.com'
      : ADMIN_EMAIL;
  const subject = `Website contact: ${params.subject}`;
  const html = `
    <div style="font-family: system-ui, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
      <h2 style="color: #0d1f33;">New UAE Anglers Hub Contact Message</h2>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Name</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(params.name)}</td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Email</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><a href="mailto:${escapeHtml(params.email)}">${escapeHtml(params.email)}</a></td></tr>
        <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Subject</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${escapeHtml(params.subject)}</td></tr>
      </table>
      <p style="white-space: pre-wrap; line-height: 1.6;">${escapeHtml(params.message)}</p>
    </div>
  `;

  if (!resend) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RESEND_API_KEY is not configured');
    }

    console.log('[email] Would send contact message:', {
      to: recipient,
      subject,
      from: params.email,
      message: params.message.slice(0, 200),
    });
    return;
  }

  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: recipient,
    replyTo: params.email,
    subject,
    html,
  });

  if (error) {
    console.error('[email] Failed to send contact message:', error);
    throw new Error('Failed to send contact message');
  }
}

/** Throws unless the mail service accepted it, so the caller can try again later. */
export async function sendSuggestionToSupport(params: {
  id: string;
  title: string;
  body: string | null;
  category: string;
  createdAt: string;
  author: string;
  replyTo?: string;
}): Promise<void> {
  const resend = getResend();
  if (!resend) throw new Error('RESEND_API_KEY is not configured');
  const title = params.title.replace(/\s+/g, ' ').trim();
  const sent = new Date(params.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', dateStyle: 'medium', timeStyle: 'short' });
  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: SUPPORT_EMAIL,
    replyTo: params.replyTo,
    subject: `Member suggestion: ${title}`,
    html: `
    <div style="font-family: system-ui, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
      <h2 style="color: #15313f;">${escapeHtml(title)}</h2>
      <p style="color: #555;">${escapeHtml(params.category)} · from ${escapeHtml(params.author)} · ${escapeHtml(sent)} UAE time</p>
      <p style="white-space: pre-wrap; line-height: 1.6;">${escapeHtml(params.body || 'No further details were given.')}</p>
      <p style="margin-top: 24px;"><a href="https://uaeangler.com/suggestions?sort=newest" style="display: inline-block; background: #23675e; color: #fff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">Set its status</a></p>
      <p style="color: #555; font-size: 12px;">${params.replyTo ? `To answer, write to <a href="mailto:${escapeHtml(params.replyTo)}">${escapeHtml(params.replyTo)}</a>. Some mail apps reply to the website instead, so check the address.` : 'This member has no confirmed email address, so replies will not reach them.'}</p>
    </div>`,
  }, { idempotencyKey: `suggestion-${params.id}` });
  if (error) throw new Error(error.message);
}

export type ReviewItem = { kind: 'report' | 'spot' | 'video'; title: string };
const REVIEW = {
  report: { one: 'reported post', many: 'reported posts', path: '/admin/moderation' },
  spot: { one: 'suggested spot', many: 'suggested spots', path: '/admin/contributions' },
  video: { one: 'video to approve', many: 'videos to approve', path: '/admin/videos' },
};

/** Throws unless the mail service accepted it, so the caller can try again later. */
export async function sendReviewAlert(items: ReviewItem[], idempotencyKey: string): Promise<void> {
  const resend = getResend();
  if (!resend) throw new Error('RESEND_API_KEY is not configured');
  const groups = (Object.keys(REVIEW) as Array<keyof typeof REVIEW>)
    .map((kind) => ({ ...REVIEW[kind], items: items.filter((i) => i.kind === kind) }))
    .filter((g) => g.items.length)
    .map((g) => ({ ...g, label: `${g.items.length} ${g.items.length === 1 ? g.one : g.many}` }));
  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: SUPPORT_EMAIL,
    subject: `Needs review: ${groups.map((g) => g.label).join(', ')}`,
    html: `
    <div style="font-family: system-ui, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
      <h2 style="color: #15313f;">Waiting for your review</h2>
      ${groups.map((g) => `<h3 style="color: #15313f;">${g.label}</h3><ul style="line-height: 1.6;">${g.items.map((i) => `<li>${escapeHtml(i.title)}</li>`).join('')}</ul><p><a href="https://uaeangler.com${g.path}" style="color: #23675e; font-weight: 600;">Review on UAEAngler</a></p>`).join('')}
    </div>`,
  }, { idempotencyKey });
  if (error) throw new Error(error.message);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Tells support a charter business or boat is waiting for approval. */
export async function sendCharterReviewAlert(what: string): Promise<void> {
  const resend = getResend();
  if (!resend) throw new Error('RESEND_API_KEY is not configured');
  const { error } = await resend.emails.send({
    from: FROM_EMAIL, to: SUPPORT_EMAIL, subject: 'Charter waiting for approval',
    text: `${what.replace(/\s+/g, ' ')}\n\nReview it: https://uaeangler.com/admin/charters`,
  });
  if (error) throw new Error(error.message);
}

export async function sendCharterBookingEmail(to: string, title: string, details: string, id: string): Promise<void> {
  const resend = getResend();
  if (!resend) throw new Error('RESEND_API_KEY is not configured');
  const { error } = await resend.emails.send({
    from: 'UAEAngler <notifications@uaeangler.com>', to, replyTo: ADMIN_EMAIL, subject: title.replace(/\s+/g, ' '),
    text: `${title}\n\n${details}\n\nOpen the booking: https://uaeangler.com/charter-bookings/${id}`,
  });
  if (error) throw new Error(error.message);
}

export async function sendDealerLicenceAlert(business: string): Promise<void> {
  const resend = getResend();
  if (!resend) throw new Error('RESEND_API_KEY is not configured');
  const { error } = await resend.emails.send({ from: FROM_EMAIL, to: SUPPORT_EMAIL, subject: 'Dealer trade licence to check', text: `${business.replace(/\s+/g, ' ')}\n\nReview it: https://uaeangler.com/admin/dealers` });
  if (error) throw new Error(error.message);
}

export async function sendDealerLicenceResult(to: string, approved: boolean, goods: string, note: string): Promise<void> {
  const resend = getResend();
  if (!resend) throw new Error('RESEND_API_KEY is not configured');
  const { error } = await resend.emails.send({ from: 'UAEAngler <notifications@uaeangler.com>', to, replyTo: ADMIN_EMAIL, subject: approved ? 'Your trade licence is approved' : 'Your trade licence needs a change', text: `${approved ? `You may show: ${goods}.` : 'We could not approve it.'}${note ? `\n\n${note}` : ''}\n\nhttps://uaeangler.com/dealers/join` });
  if (error) throw new Error(error.message);
}
