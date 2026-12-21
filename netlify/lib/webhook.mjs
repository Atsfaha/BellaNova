/* Traitement des événements Stripe, une fois la signature vérifiée.
   Chaque action est rejouable sans effet en double (Stripe peut renvoyer un même événement). */
const REFUND_STATUS = { succeeded: 'succeeded', pending: 'pending', requires_action: 'pending', failed: 'failed', canceled: 'failed' };

/* deps : { sb, notify(order, kind, alert), site } */
export async function handleEvent(event, deps) {
  const { sb } = deps;
  const obj = event.data && event.data.object;
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      if (obj.payment_status !== 'paid' && obj.payment_status !== 'no_payment_required') {
        return { action: 'attente' }; // virement ou moyen différé : on attend async_payment_succeeded
      }
      const id = obj.metadata && obj.metadata.order_id;
      if (!id) return { action: 'ignoré', reason: 'sans commande' };
      const { data: before } = await sb.from('orders').select('id,status,total_cents,currency,stripe_checkout_session_id').eq('id', id).maybeSingle();
      if (!before) return { action: 'ignoré', reason: 'commande inconnue' };
      if (before.stripe_checkout_session_id && before.stripe_checkout_session_id !== obj.id) {
        return { action: 'ignoré', reason: 'session différente' };
      }
      if (obj.amount_total !== before.total_cents || String(obj.currency).toUpperCase() !== String(before.currency).toUpperCase()) {
        await sb.from('order_events').insert({ order_id: id, status: before.status, note: `ALERTE : montant payé ${obj.amount_total} ${obj.currency} différent du total de la commande. Paiement à vérifier dans Stripe.` });
        await deps.notify(id, 'admin', 'Montant payé différent du total : commande non confirmée, à vérifier dans Stripe.');
        return { action: 'alerte montant' };
      }
      const wasPending = before.status === 'pending_payment';
      const { data: order, error } = await sb.rpc('confirm_order_payment', {
        p_order: id, p_payment_intent: typeof obj.payment_intent === 'string' ? obj.payment_intent : (obj.payment_intent && obj.payment_intent.id) || null
      });
      if (error) throw new Error(`confirm_order_payment : ${error.message}`);
      if (wasPending && order && order.status === 'paid') {
        await deps.notify(id, 'confirmed');
        await deps.notify(id, 'admin', order.stock_conflict ? 'Stock insuffisant pour au moins un article : à rembourser.' : null);
        return { action: 'payée' };
      }
      return { action: 'déjà traitée' };
    }
    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed': {
      const id = obj.metadata && obj.metadata.order_id;
      if (!id) return { action: 'ignoré' };
      const { data: o } = await sb.from('orders').select('status').eq('id', id).maybeSingle();
      if (!o || o.status !== 'pending_payment') return { action: 'déjà traitée' };
      const { error } = await sb.rpc('cancel_order', {
        p_order: id, p_note: event.type === 'checkout.session.expired' ? 'Paiement non effectué (session expirée)' : 'Paiement refusé'
      });
      if (error) throw new Error(`cancel_order : ${error.message}`);
      return { action: 'annulée' };
    }
    case 'charge.refunded': {
      const pi = typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent && obj.payment_intent.id;
      if (!pi) return { action: 'ignoré' };
      const { error } = await sb.rpc('record_refund', {
        p_payment_intent: pi, p_refunded_cents: obj.amount_refunded, p_refund_id: null, p_amount_cents: 0, p_status: null
      });
      if (error) throw new Error(`record_refund : ${error.message}`);
      return { action: 'remboursement' };
    }
    case 'refund.created':
    case 'refund.updated': {
      const pi = typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent && obj.payment_intent.id;
      if (!pi) return { action: 'ignoré' };
      const { error } = await sb.rpc('record_refund', {
        p_payment_intent: pi, p_refunded_cents: null, p_refund_id: obj.id, p_amount_cents: obj.amount, p_status: REFUND_STATUS[obj.status] || 'pending'
      });
      if (error) throw new Error(`record_refund : ${error.message}`);
      return { action: 'remboursement' };
    }
    default:
      return { action: 'ignoré' };
  }
}
