import { test } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { sessionParams, couponParams, cleanItems } from '../netlify/lib/checkout.mjs';
import { handleEvent } from '../netlify/lib/webhook.mjs';
import { sendEmail, templates } from '../netlify/lib/email.mjs';
import { address, sameOrigin } from '../netlify/lib/http.mjs';

const quote = {
  order_id: '11111111-1111-1111-1111-111111111111', number: 'BN-1001',
  lines: [{ variant_id: 'v', name: 'Robe', brand: 'Marque', size: 'M', color: 'Noir', sku: 'R-M', unit_cents: 3000, quantity: 2 }],
  subtotal_cents: 6000, discount_cents: 600, shipping_cents: 0, total_cents: 5400,
  shipping: { name: 'Point relais', method: 'relay' }, code: { code: 'BIENVENUE10', ok: true }
};

test('session Stripe : montants repris du calcul serveur', () => {
  const p = sessionParams(quote, { site: 'https://x.test', email: 'a@b.c', couponId: 'co_1', now: 0 });
  assert.equal(p.line_items[0].price_data.unit_amount, 3000);
  assert.equal(p.line_items[0].quantity, 2);
  assert.equal(p.line_items[0].price_data.product_data.name, 'Marque · Robe');
  assert.deepEqual(p.discounts, [{ coupon: 'co_1' }]);
  assert.equal(p.shipping_options[0].shipping_rate_data.fixed_amount.amount, 0);
  assert.equal(p.metadata.order_id, quote.order_id);
  assert.equal(p.success_url, 'https://x.test/?commande=BN-1001#merci');
  assert.ok(p.expires_at >= 30 * 60);
  assert.equal(couponParams(quote).amount_off, 600);
});

test('session Stripe : refuse des montants incohérents ou une remise sans coupon', () => {
  assert.throws(() => sessionParams({ ...quote, total_cents: 1 }, { site: 'x', email: 'a', couponId: 'c' }));
  assert.throws(() => sessionParams(quote, { site: 'x', email: 'a' }));
});

test('panier : seuls des identifiants et quantités valides passent', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  assert.deepEqual(cleanItems([{ variant_id: id, quantity: 2, price: 1 }]), [{ variant_id: id, quantity: 2 }]);
  assert.equal(cleanItems([{ variant_id: 'x', quantity: 1 }]), null);
  assert.equal(cleanItems([{ variant_id: id, quantity: 0 }]), null);
  assert.equal(cleanItems([{ variant_id: id, quantity: 1.5 }]), null);
  assert.equal(cleanItems([]), null);
  assert.equal(cleanItems('x'), null);
});

test('adresse : champs obligatoires et longueurs', () => {
  assert.equal(address({ full_name: 'A' }), null);
  const a = address({ full_name: 'A B', line1: '1 rue', postal_code: '75001', city: 'Paris', country: 'fr' });
  assert.equal(a.country, 'FR');
});

test('origine : appels venant d’un autre site refusés', () => {
  const req = (o) => new Request('https://shop.test/api/checkout', { method: 'POST', headers: o ? { origin: o } : {} });
  assert.equal(sameOrigin(req('https://shop.test'), 'https://shop.test'), true);
  assert.equal(sameOrigin(req('https://evil.test'), 'https://shop.test'), false);
});

test('webhook : signature Stripe vérifiée', async () => {
  const stripe = new Stripe('sk_test_x');
  const payload = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed', data: { object: {} } });
  const secret = 'whsec_test';
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  const ev = await stripe.webhooks.constructEventAsync(payload, header, secret);
  assert.equal(ev.id, 'evt_1');
  await assert.rejects(() => stripe.webhooks.constructEventAsync(payload.replace('evt_1', 'evt_2'), header, secret));
  await assert.rejects(() => stripe.webhooks.constructEventAsync(payload, header, 'whsec_autre'));
});

