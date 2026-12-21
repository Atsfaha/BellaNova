/* Envoi des e-mails liés à une commande (cliente et boutique). Ne bloque jamais le traitement :
   une erreur d'envoi est écrite dans les journaux et dans l'historique de la commande. */
import { templates, emailSettings, sendEmail, loadOrder } from './email.mjs';

export function notifier(sb, site) {
  return async (orderId, kind, extra = null) => {
    try {
      const order = await loadOrder(sb, orderId);
      if (!order) return;
      const settings = await emailSettings(sb);
      let mail, to;
      if (kind === 'admin') { mail = templates.adminNewOrder(order, site, extra); to = settings.admin; }
      else if (kind === 'confirmed') { mail = templates.orderConfirmed(order, site); to = order.email; }
      else if (kind === 'shipped') { mail = templates.orderShipped(order, extra, site); to = order.email; }
      else if (kind === 'status') { mail = templates.orderStatus(order, extra.label, extra.note, site); to = order.email; }
      else return;
      const r = await sendEmail({ to, ...mail, settings });
      if (kind !== 'admin') {
        await sb.from('order_events').insert({
          order_id: orderId, status: order.status, notify: r.sent,
          note: r.sent ? `E-mail envoyé : ${mail.subject}` : `E-mail non envoyé (service d’e-mail non configuré) : ${mail.subject}`
        });
      }
      return r;
    } catch (e) {
      console.error('[e-mail] erreur', e);
    }
  };
}
