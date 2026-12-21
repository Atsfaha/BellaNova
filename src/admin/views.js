/* Écrans spécifiques : tableau de bord, commandes, retours, clients, newsletter, messages, réglages. */
import { sb, $, $$, esc, eur, date, toast, fail, ok, pill, STATUS, isAdmin, ctx, api } from './lib.js';
import { listView, fieldHTML, readField } from './crud.js';

const T = (k, label, extra = {}) => ({ k, label, ...extra });
const statusPill = (s) => pill(...(STATUS[s] || [s]));

/* ---------- Tableau de bord ---------- */
export async function dashboard(el) {
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const head = (t) => sb.from(t).select('*', { count: 'exact', head: true });
  const [toShip, conflicts, monthOrders, published, lowStock, msgs, subs, returns] = await Promise.all([
    head('orders').in('status', ['paid', 'preparing']),
    head('orders').eq('stock_conflict', true).in('status', ['paid', 'preparing']),
    sb.from('orders').select('total_cents,refunded_cents').in('status', ['paid', 'preparing', 'shipped', 'delivered', 'partially_refunded']).gte('created_at', month.toISOString()),
    head('products').eq('is_published', true).eq('is_sample', false),
    sb.from('product_variants').select('stock,size,color_name,product:product_id(id,name,is_published)').lte('stock', 1).eq('is_active', true).limit(50),
    head('contact_messages').eq('is_handled', false),
    head('newsletter_subscribers').eq('status', 'subscribed'),
    head('returns').eq('status', 'requested')
  ]);
  const ca = (monthOrders.data || []).reduce((a, o) => a + o.total_cents - o.refunded_cents, 0);
  const low = (lowStock.data || []).filter((v) => v.product?.is_published);
  const card = (n, label, href, alert) => `<a class="card ${alert && n ? 'alert' : ''}" href="${href}"><span class="eyebrow">${label}</span><b>${n ?? 0}</b></a>`;
  el.innerHTML = `<div class="top"><div><span class="eyebrow">Bonjour ${esc(ctx.user?.first_name || '')}</span><h1>Tableau de bord</h1></div><a class="btn line" href="/" target="_blank" rel="noopener">Voir le site</a></div>
  <div class="cards">
    ${card(toShip.count, 'Commandes à préparer', '#/commandes', true)}
    <a class="card" href="#/commandes"><span class="eyebrow">Ventes du mois</span><b>${eur(ca)}</b></a>
    ${card(published.count, 'Produits en ligne', '#/produits')}
    ${card(low.length, 'Stocks bas (≤ 1)', '#/produits', true)}
    ${card(returns.count, 'Retours à traiter', '#/retours', true)}
    ${card(msgs.count, 'Messages non lus', '#/messages', true)}
    ${card(subs.count, 'Abonnés newsletter', '#/newsletter')}
  </div>
  ${conflicts.count ? `<div class="notice warn" style="margin-bottom:22px">${conflicts.count} commande(s) payée(s) avec un stock insuffisant : à rembourser ou compléter.</div>` : ''}
  <div class="panel"><h3>Stocks bas</h3>${low.length ? `<div class="tablewrap"><table><tbody>${low.map((v) => `<tr class="click" onclick="location.hash='#/produits/${v.product.id}'"><td>${esc(v.product.name)}</td><td>${esc(v.size)} · ${esc(v.color_name)}</td><td>${v.stock === 0 ? pill('Épuisé', 'warn') : v.stock}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Aucun stock bas.</p>'}</div>`;
}

/* ---------- Commandes ---------- */
const ordersCfg = {
  key: 'commandes', table: 'orders', title: 'Commandes', group: 'Ventes', noCreate: true, order: [['created_at', false]],
  select: 'id,number,email,status,total_cents,created_at,stock_conflict,shipping_method', search: ['number', 'email'],
  filter: { options: [['', 'Toutes les commandes'], ['todo', 'À préparer'], ['shipped', 'Expédiées'], ['pending_payment', 'En attente de paiement'], ['cancelled', 'Annulées']],
    apply: (q, v) => v === 'todo' ? q.in('status', ['paid', 'preparing']) : q.eq('status', v) },
  columns: [{ label: 'N°', render: (r) => `<b style="font-weight:500">${esc(r.number)}</b>` }, { label: 'Date', render: (r) => date(r.created_at, true) }, T('email', 'Client'),
    { label: 'Livraison', render: (r) => r.shipping_method === 'home' ? 'Domicile' : 'Point relais' }, { label: 'Total', render: (r) => eur(r.total_cents) },
    { label: 'Statut', render: (r) => statusPill(r.status) + (r.stock_conflict ? ' ' + pill('Stock insuffisant', 'warn') : '') }],
  fields: [{}]
};
export const ordersList = (el, s) => listView(ordersCfg, el, s);

export async function orderDetail(el, id) {
  const o = ok(await sb.from('orders').select('*,items:order_items(*),events:order_events(*),shipments(*,carrier:carrier_id(name)),returns(*),refunds(*)').eq('id', id).single());
  const carriers = ok(await sb.from('shipping_carriers').select('id,name,tracking_url_template').eq('is_active', true).order('sort_order'));
  const addr = (a) => a ? [a.full_name || a.name, a.line1 || a.address, a.line2, [a.postal_code, a.city].filter(Boolean).join(' '), a.country].filter(Boolean).map(esc).join('<br>') : '—';
  const can = (s) => ({ preparing: ['paid'], shipped: ['paid', 'preparing'], delivered: ['shipped'] })[s].includes(o.status);
  el.innerHTML = `<div class="top"><div><a class="ul" href="#/commandes">← Commandes</a><h1 style="margin-top:10px">Commande ${esc(o.number)}</h1><p class="muted">${date(o.created_at, true)} · ${esc(o.email)} · ${statusPill(o.status)}</p></div>
  <div class="actions">
    <button class="btn sm" data-st="preparing" ${can('preparing') ? '' : 'disabled'}>En préparation</button>
    <button class="btn sm" data-st="shipped" ${can('shipped') ? '' : 'disabled'}>Expédiée</button>
    <button class="btn sm" data-st="delivered" ${can('delivered') ? '' : 'disabled'}>Livrée</button>
    <button class="btn sm danger" id="cancel" ${['cancelled', 'shipped', 'delivered', 'refunded'].includes(o.status) ? 'disabled' : ''}>Annuler</button></div></div>
  ${o.stock_conflict ? '<div class="notice warn" style="margin-bottom:22px">Stock insuffisant au moment du paiement pour au moins un article : contactez la cliente et remboursez la partie manquante.</div>' : ''}
  <div class="panel"><h3>Articles</h3><div class="tablewrap"><table><thead><tr><th>Article</th><th>Taille</th><th>Couleur</th><th>Référence</th><th>Qté</th><th>Prix</th><th>Total</th></tr></thead><tbody>
  ${o.items.map((i) => `<tr><td>${esc(i.product_name)}<br><span class="muted small">${esc(i.brand_name || '')}</span></td><td>${esc(i.size)}</td><td>${esc(i.color_name)}</td><td>${esc(i.sku)}</td><td>${i.quantity}</td><td>${eur(i.unit_price_cents)}</td><td>${eur(i.total_cents)}</td></tr>`).join('')}
  </tbody></table></div>
  <div style="display:grid;justify-content:end;gap:4px;margin-top:14px;text-align:right">
    <span>Sous-total : ${eur(o.subtotal_cents)}</span>${o.discount_cents ? `<span>Réduction${o.discount_code ? ' (' + esc(o.discount_code) + ')' : ''} : −${eur(o.discount_cents)}</span>` : ''}
    <span>Livraison${o.shipping_name ? ' (' + esc(o.shipping_name) + ')' : ''} : ${o.shipping_cents ? eur(o.shipping_cents) : 'offerte'}</span><b style="font-weight:500;font-size:18px">Total : ${eur(o.total_cents)}</b>${o.refunded_cents ? `<span class="muted">Remboursé : ${eur(o.refunded_cents)}</span>` : ''}</div></div>
  <div class="fields" style="margin-bottom:22px">
    <div class="panel" style="margin:0"><h3>Livraison</h3><p class="small">${o.shipping_method === 'home' ? 'À domicile' : 'Point relais'}${o.relay_point ? '<br>' + esc(o.relay_point.name || '') + '<br>' + esc(o.relay_point.address || '') + ' ' + esc(o.relay_point.postal_code || '') + ' ' + esc(o.relay_point.city || '') + (o.relay_point.id ? '<br>Code relais : ' + esc(o.relay_point.id) : '') : ''}</p><p class="small">${addr(o.shipping_address)}</p></div>
    <div class="panel" style="margin:0"><h3>Facturation</h3><p class="small">${addr(o.billing_address || o.shipping_address)}</p>${o.customer_note ? `<p class="small"><b style="font-weight:500">Note :</b> ${esc(o.customer_note)}</p>` : ''}</div></div>
  <div class="panel"><h3>Expédition et suivi</h3>
    ${o.shipments.map((s) => `<p class="small">${esc(s.carrier?.name || '')} · ${s.tracking_url ? `<a href="${esc(s.tracking_url)}" target="_blank" rel="noopener">${esc(s.tracking_number)}</a>` : esc(s.tracking_number)} · ${date(s.shipped_at || s.created_at)}</p>`).join('') || '<p class="muted small">Aucun envoi enregistré.</p>'}
    <form id="shipf" class="fields" style="margin-top:12px"><div class="fld"><label for="sc">Transporteur</label><select id="sc" required>${carriers.map((c) => `<option value="${c.id}" data-tpl="${esc(c.tracking_url_template || '')}">${esc(c.name)}</option>`).join('')}</select></div>
    <div class="fld"><label for="sn">Numéro de suivi</label><input id="sn" required maxlength="60"></div>
    <div class="actions fld full"><button class="btn line sm" ${carriers.length ? '' : 'disabled'}>Enregistrer l’envoi et passer en « Expédiée »</button>${carriers.length ? '' : '<span class="muted small">Ajoutez d’abord un transporteur.</span>'}</div></form></div>
  <div class="panel"><h3>Paiement et remboursement</h3><p class="small">${o.paid_at ? 'Payée le ' + date(o.paid_at, true) : 'Non payée'}${o.stripe_payment_intent_id ? ' · Stripe ' + esc(o.stripe_payment_intent_id) : ''}</p>
    ${o.refunds.map((r) => `<p class="small">Remboursement ${eur(r.amount_cents)} · ${esc(r.status)} · ${date(r.created_at)}</p>`).join('')}
    ${o.stripe_payment_intent_id && o.total_cents > o.refunded_cents && isAdmin() ? `<form id="refundf" class="fields" style="margin-top:12px"><div class="fld"><label for="ra">Montant à rembourser (€)</label><input id="ra" required inputmode="decimal" value="${((o.total_cents - o.refunded_cents) / 100).toFixed(2).replace('.', ',')}"></div>
    <div class="fld"><label for="rr">Motif (facultatif)</label><input id="rr" maxlength="300"></div>
    <div class="actions fld full"><button class="btn line sm">Rembourser via Stripe</button><span class="muted small">Le stock n’est pas modifié : annulez la commande pour remettre les articles en vente.</span></div></form>` : ''}
    ${o.stripe_payment_intent_id ? '' : '<p class="muted small">Aucun paiement Stripe pour cette commande.</p>'}</div>
  <div class="panel"><h3>Historique</h3><div class="timeline">${o.events.sort((a, b) => a.created_at.localeCompare(b.created_at)).map((e) => `<div><b style="font-weight:500">${esc((STATUS[e.status] || [e.status])[0])}</b> · ${date(e.created_at, true)}${e.note ? '<br><span class="muted">' + esc(e.note) + '</span>' : ''}</div>`).join('') || '<p class="muted small">—</p>'}</div></div>`;
  const reload = () => orderDetail(el, id);
  /* E-mail à la cliente après un changement de statut (si le service d'e-mail est configuré) */
  const mail = async (kind, note) => {
    try { const r = await api('/api/admin/order', { action: 'notify', order_id: id, kind, note }); return r.sent ? ' · e-mail envoyé' : ' · e-mail non envoyé (service d’e-mail non configuré)'; }
    catch { return ' · e-mail non envoyé'; }
  };
  $$('[data-st]', el).forEach((b) => b.addEventListener('click', async () => {
    const r = await sb.rpc('set_order_status', { p_order: id, p_status: b.dataset.st, p_note: null, p_notify: true });
    if (r.error) return fail(r.error);
    toast('Statut mis à jour' + await mail(b.dataset.st === 'shipped' ? 'shipped' : 'status')); reload();
  }));
  const refundF = $('#refundf', el);
  if (refundF) refundF.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cents = Math.round(parseFloat($('#ra', el).value.replace(',', '.')) * 100);
    if (!Number.isInteger(cents) || cents < 1) return toast('Montant invalide');
    if (!confirm(`Rembourser ${eur(cents)} à la cliente via Stripe ? Cette action est définitive.`)) return;
    try {
      const r = await api('/api/admin/order', { action: 'refund', order_id: id, amount_cents: cents, reason: $('#rr', el).value.trim() });
      toast(r.refund.status === 'succeeded' ? 'Remboursement effectué' : 'Remboursement en cours de traitement par Stripe'); reload();
    } catch (err) { toast(err.message); }
  });
  $('#cancel', el).addEventListener('click', async () => {
    const note = prompt('Annuler la commande ? Le stock sera remis en vente.\nMotif (facultatif) :');
    if (note === null) return;
    const r = await sb.rpc('cancel_order', { p_order: id, p_note: note || null });
    if (r.error) return fail(r.error); toast('Commande annulée, stock remis en vente' + await mail('status', note || null)); reload();
  });
  $('#shipf', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const opt = $('#sc', el).selectedOptions[0], num = $('#sn', el).value.trim();
    if (!num) return;
    const url = opt.dataset.tpl ? opt.dataset.tpl.replace('{tracking}', encodeURIComponent(num)) : null;
    const r = await sb.from('shipments').insert({ order_id: id, carrier_id: opt.value, tracking_number: num, tracking_url: url, status: 'in_transit', shipped_at: new Date().toISOString() });
    if (r.error) return fail(r.error);
    let sent = '';
    if (['paid', 'preparing'].includes(o.status)) {
      await sb.rpc('set_order_status', { p_order: id, p_status: 'shipped', p_note: `Suivi : ${num}`, p_notify: true });
      sent = await mail('shipped');
    }
    toast('Envoi enregistré' + sent); reload();
  });
}

