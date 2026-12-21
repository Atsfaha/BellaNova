/* BELLA NOVA · connexion du site à Supabase.
   Ce module charge le catalogue, la session client et les contenus, puis démarre le site
   (public/js/app.js et public/js/i18n.js). Si la base est injoignable ou ne contient encore
   aucun produit publié, le site garde son aperçu d'exemple. */
import { createClient } from '@supabase/supabase-js';
import DOMPurify from 'dompurify';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { esc, mapProducts, PRODUCT_SELECT } from './catalog.js';

const sb = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } })
  : null;

const NEWSLETTER_CONSENT = 'J’accepte de recevoir la newsletter BELLA NOVA. Désinscription possible à tout moment par le lien présent dans chaque e-mail.';
const ORIGIN = location.origin;
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
const friendly = (error) => {
  const m = (error && error.message) || '';
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return 'Confirmez d’abord votre adresse e-mail avec le lien reçu.';
  if (/already registered|already been registered/i.test(m)) return 'Un compte existe déjà avec cette adresse. Connectez-vous ou réinitialisez votre mot de passe.';
  if (/Password should be at least/i.test(m)) return 'Le mot de passe doit contenir au moins 8 caractères.';
  if (/rate limit|Trop de/i.test(m)) return 'Trop de tentatives. Merci de réessayer dans quelques minutes.';
  if (/invalide/i.test(m)) return m;
  return 'Une erreur est survenue. Merci de réessayer.';
};
const lang = () => (sessionStorage.getItem('bn-lang') === 'en' ? 'en' : 'fr');

/* ---------- Profil, commandes, adresses ---------- */
async function loadProfile(user) {
  if (!user) return null;
  const { data } = await sb.from('profiles').select('first_name,last_name,phone,email').eq('id', user.id).maybeSingle();
  return {
    id: user.id,
    fn: esc(data?.first_name || user.user_metadata?.first_name || ''),
    ln: esc(data?.last_name || user.user_metadata?.last_name || ''),
    ph: esc(data?.phone || ''),
    em: esc(user.email),
    real: true
  };
}

const STATUS = {
  pending_payment: 'En attente de paiement', paid: 'Payée', preparing: 'En préparation', shipped: 'Expédiée',
  delivered: 'Livrée', cancelled: 'Annulée', refunded: 'Remboursée', partially_refunded: 'Remboursée en partie'
};

async function loadOrders() {
  const { data, error } = await sb.from('orders')
    .select('id,number,status,total_cents,created_at,relay_point,shipping_method,items:order_items(product_name,size,color_name,quantity),shipments(tracking_number,tracking_url,status)')
    .order('created_at', { ascending: false });
  if (error) return [];
  return data.map((o) => ({
    id: o.id,
    num: esc(o.number),
    date: new Date(o.created_at).toLocaleDateString('fr-FR'),
    items: o.items.map((i) => `${esc(i.product_name)} (${esc(i.size)}) ×${i.quantity}`).join(', '),
    relay: o.relay_point ? esc(o.relay_point.name || '') : (o.shipping_method === 'home' ? 'Livraison à domicile' : ''),
    total: o.total_cents / 100,
    status: STATUS[o.status] || esc(o.status),
    canReturn: ['paid', 'preparing', 'shipped', 'delivered'].includes(o.status),
    tracking: (o.shipments || []).filter((s) => s.tracking_number).map((s) => ({ n: esc(s.tracking_number), url: /^https:\/\//.test(s.tracking_url || '') ? esc(s.tracking_url) : '' })),
    real: true
  }));
}

async function loadAddresses() {
  const { data } = await sb.from('addresses').select('*').order('created_at');
  return (data || []).map((a) => ({ ...Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === 'string' ? esc(v) : v])) }));
}