/* Faux client Supabase : enregistre les appels */
function fakeSb(order) {
  const calls = [];
  const sb = {
    calls,
    from: (t) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: t === 'orders' ? order : null }) }) }),
      insert: async (row) => { calls.push(['insert', t, row]); return { error: null }; }
    }),
    rpc: async (fn, args) => {
      calls.push(['rpc', fn, args]);
      if (fn === 'confirm_order_payment') { order = { ...order, status: 'paid', stock_conflict: false }; return { data: order, error: null }; }
      return { data: null, error: null };
    }
  };
  return sb;
}
const session = (o = {}) => ({ type: 'checkout.session.completed', data: { object: {
  id: 'cs_1', payment_status: 'paid', amount_total: 5400, currency: 'eur', payment_intent: 'pi_1', metadata: { order_id: 'o1' }, ...o } } });

test('webhook : paiement confirmé une seule fois, e-mails envoyés', async () => {
  const sb = fakeSb({ id: 'o1', status: 'pending_payment', total_cents: 5400, currency: 'EUR', stripe_checkout_session_id: 'cs_1' });
  const sent = [];
  const r = await handleEvent(session(), { sb, notify: async (id, k) => sent.push(k) });
  assert.equal(r.action, 'payée');
  assert.deepEqual(sb.calls.find((c) => c[1] === 'confirm_order_payment')[2], { p_order: 'o1', p_payment_intent: 'pi_1' });
  assert.deepEqual(sent, ['confirmed', 'admin']);
});

test('webhook : montant différent = commande non confirmée', async () => {
  const sb = fakeSb({ id: 'o1', status: 'pending_payment', total_cents: 5400, currency: 'EUR', stripe_checkout_session_id: 'cs_1' });
  const r = await handleEvent(session({ amount_total: 100 }), { sb, notify: async () => {} });
  assert.equal(r.action, 'alerte montant');
  assert.equal(sb.calls.some((c) => c[1] === 'confirm_order_payment'), false);
});

test('webhook : paiement différé en attente, session expirée annulée', async () => {
  const sb = fakeSb({ id: 'o1', status: 'pending_payment', total_cents: 5400, currency: 'EUR' });
  assert.equal((await handleEvent(session({ payment_status: 'unpaid' }), { sb, notify: async () => {} })).action, 'attente');
  const r = await handleEvent({ type: 'checkout.session.expired', data: { object: { metadata: { order_id: 'o1' } } } }, { sb, notify: async () => {} });
  assert.equal(r.action, 'annulée');
  assert.equal(sb.calls.at(-1)[1], 'cancel_order');
});

test('webhook : remboursement transmis à la base', async () => {
  const sb = fakeSb(null);
  await handleEvent({ type: 'charge.refunded', data: { object: { payment_intent: 'pi_1', amount_refunded: 2000 } } }, { sb });
  assert.equal(sb.calls[0][2].p_refunded_cents, 2000);
});

test('e-mail : rien n’est envoyé sans clé configurée', async () => {
  delete process.env.EMAIL_PROVIDER; delete process.env.EMAIL_API_KEY;
  let called = false;
  const r = await sendEmail({ to: 'a@b.c', subject: 's', html: 'h', settings: { fromEmail: 'x@y.z' } }, async () => { called = true; });
  assert.equal(r.sent, false);
  assert.equal(called, false);
});

test('e-mail : envoi Brevo ou Resend avec la clé', async () => {
  for (const provider of ['brevo', 'resend']) {
    process.env.EMAIL_PROVIDER = provider; process.env.EMAIL_API_KEY = 'k';
    let req;
    const r = await sendEmail({ to: 'a@b.c', subject: 's', html: 'h', settings: { fromName: 'BELLA NOVA', fromEmail: 'x@y.z' } },
      async (url, init) => { req = { url, init }; return { ok: true }; });
    assert.equal(r.sent, true);
    assert.match(req.url, provider === 'brevo' ? /brevo/ : /resend/);
  }
  delete process.env.EMAIL_PROVIDER; delete process.env.EMAIL_API_KEY;
});

test('e-mail : contenu échappé', () => {
  const m = templates.orderConfirmed({ number: 'BN-1', items: [{ product_name: '<script>', quantity: 1, unit_price_cents: 100 }], subtotal_cents: 100, discount_cents: 0, shipping_cents: 0, total_cents: 100, shipping_method: 'home', shipping_address: { full_name: 'A' } }, 'https://x.test');
  assert.ok(!m.html.includes('<script>'));
});