/* ---------- Retours ---------- */
export const returnsList = (el, s) => listView({
  key: 'retours', table: 'returns', title: 'Retours et rétractations', group: 'Ventes', noCreate: true, order: [['created_at', false]],
  select: 'id,status,reason,created_at,order:order_id(id,number,email)',
  filter: { options: [['', 'Tous'], ['requested', 'À traiter'], ['approved', 'Acceptés'], ['received', 'Reçus'], ['refunded', 'Remboursés'], ['rejected', 'Refusés']], apply: (q, v) => q.eq('status', v) },
  columns: [{ label: 'Date', render: (r) => date(r.created_at) }, { label: 'Commande', render: (r) => esc(r.order?.number) }, { label: 'Client', render: (r) => esc(r.order?.email) }, T('reason', 'Motif'),
    { label: 'Statut', render: (r) => pill(({ requested: 'À traiter', approved: 'Accepté', received: 'Reçu', refunded: 'Remboursé', rejected: 'Refusé' })[r.status], r.status === 'requested' ? 'warn' : '') }],
  fields: [{}]
}, el, s);

export async function returnDetail(el, id) {
  const r = ok(await sb.from('returns').select('*,order:order_id(id,number,email,status)').eq('id', id).single());
  const f = [T('status', 'Statut', { type: 'select', required: true, options: [['requested', 'À traiter'], ['approved', 'Accepté (instructions envoyées)'], ['received', 'Article reçu'], ['refunded', 'Remboursé'], ['rejected', 'Refusé']] }),
    T('admin_note', 'Note interne', { type: 'textarea', rows: 3 })];
  el.innerHTML = `<div class="top"><div><a class="ul" href="#/retours">← Retours</a><h1 style="margin-top:10px">Retour · commande ${esc(r.order.number)}</h1><p class="muted">${date(r.created_at, true)} · ${esc(r.order.email)}</p></div><a class="btn line" href="#/commandes/${r.order.id}">Voir la commande</a></div>
  <div class="panel"><h3>Motif</h3><p>${esc(r.reason || '—')}</p></div>
  <form class="form" id="rf"><div class="fields">${(await Promise.all(f.map((x) => fieldHTML(x, r[x.k])))).join('')}</div>
  <div class="notice">À réception d’un article, remettez-le en stock depuis la fiche produit (+1). Le remboursement passera par Stripe dès sa configuration.</div>
  <div class="actions"><button class="btn">Enregistrer</button></div></form>`;
  $('#rf', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await sb.from('returns').update({ status: readField(f[0], el), admin_note: readField(f[1], el) }).eq('id', id);
    if (res.error) return fail(res.error); toast('Enregistré'); location.hash = '#/retours';
  });
}

