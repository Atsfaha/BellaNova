/* POST /api/admin/order : actions du back-office qui demandent une clé secrète.
   { action: 'refund', order_id, amount_cents, reason }  → remboursement Stripe (total ou partiel)
   { action: 'notify', order_id, kind: 'shipped' | 'status', note } → e-mail à la cliente
   Réservé aux comptes « admin » (remboursement) ou « staff » (e-mails). */
import { supabaseAdmin, stripeClient, siteUrl, userFromRequest } from '../lib/env.mjs';
import { json, fail, readJson, sameOrigin, str } from '../lib/http.mjs';
import { notifier } from '../lib/notify.mjs';

export const config = { path: '/api/admin/order', method: 'POST' };

const LABELS = {
  paid: 'Paiement reçu', preparing: 'En préparation', shipped: 'Expédiée', delivered: 'Livrée',
  cancelled: 'Annulée', refunded: 'Remboursée', partially_refunded: 'Remboursée en partie'
};

export default async (req) => {
  const site = siteUrl(req);
  if (!sameOrigin(req, site)) return fail(403, 'Origine refusée');
  const sb = supabaseAdmin();
  if (!sb) return fail(503, 'Serveur non configuré (SUPABASE_SERVICE_ROLE_KEY).');
  const user = await userFromRequest(req, sb);
  if (!user) return fail(401, 'Connexion requise');
  const { data: prof } = await sb.from('profiles').select('role').eq('id', user.id).maybeSingle();
  const role = prof && prof.role;
  if (role !== 'admin' && role !== 'staff') return fail(403, 'Accès refusé');

  const body = await readJson(req);
  if (!body || !/^[0-9a-f-]{36}$/i.test(body.order_id || '')) return fail(400, 'Requête invalide');
  const { data: order } = await sb.from('orders').select('*').eq('id', body.order_id).maybeSingle();
  if (!order) return fail(404, 'Commande introuvable');

  if (body.action === 'notify') {
    const notify = notifier(sb, site);
    let r;
    if (body.kind === 'shipped') {
      const { data: sh } = await sb.from('shipments').select('*, carrier:carrier_id(name)').eq('order_id', order.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      r = await notify(order.id, 'shipped', sh ? { ...sh, carrier_name: sh.carrier && sh.carrier.name } : null);
    } else {
      r = await notify(order.id, 'status', { label: LABELS[order.status] || order.status, note: str(body.note, 500) });
    }
    return json(200, { sent: !!(r && r.sent) });
  }

  if (body.action === 'refund') {
    if (role !== 'admin') return fail(403, 'Seul un compte administrateur peut rembourser.');
    const stripe = stripeClient();
    if (!stripe) return fail(503, 'Le paiement en ligne n’est pas encore activé.');
    if (!order.stripe_payment_intent_id) return fail(400, 'Cette commande n’a pas de paiement Stripe.');
    const left = order.total_cents - order.refunded_cents;
    const amount = Number(body.amount_cents);
    if (!Number.isInteger(amount) || amount < 1 || amount > left) return fail(400, `Montant invalide (maximum ${(left / 100).toFixed(2)} €).`);
    try {
      const refund = await stripe.refunds.create(
        { payment_intent: order.stripe_payment_intent_id, amount, metadata: { order_id: order.id, by: user.id }, reason: 'requested_by_customer' },
        { idempotencyKey: `refund-${order.id}-${order.refunded_cents}-${amount}` }
      );
      const status = refund.status === 'succeeded' ? 'succeeded' : refund.status === 'failed' || refund.status === 'canceled' ? 'failed' : 'pending';
      await sb.from('refunds').upsert({
        order_id: order.id, amount_cents: amount, reason: str(body.reason, 300) || 'Remboursement', status,
        stripe_refund_id: refund.id, created_by: user.id
      }, { onConflict: 'stripe_refund_id' });
      if (status === 'succeeded') {
        await sb.rpc('record_refund', { p_payment_intent: order.stripe_payment_intent_id, p_refunded_cents: order.refunded_cents + amount, p_refund_id: null, p_amount_cents: 0, p_status: null });
      }
      return json(200, { refund: { id: refund.id, status, amount_cents: amount } });
    } catch (e) {
      console.error('[remboursement]', e && e.message);
      return fail(502, `Stripe a refusé le remboursement : ${str(e && e.message, 200)}`);
    }
  }
  return fail(400, 'Action inconnue');
};
