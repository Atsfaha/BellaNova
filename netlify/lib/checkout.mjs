/* Construction de la session de paiement Stripe à partir du calcul fait par la base.
   Fonction pure (testée dans tests/checkout.test.js) : aucun montant ne vient du navigateur. */

export function lineName(l) {
  return l.brand ? `${l.brand} · ${l.name}` : l.name;
}

export function sessionParams(quote, { site, email, locale = 'fr', couponId = null, now = Date.now() }) {
  if (!quote || !quote.order_id) throw new Error('Commande absente');
  const en = locale === 'en';
  const sum = quote.lines.reduce((a, l) => a + l.unit_cents * l.quantity, 0);
  if (sum !== quote.subtotal_cents || sum - quote.discount_cents + quote.shipping_cents !== quote.total_cents) {
    throw new Error('Montants incohérents');
  }
  if (quote.discount_cents > 0 && !couponId) throw new Error('Remise sans coupon');
  const ship = quote.shipping || {};
  return {
    mode: 'payment',
    locale: en ? 'en' : 'fr',
    customer_email: email,
    client_reference_id: quote.order_id,
    metadata: { order_id: quote.order_id, order_number: quote.number },
    payment_intent_data: {
      metadata: { order_id: quote.order_id, order_number: quote.number },
      description: `BELLA NOVA ${quote.number}`
    },
    line_items: quote.lines.map((l) => ({
      quantity: l.quantity,
      price_data: {
        currency: 'eur',
        unit_amount: l.unit_cents,
        product_data: {
          name: lineName(l).slice(0, 250),
          description: [l.size && `${en ? 'Size' : 'Taille'} ${l.size}`, l.color].filter(Boolean).join(' · ').slice(0, 250) || undefined,
          metadata: { sku: l.sku || '' }
        }
      }
    })),
    discounts: couponId ? [{ coupon: couponId }] : undefined,
    shipping_options: [{
      shipping_rate_data: {
        type: 'fixed_amount',
        display_name: ((en && ship.name_en) || ship.name || (en ? 'Delivery' : 'Livraison')).slice(0, 100),
        fixed_amount: { amount: quote.shipping_cents, currency: 'eur' }
      }
    }],
    // La commande en attente est annulée automatiquement si le paiement n'est pas fait sous 30 minutes
    expires_at: Math.floor(now / 1000) + 30 * 60 + 60,
    success_url: `${site}/?commande=${encodeURIComponent(quote.number)}#merci`,
    cancel_url: `${site}/?paiement=annule#commande`
  };
}

export function couponParams(quote) {
  return {
    amount_off: quote.discount_cents,
    currency: 'eur',
    duration: 'once',
    max_redemptions: 1,
    name: (quote.code && quote.code.code ? `Code ${quote.code.code}` : 'Remise').slice(0, 40),
    metadata: { order_id: quote.order_id }
  };
}

/* Vérifie le panier envoyé par le navigateur (identifiants et quantités seulement) */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function cleanItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 30) return null;
  const out = [];
  for (const it of items) {
    const q = Number(it && it.quantity);
    if (!it || !UUID.test(String(it.variant_id)) || !Number.isInteger(q) || q < 1 || q > 20) return null;
    out.push({ variant_id: String(it.variant_id).toLowerCase(), quantity: q });
  }
  return out;
}
