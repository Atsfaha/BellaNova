/* POST /api/stripe-webhook : événements envoyés par Stripe.
   La signature (STRIPE_WEBHOOK_SECRET) est vérifiée avant tout traitement ; chaque événement
   n'est traité qu'une fois grâce à la table stripe_events. */
import { supabaseAdmin, stripeClient, env, siteUrl } from '../lib/env.mjs';
import { json, fail } from '../lib/http.mjs';
import { handleEvent } from '../lib/webhook.mjs';
import { notifier } from '../lib/notify.mjs';

export const config = { path: '/api/stripe-webhook', method: 'POST' };

export default async (req) => {
  const stripe = stripeClient();
  const secret = env('STRIPE_WEBHOOK_SECRET');
  const sb = supabaseAdmin();
  if (!stripe || !secret || !sb) return fail(503, 'Paiement non configuré');

  const raw = await req.text();
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, req.headers.get('stripe-signature') || '', secret);
  } catch {
    return fail(400, 'Signature invalide');
  }

  // Réserve l'événement : si Stripe le renvoie, il est ignoré
  const { error: claim } = await sb.from('stripe_events').insert({ id: event.id, type: event.type });
  if (claim) {
    if (claim.code === '23505') return json(200, { received: true, duplicate: true });
    console.error('[webhook] enregistrement impossible', claim.message);
    return fail(500, 'Erreur');
  }
  try {
    const result = await handleEvent(event, { sb, notify: notifier(sb, siteUrl(req)) });
    console.log(`[webhook] ${event.type} ${event.id} : ${result.action}`);
    return json(200, { received: true, ...result });
  } catch (e) {
    // Libère l'événement pour que Stripe puisse le renvoyer
    await sb.from('stripe_events').delete().eq('id', event.id);
    console.error('[webhook] échec', event.type, e && e.message);
    return fail(500, 'Erreur de traitement');
  }
};