/* ---------- Clients ---------- */
export const customersList = (el, s) => listView({
  key: 'clients', table: 'profiles', title: 'Clients', group: 'Clients', noCreate: true, order: [['created_at', false]],
  select: 'id,email,first_name,last_name,role,created_at', search: ['email', 'first_name', 'last_name'],
  filter: { options: [['', 'Tous les comptes'], ['customer', 'Clients'], ['staff', 'Équipe'], ['admin', 'Administrateurs']], apply: (q, v) => q.eq('role', v) },
  columns: [{ label: 'Nom', render: (r) => esc(`${r.first_name || ''} ${r.last_name || ''}`) }, T('email', 'E-mail'), { label: 'Inscription', render: (r) => date(r.created_at) },
    { label: 'Rôle', render: (r) => pill(({ customer: 'Client', staff: 'Équipe', admin: 'Administrateur' })[r.role], r.role === 'customer' ? '' : 'on') }],
  fields: [{}]
}, el, s);

export async function customerDetail(el, id) {
  const p = ok(await sb.from('profiles').select('*').eq('id', id).single());
  const [orders, addrs] = await Promise.all([
    sb.from('orders').select('id,number,status,total_cents,created_at').eq('user_id', id).order('created_at', { ascending: false }),
    sb.from('addresses').select('*').eq('user_id', id)
  ]);
  el.innerHTML = `<div class="top"><div><a class="ul" href="#/clients">← Clients</a><h1 style="margin-top:10px">${esc(`${p.first_name || ''} ${p.last_name || ''}`) || esc(p.email)}</h1><p class="muted">${esc(p.email)}${p.phone ? ' · ' + esc(p.phone) : ''} · inscrit(e) le ${date(p.created_at)}</p></div></div>
  <div class="panel"><h3>Commandes</h3>${(orders.data || []).map((o) => `<p class="small"><a href="#/commandes/${o.id}">${esc(o.number)}</a> · ${date(o.created_at)} · ${eur(o.total_cents)} · ${statusPill(o.status)}</p>`).join('') || '<p class="muted small">Aucune commande.</p>'}</div>
  <div class="panel"><h3>Adresses</h3>${(addrs.data || []).map((a) => `<p class="small">${esc(a.full_name)}, ${esc(a.line1)}, ${esc(a.postal_code)} ${esc(a.city)}</p>`).join('') || '<p class="muted small">Aucune adresse.</p>'}</div>
  ${isAdmin() && p.id !== ctx.user.id ? `<div class="panel"><h3>Rôle</h3><p class="muted small">« Équipe » : catalogue, stocks, commandes et contenus. « Administrateur » : tout, y compris réglages et rôles.</p>
    <div class="actions"><select id="role" style="height:40px;border:1px solid var(--trait);padding:0 10px"><option value="customer">Client</option><option value="staff">Équipe</option><option value="admin">Administrateur</option></select><button class="btn sm" id="setrole">Enregistrer</button></div></div>` : ''}`;
  if ($('#role', el)) {
    $('#role', el).value = p.role;
    $('#setrole', el).addEventListener('click', async () => {
      const r = await sb.from('profiles').update({ role: $('#role', el).value }).eq('id', id);
      if (r.error) return fail(r.error); toast('Rôle mis à jour');
    });
  }
}