/* ---------- API utilisée par app.js ---------- */
let BN_cancelCart = () => {};
const BN = {
  enabled: !!sb,
  user: null,
  realCatalog: false,
  consentText: NEWSLETTER_CONSENT,
  async signUp(fn, ln, em, pw) {
    const { error } = await sb.auth.signUp({
      email: em, password: pw,
      options: { data: { first_name: fn, last_name: ln }, emailRedirectTo: `${ORIGIN}/?confirm=1` }
    });
    if (error) throw new Error(friendly(error));
  },
  async signIn(em, pw) {
    const { data, error } = await sb.auth.signInWithPassword({ email: em, password: pw });
    if (error) throw new Error(friendly(error));
    BN.user = await loadProfile(data.user);
    return BN.user;
  },
  async signOut() { BN_cancelCart(); BN.user = null; await sb.auth.signOut(); },
  async resetPassword(em) {
    const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: `${ORIGIN}/?reset=1` });
    if (error) throw new Error(friendly(error));
  },
  async updatePassword(pw) {
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) throw new Error(friendly(error));
  },
  async updateProfile(fn, ln, ph) {
    const { error } = await sb.from('profiles').update({ first_name: fn, last_name: ln, phone: ph || null }).eq('id', BN.user.id);
    if (error) throw new Error(friendly(error));
    Object.assign(BN.user, { fn: esc(fn), ln: esc(ln), ph: esc(ph) });
  },
  orders: loadOrders,
  addresses: loadAddresses,
  async saveAddress(a) {
    const row = { user_id: BN.user.id, kind: a.kind, full_name: a.full_name, line1: a.line1, line2: a.line2 || null,
      postal_code: a.postal_code, city: a.city, country: 'FR', phone: a.phone || null, is_default: !!a.is_default };
    const { error } = await sb.from('addresses').insert(row);
    if (error) throw new Error(friendly(error));
  },
  async deleteAddress(id) { await sb.from('addresses').delete().eq('id', id); },
  async setDefaultAddress(id) { await sb.from('addresses').update({ is_default: true }).eq('id', id); },
  async favorites() {
    const { data } = await sb.from('favorites').select('product_id');
    return (data || []).map((f) => f.product_id);
  },
  async toggleFavorite(pid, on) {
    if (!BN.user || !/^[0-9a-f-]{36}$/.test(pid)) return;
    if (on) await sb.from('favorites').upsert({ user_id: BN.user.id, product_id: pid });
    else await sb.from('favorites').delete().eq('product_id', pid);
  },
  async loadCart() {
    const { data } = await sb.from('carts').select('items').maybeSingle();
    return data ? data.items : [];
  },
  saveCart: (() => {
    let t;
    BN_cancelCart = () => clearTimeout(t);
    return (items) => {
      if (!BN.user) return;
      clearTimeout(t);
      const uid = BN.user.id, list = items.filter((l) => /^[0-9a-f-]{36}$/.test(l.pid)).slice(0, 50);
      t = setTimeout(() => { sb.from('carts').upsert({ user_id: uid, items: list }).then(() => {}, () => {}); }, 600);
    };
  })(),
  async requestReturn(orderId, reason) {
    const { error } = await sb.rpc('request_return', { p_order: orderId, p_reason: reason || '', p_items: [] });
    if (error) throw new Error(error.message);
  },
  async exportData() {
    const { data, error } = await sb.rpc('export_my_data');
    if (error) throw new Error(friendly(error));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'mes-donnees-bella-nova.json' });
    document.body.appendChild(a); a.click(); a.remove();
  },
  async subscribe(email) {
    const { error } = await sb.rpc('newsletter_subscribe', { p_email: email, p_consent_text: NEWSLETTER_CONSENT, p_locale: lang(), p_source: 'footer' });
    if (error) throw new Error(friendly(error));
  },
  async contact(name, email, order, message) {
    const { error } = await sb.rpc('submit_contact', { p_name: name, p_email: email, p_order: order || '', p_message: message });
    if (error) throw new Error(friendly(error));
  },
  /* Paiement : le serveur recalcule tout (prix, remise, livraison, stock) et renvoie l'adresse Stripe */
  async checkout(payload) {
    const { data: { session } } = await sb.auth.getSession();
    let res;
    try {
      res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(session ? { authorization: `Bearer ${session.access_token}` } : {}) },
        body: JSON.stringify({ ...payload, locale: lang() })
      });
    } catch { throw Object.assign(new Error('Connexion impossible. Vérifiez votre réseau et réessayez.'), { code: 'network' }); }
    const out = await res.json().catch(() => ({}));
    if (res.status === 404) throw Object.assign(new Error('Le paiement en ligne n’est pas encore activé : aucune commande n’a été passée.'), { code: 'payments_disabled' });
    if (!res.ok) throw Object.assign(new Error(out.error || 'Une erreur est survenue. Merci de réessayer.'), { code: out.code || res.status });
    return out;
  },
  async deleteAccount() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) throw new Error('Connexion requise');
    const res = await fetch('/api/account/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ confirm: 'SUPPRIMER' })
    }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    if (!res || !res.ok) throw new Error(out.error || 'La suppression a échoué. Merci de réessayer ou de nous écrire.');
    BN_cancelCart(); BN.user = null;
    await sb.auth.signOut({ scope: 'local' });
  },
  sanitize: (html) => DOMPurify.sanitize(html, { ALLOWED_TAGS: ['p', 'h2', 'h3', 'strong', 'em', 'b', 'i', 'ul', 'ol', 'li', 'a', 'br'], ALLOWED_ATTR: ['href'] })
};
window.BN = BN;

