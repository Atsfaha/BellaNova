/* E-mails transactionnels : fournisseur au choix (Brevo ou Resend) via EMAIL_PROVIDER.
   Sans fournisseur configuré, aucun e-mail n'est envoyé et la raison est écrite dans les journaux Netlify. */
import { env } from './env.mjs';

const C = { ivoire: '#f8f4ec', creme: '#efe6d6', noir: '#0e0d0c', chocolat: '#4a3226', or: '#b39463', gris: '#6f665e' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = (c) => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

function layout(title, body, site) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:${C.ivoire};font-family:Jost,Helvetica,Arial,sans-serif;color:${C.noir}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.ivoire}"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf9f5;border:1px solid ${C.creme}">
<tr><td align="center" style="padding:28px 24px 8px;font-family:'Cormorant Garamond',Georgia,serif;font-size:26px;letter-spacing:6px;color:${C.noir}">BELLA NOVA</td></tr>
<tr><td align="center" style="padding:0 24px 20px;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${C.or}">L’élégance dans chaque détail.</td></tr>
<tr><td style="padding:8px 32px 28px;font-size:15px;line-height:1.6">
<h1 style="font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;font-size:28px;margin:0 0 16px;color:${C.chocolat}">${esc(title)}</h1>
${body}</td></tr>
<tr><td align="center" style="padding:18px 24px;border-top:1px solid ${C.creme};font-size:12px;color:${C.gris}"><a href="${esc(site)}" style="color:${C.chocolat}">${esc(site.replace(/^https?:\/\//, ''))}</a></td></tr>
</table></td></tr></table></body></html>`;
}

function itemsTable(order) {
  const rows = (order.items || []).map((i) => `<tr><td style="padding:6px 0">${esc(i.product_name)}<br><span style="color:${C.gris};font-size:13px">${esc(i.size || '')}${i.color_name ? ' · ' + esc(i.color_name) : ''} · ×${i.quantity}</span></td><td align="right" style="padding:6px 0;white-space:nowrap">${eur(i.unit_price_cents * i.quantity)}</td></tr>`).join('');
  const line = (l, v, b) => `<tr><td style="padding:4px 0;${b ? 'font-weight:600' : ''}">${l}</td><td align="right" style="padding:4px 0;${b ? 'font-weight:600' : ''}">${v}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.creme};border-bottom:1px solid ${C.creme};margin:16px 0">${rows}
${line('Sous-total', eur(order.subtotal_cents))}${order.discount_cents ? line('Remise' + (order.discount_code ? ' (' + esc(order.discount_code) + ')' : ''), '−' + eur(order.discount_cents)) : ''}
${line(esc(order.shipping_name || 'Livraison'), order.shipping_cents ? eur(order.shipping_cents) : 'Offerte')}${line('Total payé', eur(order.total_cents), true)}</table>`;
}

function deliveryText(order) {
  const a = order.shipping_address || {};
  const r = order.relay_point;
  const addr = [a.full_name, a.line1, a.line2, `${a.postal_code || ''} ${a.city || ''}`.trim()].filter(Boolean).map(esc).join('<br>');
  if (order.shipping_method === 'relay') {
    return `<p><b>Livraison en point relais</b><br>${r && r.name ? esc(r.name) + '<br>' : 'Nous choisissons le point relais le plus proche de votre adresse et vous l’indiquons à l’expédition.<br>'}<span style="color:${C.gris}">Adresse de contact :</span><br>${addr}</p>`;
  }
  return `<p><b>Livraison à domicile</b><br>${addr}</p>`;
}

export const templates = {
  orderConfirmed(order, site) {
    return {
      subject: `Votre commande ${order.number} est confirmée`,
      html: layout('Merci pour votre commande', `<p>Bonjour${order.shipping_address && order.shipping_address.full_name ? ' ' + esc(order.shipping_address.full_name.split(' ')[0]) : ''},</p>
<p>Nous avons bien reçu votre paiement pour la commande <b>${esc(order.number)}</b>. Nous la préparons avec soin et vous écrirons dès son expédition.</p>
${itemsTable(order)}${deliveryText(order)}
<p style="color:${C.gris};font-size:13px">Vous disposez de 14 jours après réception pour vous rétracter, depuis votre compte ou en répondant à cet e-mail.</p>`, site)
    };
  },
  orderShipped(order, shipment, site) {
    const link = shipment && shipment.tracking_url ? `<p><a href="${esc(shipment.tracking_url)}" style="display:inline-block;background:${C.noir};color:#fff;padding:12px 22px;text-decoration:none;letter-spacing:2px;font-size:12px;text-transform:uppercase">Suivre mon colis</a></p>` : '';
    return {
      subject: `Votre commande ${order.number} est en route`,
      html: layout('Votre colis est en route', `<p>Votre commande <b>${esc(order.number)}</b> vient d’être expédiée${shipment && shipment.carrier_name ? ' avec ' + esc(shipment.carrier_name) : ''}.</p>
${shipment && shipment.tracking_number ? `<p>Numéro de suivi : <b>${esc(shipment.tracking_number)}</b></p>` : ''}${link}${deliveryText(order)}`, site)
    };
  },
  orderStatus(order, label, note, site) {
    return {
      subject: `Commande ${order.number} : ${label}`,
      html: layout(label, `<p>Le statut de votre commande <b>${esc(order.number)}</b> a changé : <b>${esc(label)}</b>.</p>${note ? `<p>${esc(note)}</p>` : ''}<p><a href="${esc(site)}/#compte" style="color:${C.chocolat}">Voir ma commande</a></p>`, site)
    };
  },
  adminNewOrder(order, site, alert) {
    return {
      subject: `${alert ? '⚠ ' : ''}Nouvelle commande ${order.number} · ${eur(order.total_cents)}`,
      html: layout(`Nouvelle commande ${order.number}`, `${alert ? `<p style="color:#9b2c2c"><b>${esc(alert)}</b></p>` : ''}<p>${esc(order.email)}</p>${itemsTable(order)}${deliveryText(order)}<p><a href="${esc(site)}/admin/#/commandes/${esc(order.id)}" style="color:${C.chocolat}">Ouvrir dans l’administration</a></p>`, site)
    };
  }
};

/* Expéditeur : réglages du back-office (Paramètres › E-mails), sinon EMAIL_FROM */
export async function emailSettings(sb) {
  let s = {};
  if (sb) {
    const { data } = await sb.from('settings').select('value').eq('key', 'emails').maybeSingle();
    s = (data && data.value) || {};
  }
  const fromEnv = env('EMAIL_FROM');
  const m = fromEnv.match(/^(.*)<(.+)>$/);
  return {
    fromName: s.from_name || (m ? m[1].trim() : 'BELLA NOVA'),
    fromEmail: s.from_email || (m ? m[2].trim() : fromEnv),
    admin: s.admin_notify_email || ''
  };
}

export async function sendEmail({ to, subject, html, settings }, fetchImpl = fetch) {
  // Resend par défaut (choix de la boutique, 21 déc. 2026) ; EMAIL_PROVIDER=brevo pour changer
  const provider = (env('EMAIL_PROVIDER') || 'resend').toLowerCase();
  const key = env('EMAIL_API_KEY');
  if (!key || !settings.fromEmail || !to) {
    console.log(`[e-mail] non envoyé (${!key ? 'fournisseur non configuré' : 'adresse manquante'}) : ${subject}`);
    return { sent: false };
  }
  let res;
  if (provider === 'brevo') {
    res = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: settings.fromName, email: settings.fromEmail }, to: [{ email: to }], subject, htmlContent: html })
    });
  } else if (provider === 'resend') {
    res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: `${settings.fromName} <${settings.fromEmail}>`, to: [to], subject, html })
    });
  } else {
    console.log(`[e-mail] fournisseur inconnu « ${provider} » (brevo ou resend)`);
    return { sent: false };
  }
  if (!res.ok) {
    console.error(`[e-mail] échec ${res.status} : ${subject}`);
    return { sent: false, status: res.status };
  }
  return { sent: true };
}

/* Commande complète avec ses articles, pour les e-mails */
export async function loadOrder(sb, id) {
  const { data } = await sb.from('orders').select('*, items:order_items(*)').eq('id', id).maybeSingle();
  return data;
}