/* ---------- Newsletter ---------- */
export const newsletterList = (el, s) => listView({
  key: 'newsletter', table: 'newsletter_subscribers', title: 'Newsletter', group: 'Clients', noCreate: true, order: [['created_at', false]], search: ['email'],
  intro: 'Chaque inscription garde le texte exact du consentement et sa date. L’export ne contient que les abonnés actifs.',
  filter: { options: [['subscribed', 'Abonnés actifs'], ['unsubscribed', 'Désinscrits'], ['', 'Tous']], apply: (q, v) => q.eq('status', v) },
  extraActions: '<button class="btn line" id="csv" type="button">Exporter (CSV)</button>',
  columns: [T('email', 'E-mail'), { label: 'Langue', render: (r) => r.locale.toUpperCase() }, { label: 'Consentement', render: (r) => date(r.consent_at, true) },
    { label: 'Statut', render: (r) => r.status === 'subscribed' ? pill('Abonné', 'on') : pill('Désinscrit', 'off') }, { label: '', render: (r) => r.status === 'subscribed' ? `<button class="ul" data-unsub="${r.id}">Désinscrire</button>` : `<button class="ul" data-delsub="${r.id}">Effacer</button>` }],
  fields: [],
  afterList: (root) => {
    $('#csv', root).addEventListener('click', async () => {
      const rows = ok(await sb.from('newsletter_subscribers').select('email,locale,consent_at,consent_text,source').eq('status', 'subscribed').order('created_at'));
      const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = '\ufeff' + ['email;langue;date_consentement;texte_consentement;source', ...rows.map((r) => [r.email, r.locale, r.consent_at, r.consent_text, r.source].map(q).join(';'))].join('\n');
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `abonnes-bella-nova-${new Date().toISOString().slice(0, 10)}.csv` });
      document.body.appendChild(a); a.click(); a.remove();
    });
    $$('[data-unsub]', root).forEach((b) => b.addEventListener('click', async () => {
      const r = await sb.from('newsletter_subscribers').update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() }).eq('id', b.dataset.unsub);
      if (r.error) return fail(r.error); toast('Désinscrit'); newsletterList(el, s);
    }));
    $$('[data-delsub]', root).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Effacer définitivement cette adresse (droit à l’effacement) ?')) return;
      const r = await sb.from('newsletter_subscribers').delete().eq('id', b.dataset.delsub);
      if (r.error) return fail(r.error); toast('Adresse effacée'); newsletterList(el, s);
    }));
  }
}, el, { filter: 'subscribed', ...s });