/* ---------- Liens reçus par e-mail (confirmation, mot de passe, désinscription) ---------- */
async function handleEmailLinks() {
  const q = new URLSearchParams(location.search);
  let hash = null, notice = null;
  if (q.get('unsubscribe')) {
    const { error } = await sb.rpc('newsletter_unsubscribe', { p_token: q.get('unsubscribe') });
    notice = error ? 'Ce lien de désinscription n’est pas valide.' : 'Vous êtes désinscrit(e) de la newsletter BELLA NOVA.';
  }
  if (q.get('reset')) hash = 'nouveau-mot-de-passe';
  if (q.get('confirm')) { hash = 'compte'; notice = 'Votre adresse e-mail est confirmée. Bienvenue chez BELLA NOVA.'; }
  if (q.get('commande')) { hash = 'merci'; BN.paidOrder = esc(q.get('commande').slice(0, 20)); }
  if (q.get('paiement') === 'annule') { hash = 'commande'; notice = 'Paiement annulé : aucune somme n’a été prélevée. Votre panier est conservé.'; }
  if (q.get('error_description')) notice = 'Ce lien a expiré. Merci de recommencer.';
  if (q.toString()) history.replaceState(null, '', location.pathname + (hash ? '#' + hash : location.hash));
  BN.notice = notice;
}

/* ---------- Chargement initial ---------- */
async function loadAll() {
  const out = {};
  const [cat, pages, faq, settings, rates] = await Promise.allSettled([
    sb.from('products').select(PRODUCT_SELECT).eq('is_published', true).order('sort_order').order('created_at', { ascending: false }),
    sb.from('pages').select('slug,title,title_en,body,body_en').eq('is_published', true),
    sb.from('faq_items').select('question,answer').eq('is_published', true).order('sort_order'),
    sb.from('settings').select('key,value'),
    sb.from('shipping_rates').select('id,method,name,name_en,price_cents,free_over_cents,min_days,max_days,zone:shipping_zones(countries)').eq('is_active', true).order('sort_order').order('price_cents')
  ]);
  if (rates.status === 'fulfilled' && rates.value.data) {
    out.shipping = rates.value.data.map((r) => ({
      id: r.id, method: r.method, name: esc(r.name), name_en: esc(r.name_en || ''), price: r.price_cents / 100,
      free: r.free_over_cents == null ? null : r.free_over_cents / 100, days: r.min_days && r.max_days ? `${r.min_days} à ${r.max_days}` : '',
      countries: (r.zone && r.zone.countries) || ['FR']
    }));
  }
  if (cat.status === 'fulfilled' && !cat.value.error && cat.value.data.length) {
    out.catalog = mapProducts(cat.value.data, SUPABASE_URL);
    BN.realCatalog = true;
  }
  if (pages.status === 'fulfilled' && pages.value.data) {
    out.pages = Object.fromEntries(pages.value.data.map((p) => [p.slug, [esc(p.title), BN.sanitize(p.body)]]));
  }
  if (faq.status === 'fulfilled' && faq.value.data && faq.value.data.length) {
    out.faq = faq.value.data.map((f) => [esc(f.question), esc(f.answer)]);
  }
  if (settings.status === 'fulfilled' && settings.value.data) {
    out.settings = Object.fromEntries(settings.value.data.map((s) => [s.key, s.value]));
  }
  return out;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = reject;
    document.body.appendChild(s);
  });
}

async function boot() {
  if (sb) {
    try {
      await withTimeout(handleEmailLinks(), 3000);
      const [{ data: { session } }, data] = await withTimeout(Promise.all([sb.auth.getSession(), loadAll()]), 3000);
      window.BN_DATA = data;
      if (session) BN.user = await loadProfile(session.user);
    } catch (e) {
      console.warn('BELLA NOVA : base injoignable, aperçu local affiché.', e);
    }
    sb.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') location.hash = 'nouveau-mot-de-passe';
    });
  }
  await loadScript('/js/app.js');
  await loadScript('/js/i18n.js');
}
boot();
