/* Accès aux services côté serveur (fonctions Netlify uniquement).
   Les clés secrètes se lisent dans les variables d'environnement Netlify, jamais dans le code. */
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

const DEFAULT_SUPABASE_URL = 'https://kbzikislssqhqeqtulan.supabase.co';

export const env = (name) => (process.env[name] || '').trim();

export function supabaseUrl() {
  return env('SUPABASE_URL') || env('VITE_SUPABASE_URL') || DEFAULT_SUPABASE_URL;
}

let admin;
/* Client Supabase « service » : contourne les règles RLS, à n'utiliser que dans ces fonctions. */
export function supabaseAdmin() {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) return null;
  admin ||= createClient(supabaseUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

/* Vérifie le jeton de connexion envoyé par le navigateur et renvoie l'utilisateur, ou null. */
export async function userFromRequest(req, sb) {
  const h = req.headers.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token || !sb) return null;
  const { data, error } = await sb.auth.getUser(token);
  return error ? null : data.user;
}

let stripe;
export function stripeClient() {
  const key = env('STRIPE_SECRET_KEY');
  if (!key) return null;
  // STRIPE_API_HOST sert uniquement aux tests locaux (faux serveur Stripe) ; à laisser vide sur Netlify
  const host = env('STRIPE_API_HOST');
  const local = host ? { host, port: env('STRIPE_API_PORT') || 12111, protocol: 'http' } : {};
  stripe ||= new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: 'BELLA NOVA' }, ...local });
  return stripe;
}

/* Mode test tant que la clé secrète commence par sk_test_ */
export const stripeMode = () => (env('STRIPE_SECRET_KEY').startsWith('sk_live_') ? 'live' : 'test');

export function siteUrl(req) {
  const u = env('SITE_URL') || env('URL');
  if (u) return u.replace(/\/$/, '');
  return new URL(req.url).origin;
}