/* ---------- Messages ---------- */
export const messagesList = (el, s) => listView({
  key: 'messages', table: 'contact_messages', title: 'Messages reçus', group: 'Clients', noCreate: true, order: [['created_at', false]], search: ['email', 'name', 'message'],
  filter: { options: [['todo', 'À traiter'], ['done', 'Traités'], ['', 'Tous']], apply: (q, v) => q.eq('is_handled', v === 'done') },
  columns: [{ label: 'Date', render: (r) => date(r.created_at, true) }, { label: 'De', render: (r) => `${esc(r.name)}<br><a class="small" href="mailto:${esc(r.email)}?subject=${encodeURIComponent('BELLA NOVA · votre message')}">${esc(r.email)}</a>` },
    { label: 'Message', render: (r) => `${r.order_number ? `<span class="muted small">Commande ${esc(r.order_number)}</span><br>` : ''}<span style="white-space:pre-wrap">${esc(r.message)}</span>` },
    { label: '', render: (r) => `<button class="ul" data-handled="${r.id}" data-v="${!r.is_handled}">${r.is_handled ? 'Rouvrir' : 'Marquer traité'}</button>` }],
  fields: [],
  afterList: (root) => $$('[data-handled]', root).forEach((b) => b.addEventListener('click', async () => {
    const r = await sb.from('contact_messages').update({ is_handled: b.dataset.v === 'true' }).eq('id', b.dataset.handled);
    if (r.error) return fail(r.error); messagesList(el, s);
  }))
}, el, { filter: 'todo', ...s });

