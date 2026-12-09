// Run only against a disposable local database (see the guard below), never a live one.
import postgres from 'postgres';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
async function main() {
  const url = process.env.COMMERCE_TEST_DATABASE_URL;
  if (!url?.includes('127.0.0.1:55440')) throw Error('Isolated test database required');
  const sql = postgres(url, { max: 6, onnotice: () => {} });
  const seller = randomUUID(), buyer = randomUUID(), stranger = randomUUID(), admin = randomUUID();
  const row = async (id: string) => (await sql`select * from commerce_orders where id=${id}`)[0];
  const claim = async () => (await sql`select * from claim_commerce_payouts()`).map(r => r.id);

  async function paid(kind: 'gear' | 'charter' = 'gear') {
    let item: string = randomUUID();
    if (kind === 'gear') await sql`insert into listings(id,user_id,title,photos,price,stock_quantity) values (${item},${seller},'Reel',ARRAY['https://x/y.jpg'],100,5)`;
    else { const c = randomUUID(); await sql`insert into charters(id,name) values (${c},'Trip')`; item = (await sql`insert into charter_departures(charter_id,merchant_id,starts_at,ends_at,price_fils,capacity,is_active) values (${c},${seller},now()+interval '1 day',now()+interval '2 days',200000,6,true) returning id`)[0].id; }
    const [o] = await sql`select (reserve_commerce_order(${buyer},${randomUUID()},${kind},${item},1)).*`;
    await sql`update commerce_orders set stripe_session_id=${'cs_' + o.id} where id=${o.id}`;
    await sql`select fulfill_commerce_payment(${randomUUID()},'checkout.session.completed',${sql.json({ id: 'cs_' + o.id, metadata: { commerceOrderId: o.id }, payment_status: 'paid', amount_total: o.total_fils, currency: 'aed', payment_intent: 'pi_' + o.id })})`;
    return o.id as string;
  }
  async function shipped() { const id = await paid(); await sql`select advance_commerce_order(${id},${seller},'preparing')`; await sql`select advance_commerce_order(${id},${seller},'shipped','Aramex','T1')`; return id; }
  const decide = (id: string, who: string, d: string, note = 'because') => sql`select decide_commerce_order(${id},${who},${d},${note})`;
  const card = (id: string, type: string, outcome: string, dp = 'dp_' + id, ev: string = randomUUID()) => sql`select handle_commerce_card_event(${ev},${type},${'pi_' + id},${dp},${outcome}) ok`;
  try {
    await sql`insert into profiles(id,is_admin) values (${seller},false),(${buyer},false),(${stranger},false),(${admin},true)`;
    await sql`insert into commerce_merchants(user_id,display_name,stripe_account_id,enabled,delivery_days,seller_class,rental_paid_until) values (${seller},'S','acct_s',true,3,'dealer',now()+interval '30 days')`;
    // Held for dealers too; nothing released by shipping alone
    let id = await shipped(); let o = await row(id);
    assert.equal(o.hold_status, 'held'); assert.equal(o.seller_class, 'dealer'); assert.equal(o.commission_fils, 0); assert.deepEqual(await claim(), []);
    // Seller cannot confirm delivery; buyer can, and that releases once
    await assert.rejects(sql`select advance_commerce_order(${id},${seller},'delivered')`);
    await sql`select advance_commerce_order(${id},${buyer},'delivered')`;
    const both = (await Promise.all([claim(), claim()])).flat(); assert.deepEqual(both, [id], 'two workers never claim one payout');
    assert.deepEqual(await claim(), [], 'not retried immediately');
    await sql`select record_commerce_payout(${id},'release',${'tr_' + id},390)`; assert.equal((await row(id)).status, 'completed'); assert.equal((await row(id)).stripe_fee_fils, 390);
    await assert.rejects(sql`select record_commerce_payout(${id},'release','tr_again')`); await assert.rejects(decide(id, admin, 'refund')); await assert.rejects(sql`select open_commerce_dispute(${id},${buyer},'too late now')`);
    // 7 days after the carrier shows delivery
    id = await shipped(); const at = (ago: string) => sql`select record_carrier_delivery(${id},${admin},now()-${ago}::interval)`;
    await assert.rejects(sql`select record_carrier_delivery(${id},${seller},now())`); await assert.rejects(sql`select record_carrier_delivery(${id},${admin},now()+interval '1 hour')`);
    await sql`update commerce_orders set paid_at=now()-interval '10 days' where id=${id}`;
    await at('6 days 23 hours'); assert.deepEqual(await claim(), []); await at('7 days 1 minute'); assert.deepEqual(await claim(), [id]);
    await sql`select record_commerce_payout(${id},'release',${'tr_' + id})`;
    // Buyer problem freezes everything until the admin decides
    id = await shipped(); await assert.rejects(sql`select open_commerce_dispute(${id},${stranger},'not my order')`);
    await sql`select open_commerce_dispute(${id},${buyer},'It arrived broken')`; await assert.rejects(sql`select open_commerce_dispute(${id},${buyer},'again please')`);
    await assert.rejects(sql`select advance_commerce_order(${id},${buyer},'delivered')`);
    await sql`update commerce_orders set release_at=now()-interval '1 day' where id=${id}`; assert.deepEqual(await claim(), []);
    await assert.rejects(decide(id, seller, 'release')); await assert.rejects(decide(id, buyer, 'refund')); await assert.rejects(decide(id, admin, 'refund', ' ')); await assert.rejects(decide(id, admin, 'keep'));
    await decide(id, admin, 'refund'); o = await row(id); assert.equal(o.status, 'refund_pending'); await assert.rejects(decide(id, admin, 'release'));
    assert.deepEqual(await claim(), [id]); await assert.rejects(sql`select record_commerce_payout(${id},'release','tr_x')`); await sql`select record_commerce_payout(${id},'refund',${'re_' + id})`; assert.equal((await row(id)).status, 'refunded');
    assert.equal((await sql`select status from commerce_disputes where order_id=${id}`)[0].status, 'refunded');
    // Admin can side with the seller
    id = await shipped(); await sql`select open_commerce_dispute(${id},${buyer},'Changed my mind')`; await decide(id, admin, 'release'); assert.deepEqual(await claim(), [id]); await sql`select record_commerce_payout(${id},'release',${'tr_' + id})`;
    // Card disputes: freeze, admin blocked, duplicates ignored, lost closes, won needs an admin
    id = await shipped(); const ev = randomUUID(); await card(id, 'charge.dispute.created', 'fraudulent', 'dp_' + id, ev); await card(id, 'charge.dispute.created', 'fraudulent', 'dp_' + id, ev);
    assert.equal((await sql`select count(*)::int c from commerce_disputes where order_id=${id}`)[0].c, 1); await assert.rejects(decide(id, admin, 'release'));
    await card(id, 'charge.dispute.closed', 'lost'); assert.equal((await row(id)).hold_status, 'refunded'); assert.deepEqual(await claim(), []);
    id = await shipped(); await card(id, 'charge.dispute.closed', 'won'); await card(id, 'charge.dispute.created', 'fraudulent'); assert.equal((await row(id)).frozen, false, 'late "created" cannot reopen');
    assert.equal((await sql`select handle_commerce_card_event(${randomUUID()},'charge.refunded','pi_unknown',null,null) ok`)[0].ok, false);
    await card(id, 'charge.refunded', '', undefined); assert.equal((await row(id)).frozen, true, 'refund made in Stripe blocks payout');
    // Frozen or failing mid-payout is never stuck
    id = await shipped(); await sql`select advance_commerce_order(${id},${buyer},'delivered')`; assert.deepEqual(await claim(), [id]); await assert.rejects(decide(id, admin, 'refund'));
    await card(id, 'charge.refunded', '', undefined); await sql`update commerce_orders set next_payout_attempt_at=now()-interval '1 minute' where id=${id}`; assert.deepEqual(await claim(), []);
    await decide(id, admin, 'refund'); assert.deepEqual(await claim(), [], 'waits for any running payout'); 
    // Charters: operator alone cannot release; customer can, only after the trip
    id = await paid('charter'); o = await row(id); assert.equal(o.commission_fils, 20000, '10% charter commission'); await assert.rejects(sql`select advance_commerce_order(${id},${buyer},'delivered')`);
    const hrs = async () => Number((await sql`select extract(epoch from o.release_at-now())/3600 h from commerce_orders o where id=${id}`)[0].h);
    assert.ok(Math.abs(await hrs() - 96) < 0.1, '48 hours after the trip ends');
    await sql`update charter_departures set ends_at=ends_at+interval '1 day' where id=${o.departure_id}`; assert.ok(Math.abs(await hrs() - 120) < 0.1, 'moved later');
    await sql`update charter_departures set starts_at=now()-interval '2 days',ends_at=now()-interval '1 day' where id=${o.departure_id}`; assert.ok(Math.abs(await hrs() - 120) < 0.1, 'never brought forward');
    await sql`select advance_commerce_order(${id},${seller},'completed')`; assert.deepEqual(await claim(), []); await sql`select advance_commerce_order(${id},${buyer},'delivered')`; assert.deepEqual(await claim(), [id]);
    id = await paid('charter'); await sql`update commerce_orders set release_at=now()-interval '1 minute' where id=${id}`; assert.deepEqual(await claim(), [id], 'silent customer');
    id = await paid('charter'); await sql`select open_commerce_dispute(${id},${buyer},'The trip was cancelled')`; await sql`update commerce_orders set release_at=now()-interval '1 minute' where id=${id}`; assert.deepEqual(await claim(), [], 'reported trip stays frozen');
    // Orders from before this change are never paid out
    id = await shipped(); await sql`update commerce_orders set hold_status='none',release_at=now()-interval '1 day' where id=${id}`; assert.deepEqual(await claim(), []);
    // Permissions and billing guard
    for (const f of ['decide_commerce_order(uuid,uuid,text,text)', 'claim_commerce_payouts()', 'record_commerce_payout(uuid,text,text,integer)', 'record_carrier_delivery(uuid,uuid,timestamptz)', 'open_commerce_dispute(uuid,uuid,text)', 'handle_commerce_card_event(text,text,text,text,text)', 'assert_commerce_admin(uuid)', 'advance_commerce_order(uuid,uuid,text,text,text)'])
      for (const r of ['anon', 'authenticated']) assert.equal((await sql`select has_function_privilege(${r},${f},'execute') p`)[0].p, false, `${r} ${f}`);
    const as = (q: string) => sql.begin(async t => { await t.unsafe('set local role authenticated'); await t.unsafe(q); });
    for (const c of ["subscription_tier='pro'", 'verified_retailer=true', 'is_admin=true', 'listing_slots_included=999', "stripe_customer_id='x'"]) await assert.rejects(as(`update profiles set ${c} where id='${stranger}'`), /cannot be changed/, c);
    await as(`update profiles set display_name='ok' where id='${stranger}'`);
    await assert.rejects(as(`insert into listings(id,user_id,title,is_boosted) values ('${randomUUID()}','${stranger}','x',true)`), /cannot be set/);
    const mine = randomUUID(); await as(`insert into listings(id,user_id,title) values ('${mine}','${stranger}','x')`); await assert.rejects(as(`update listings set is_boosted=true where id='${mine}'`)); await as(`update listings set title='y' where id='${mine}'`);
    assert.equal((await sql`select listing_slots_used u from profiles where id=${stranger}`)[0].u, 1, 'slot counter still works for users');
    await sql`update profiles set subscription_tier='business' where id=${stranger}`; assert.equal((await sql`select listing_slots_included s from profiles where id=${stranger}`)[0].s, 999999, 'server can still upgrade');
    console.log('PASS held payments');
  } finally { await sql.end(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
