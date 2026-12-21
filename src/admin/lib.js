import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { flowType: 'pkce', persistSession: true, storageKey: 'bn-admin-auth' }
});
export const BASE_URL = SUPABASE_URL;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const eur = (cents) => (cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',') + ' €');
export const date = (d, time = false) => d ? new Date(d).toLocaleString('fr-FR', time ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'short' }) : '';
export const slugify = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const photoUrl = (path, bucket = 'product-images') => /^https:\/\//.test(path) ? path : `${BASE_URL}/storage/v1/object/public/${bucket}/${String(path).split('/').map(encodeURIComponent).join('/')}`;

let toastTimer;
export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}
export function fail(error) {
  const m = (error && error.message) || String(error);
  let fr = m;
  if (/duplicate key/.test(m)) fr = 'Cette valeur existe déjà (référence, adresse ou identifiant en double).';
  else if (/violates foreign key/.test(m)) fr = 'Impossible : cet élément est utilisé ailleurs (produits, commandes…).';
  else if (/violates check constraint/.test(m)) fr = 'Une valeur saisie n’est pas valide. Vérifiez les champs.';
  else if (/permission denied|row-level security|Accès refusé/.test(m)) fr = 'Vous n’avez pas les droits pour cette action.';
  toast(fr); console.error(error);
  return fr;
}
export const ok = (r) => { if (r.error) throw r.error; return r.data; };

export const STATUS = {
  pending_payment: ['En attente de paiement', 'off'], paid: ['Payée · à préparer', 'warn'], preparing: ['En préparation', 'warn'],
  shipped: ['Expédiée', 'on'], delivered: ['Livrée', 'on'], cancelled: ['Annulée', 'off'],
  refunded: ['Remboursée', 'off'], partially_refunded: ['Remboursée en partie', 'off']
};
export const pill = (txt, cls = '') => `<span class="pill ${cls}">${esc(txt)}</span>`;
export const ctx = { user: null, role: null };
export const isAdmin = () => ctx.role === 'admin';

/* Appel des fonctions serveur Netlify (remboursement, e-mails) avec la session de l'administratrice */
export async function api(path, body) {
  const { data: { session } } = await sb.auth.getSession();
  let res;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session ? session.access_token : ''}` }, body: JSON.stringify(body) });
  } catch { throw new Error('Serveur injoignable'); }
  const out = await res.json().catch(() => ({}));
  if (res.status === 404) throw new Error('Fonctions serveur indisponibles (site non déployé sur Netlify).');
  if (!res.ok) throw new Error(out.error || `Erreur ${res.status}`);
  return out;
}