/* ---------- Réglages ---------- */
const SETTINGS = [
  ['shop', 'Boutique', [T('name', 'Nom de la boutique'), T('tagline', 'Signature')]],
  ['preview', 'Mode aperçu', [T('enabled', 'Afficher le bandeau « aperçu » (à désactiver à l’ouverture)', { type: 'bool' }), T('message', 'Texte du bandeau', { full: true })]],
  ['contact', 'Contact', [T('email', 'E-mail de contact', { type: 'email' }), T('phone', 'Téléphone'), T('response_time', 'Délai de réponse affiché', { full: true })]],
  ['legal', 'Informations légales', [T('company', 'Nom ou raison sociale'), T('siret', 'SIRET'), T('address', 'Adresse', { full: true }), T('vat_number', 'N° de TVA (si applicable)'),
    T('publisher', 'Directeur·rice de la publication'), T('mediator', 'Médiateur de la consommation', { full: true }), T('host', 'Hébergeur')]],
  ['tax', 'TVA', [T('mode', 'Régime', { type: 'select', options: [['franchise', 'Franchise en base (micro-entreprise)'], ['standard', 'TVA collectée (20 %)']] }), T('mention', 'Mention sur les factures', { full: true })]],
  ['returns', 'Retours', [T('withdrawal_days', 'Délai de rétractation (jours)', { type: 'number', min: 14 })]],
  ['social', 'Réseaux sociaux', [T('instagram', 'Instagram (adresse complète)', { type: 'url' }), T('tiktok', 'TikTok', { type: 'url' }), T('vinted', 'Vinted', { type: 'url' })]],
  ['emails', 'E-mails envoyés', [T('from_name', 'Nom de l’expéditeur'), T('from_email', 'Adresse d’envoi', { type: 'email' }), T('admin_notify_email', 'Recevoir les nouvelles commandes sur', { type: 'email' })]]
];
export async function settingsView(el) {
  if (!isAdmin()) { el.innerHTML = '<p class="err">Réservé aux administrateurs.</p>'; return; }
  const rows = Object.fromEntries(ok(await sb.from('settings').select('key,value')).map((r) => [r.key, r.value]));
  const blocks = await Promise.all(SETTINGS.map(async ([key, title, fs]) => `<form class="panel form" data-key="${key}" style="max-width:none"><h3>${esc(title)}</h3><div class="fields">${(await Promise.all(fs.map((f) => fieldHTML({ ...f, k: key + '__' + f.k }, (rows[key] || {})[f.k])))).join('')}</div><div class="actions"><button class="btn sm">Enregistrer</button></div></form>`));
  el.innerHTML = `<div class="top"><div><span class="eyebrow">Administration</span><h1>Réglages</h1></div></div>${blocks.join('')}`;
  $$('form[data-key]', el).forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!f.checkValidity()) { f.reportValidity(); return; }
    const key = f.dataset.key, def = SETTINGS.find((s) => s[0] === key)[2];
    const value = { ...(rows[key] || {}) };
    for (const d of def) { const v = readField({ ...d, k: key + '__' + d.k }, f); value[d.k] = v ?? ''; }
    if (key === 'social' && Object.values(value).some((u) => u && !/^https:\/\//.test(u))) { toast('Les liens doivent commencer par https://'); return; }
    const r = await sb.from('settings').upsert({ key, value, is_public: key !== 'emails' });
    if (r.error) return fail(r.error); rows[key] = value; toast('Réglages enregistrés');
  }));
}
