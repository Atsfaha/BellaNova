/* POST /api/checkout
   { mode: 'quote' | 'pay', items: [{variant_id, quantity}], email, shipping_rate_id, country, code,
     shipping_address, relay_point, note, locale }
   « quote » renvoie le calcul fait par la base ; « pay » crée la commande puis la session Stripe. */
import { supabaseAdmin, stripeClient, siteUrl, userFromRequest } from '../lib/env.mjs';
import { json, fail, readJson, sameOrigin, clientIp, dbMessage, str, address } from '../lib/http.mjs';
import { sessionParams, couponParams, cleanItems } from '../lib/checkout.mjs';

export const config = { path: '/api/checkout', method: 'POST' };

export default async (req, context) => {
  if (req.method !== 'POST') return fail(405, 'Méthode non autorisée');
  const site = siteUrl(req);
  if (!sameOrigin(req, site)) return fail(403, 'Origine refusée');
  const sb = supabaseAdmin();
  if (!sb) return fail(503, 'La boutique n’est pas encore configurée.', { code: 'not_configured' });

  const body = await readJson(req);
  const items = body && cleanItems(body.items);
  if (!items) return fail(400, 'Panier invalide.');
  const mode = body.mode === 'pay' ? 'pay' : 'quote';

  const ip = clientIp(req, context);
  const { data: allowed } = await sb.rpc('hit_rate_limit', { p_key: `checkout:${mode}:${ip}`, p_max: mode === 'pay' ? 10 : 60, p_window_seconds: 3600 });
  if (allowed === false) return fail(429, 'Trop de tentatives. Merci de réessayer dans quelques minutes.');

  const user = await userFromRequest(req, sb);
  const locale = body.locale === 'en' ? 'en' : 'fr';
  const shipping = address(body.shipping_address);
  const relay = body.relay_point && typeof body.relay_point === 'object' && str(body.relay_point.name, 200)
    ? { name: str(body.relay_point.name, 200), details: str(body.relay_point.details, 300) } : null;
  const payload = {
    items,
    email: user ? user.email : str(body.email, 200),
    user_id: user ? user.id : null,
    country: shipping ? shipping.country : (/^[A-Z]{2}$/.test(body.country || '') ? body.country : 'FR'),
    shipping_rate_id: /^[0-9a-f-]{36}$/i.test(body.shipping_rate_id || '') ? body.shipping_rate_id : null,
    code: str(body.code, 32),
    shipping_address: shipping,
    relay_point: relay,
    note: str(body.note, 1000),
    locale
  };

  if (mode === 'quote') {
    const { data, error } = await sb.rpc('checkout_quote', { p: payload, p_create: false });
    if (error) { const m = dbMessage(error); if (m.status === 500) console.error(error); return fail(m.status, m.message); }
    return json(200, { quote: data, payments: !!stripeClient() });
  }

  const stripe = stripeClient();
  if (!stripe) return fail(503, 'Le paiement en ligne n’est pas encore activé.', { code: 'payments_disabled' });
  if (!shipping) return fail(400, 'Merci de compléter votre adresse.');

  const { data: quote, error } = await sb.rpc('checkout_quote', { p: payload, p_create: true });
  if (error) { const m = dbMessage(error); if (m.status === 500) console.error(error); return fail(m.status, m.message); }

  try {
    let couponId = null;
    if (quote.discount_cents > 0) {
      const coupon = await stripe.coupons.create(couponParams(quote), { idempotencyKey: `coupon-${quote.order_id}` });
      couponId = coupon.id;
    }
    const session = await stripe.checkout.sessions.create(
      sessionParams(quote, { site, email: payload.email, locale, couponId }),
      { idempotencyKey: `session-${quote.order_id}` }
    );
    const { error: upd } = await sb.from('orders').update({ stripe_checkout_session_id: session.id }).eq('id', quote.order_id);
    if (upd) throw upd;
    return json(200, { url: session.url, number: quote.number });
  } catch (e) {
    console.error('[paiement] création de session impossible', e && e.message);
    await sb.rpc('cancel_order', { p_order: quote.order_id, p_note: 'Session de paiement non créée' });
    return fail(502, 'Le paiement n’a pas pu démarrer. Merci de réessayer.');
  }
};
