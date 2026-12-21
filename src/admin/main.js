/* Back-office BELLA NOVA : connexion réservée à l'équipe, menu et navigation. */
import { sb, $, $$, esc, toast, ctx } from './lib.js';
import { listView, formView } from './crud.js';
import { SECTIONS } from './sections.js';
import { productsList, productForm } from './products.js';
import * as V from './views.js';

const MENU = [
  ['', [['tableau-de-bord', 'Tableau de bord']]],
  ['Ventes', [['commandes', 'Commandes'], ['retours', 'Retours'], ['promotions', 'Promotions'], ['codes-promo', 'Codes promo']]],
  ['Catalogue', [['produits', 'Produits'], ['categories', 'Catégories'], ['marques', 'Marques'], ['collections', 'Collections']]],
  ['Livraison', [['tarifs', 'Tarifs'], ['transporteurs', 'Transporteurs'], ['zones', 'Zones']]],
  ['Clients', [['clients', 'Clients'], ['newsletter', 'Newsletter'], ['messages', 'Messages']]],
  ['Contenus', [['pages', 'Pages'], ['faq', 'FAQ'], ['bannieres', 'Bannières'], ['menus', 'Liens de menu'], ['textes', 'Textes et traductions']]],
  ['Administration', [['reglages', 'Réglages', true], ['journal', 'Journal des actions', true]]]
];

const SPECIAL = {
  'tableau-de-bord': { list: V.dashboard },
  produits: { list: productsList, item: productForm },
  commandes: { list: V.ordersList, item: V.orderDetail },
  retours: { list: V.returnsList, item: V.returnDetail },
  clients: { list: V.customersList, item: V.customerDetail },
  newsletter: { list: V.newsletterList },
  messages: { list: V.messagesList },
  reglages: { list: V.settingsView }
};

function loginScreen(msg = '') {
  $('#root').innerHTML = `<div class="login"><form id="lf" novalidate>
    <div class="logo">BELLA NOVA<div class="eyebrow" style="letter-spacing:.3em;margin-top:6px">Administration</div></div>
    <div class="fld"><label for="le">E-mail</label><input id="le" type="email" required autocomplete="username"></div>
    <div class="fld"><label for="lp">Mot de passe</label><input id="lp" type="password" required autocomplete="current-password"></div>
    <button class="btn">Se connecter</button><p class="err" id="lerr">${esc(msg)}</p>
    <a class="ul small" href="/#compte" style="justify-self:center">Mot de passe oublié ? (depuis « Mon compte » sur le site)</a></form></div>`;
  $('#lf').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target; if (!f.checkValidity()) { f.reportValidity(); return; }
    $('button', f).disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $('#le').value.trim(), password: $('#lp').value });
    $('button', f).disabled = false;
    if (error) { $('#lerr').textContent = /Invalid login/.test(error.message) ? 'E-mail ou mot de passe incorrect.' : 'Connexion impossible. Réessayez dans quelques minutes.'; return; }
    start();
  });
}

function layout() {
  $('#root').innerHTML = `<div class="layout">
  <aside class="side" id="side"><a class="brand" href="#/tableau-de-bord">BELLA NOVA<small>ADMINISTRATION</small></a>
    ${MENU.map(([g, items]) => `${g ? `<div class="grp">${g}</div>` : ''}${items.filter(([, , adminOnly]) => !adminOnly || ctx.role === 'admin').map(([k, l]) => `<a class="nav" href="#/${k}" data-k="${k}">${l}</a>`).join('')}`).join('')}
    <div class="who">${esc(ctx.user.email)}<br>${ctx.role === 'admin' ? 'Administration complète' : 'Équipe'}<br><br><button class="ul" id="logout" style="color:#efe6d6">Se déconnecter</button></div></aside>
  <main class="main"><button class="btn line sm burger" id="burger" style="margin-bottom:18px">Menu</button><div id="view"></div></main></div>`;
  $('#logout').addEventListener('click', async () => { await sb.auth.signOut(); location.hash = ''; loginScreen(); });
  $('#burger').addEventListener('click', () => $('#side').classList.toggle('open'));
}

async function route() {
  const [, key = 'tableau-de-bord', id] = (location.hash || '#/tableau-de-bord').split('/');
  $$('.side a.nav').forEach((a) => a.classList.toggle('on', a.dataset.k === key));
  $('#side')?.classList.remove('open');
  const el = $('#view'); if (!el) return;
  el.innerHTML = '<p class="loading">Chargement…</p>';
  try {
    const sp = SPECIAL[key], cfg = SECTIONS[key];
    const decoded = id && decodeURIComponent(id);
    if (sp) await (id && sp.item ? sp.item(el, decoded) : sp.list(el, {}));
    else if (cfg) await (id ? formView(cfg, el, decoded) : listView(cfg, el, {}));
    else el.innerHTML = '<p class="err">Page introuvable.</p>';
  } catch (e) { console.error(e); el.innerHTML = `<p class="err">${esc(e.message || 'Erreur de chargement')}</p>`; }
  scrollTo(0, 0);
}

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return loginScreen();
  const { data: p } = await sb.from('profiles').select('id,email,first_name,role').eq('id', session.user.id).maybeSingle();
  if (!p || !['staff', 'admin'].includes(p.role)) {
    await sb.auth.signOut();
    return loginScreen('Ce compte n’a pas accès à l’administration.');
  }
  ctx.user = { ...p, email: session.user.email }; ctx.role = p.role;
  layout();
  if (!location.hash) location.hash = '#/tableau-de-bord'; else route();
}
addEventListener('hashchange', route);
start().catch((e) => { console.error(e); toast('Connexion à la base impossible.'); loginScreen('Base de données injoignable.'); });
