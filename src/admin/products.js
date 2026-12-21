/* Produits : fiche complète avec variantes (taille, couleur, référence, stock), photos et collections. */
import { sb, $, $$, esc, eur, toast, fail, ok, pill, photoUrl } from './lib.js';
import { listView, formView, clearRefCache } from './crud.js';

const T = (k, label, extra = {}) => ({ k, label, ...extra });

const listCfg = {
  key: 'produits', table: 'products', title: 'Produits', group: 'Catalogue', sortable: true,
  select: 'id,name,price_cents,compare_at_cents,is_published,is_sample,is_new,sort_order,gender,brand:brand_id(name),category:category_id(name),variants:product_variants(stock),images:product_images(storage_path,sort_order)',
  search: ['name', 'slug'],
  filter: {
    options: [['', 'Tous les produits'], ['pub', 'En ligne'], ['draft', 'Masqués'], ['sample', 'Exemples']],
    apply: (q, v) => v === 'pub' ? q.eq('is_published', true) : v === 'draft' ? q.eq('is_published', false) : v === 'sample' ? q.eq('is_sample', true) : q
  },
  columns: [
    { label: '', render: (r) => { const i = (r.images || []).sort((a, b) => a.sort_order - b.sort_order)[0]; return i ? `<img class="thumb" src="${esc(photoUrl(i.storage_path))}" alt="">` : '<span class="thumb"></span>'; } },
    { label: 'Produit', render: (r) => `${esc(r.name)}<br><span class="muted small">${esc(r.brand?.name || '')}${r.category ? ' · ' + esc(r.category.name) : ''}</span>` },
    { label: 'Prix', render: (r) => `${eur(r.price_cents)}${r.compare_at_cents ? `<br><s class="muted small">${eur(r.compare_at_cents)}</s>` : ''}` },
    { label: 'Stock', render: (r) => { const s = (r.variants || []).reduce((a, v) => a + v.stock, 0); return s === 0 ? pill('Épuisé', 'warn') : s; } },
    { label: 'Statut', render: (r) => (r.is_published ? pill('En ligne', 'on') : pill('Masqué', 'off')) + (r.is_sample ? ' ' + pill('Exemple') : '') + (r.is_new ? ' ' + pill('Nouveauté') : '') }
  ],
  fields: []
};

const fields = [
  T('name', 'Nom du produit (français)', { required: true }), T('name_en', 'Nom (anglais)'),
  T('slug', 'Adresse (identifiant URL)', { required: true }),
  T('brand_id', 'Marque', { type: 'ref', ref: 'brands' }),
  T('gender', 'Univers', { type: 'select', required: true, options: [['femme', 'Femme'], ['homme', 'Homme'], ['enfant', 'Enfant'], ['mixte', 'Mixte']] }),
  T('category_id', 'Catégorie', { type: 'ref', ref: 'categories', refParent: true, required: true, help: 'Choisir de préférence une sous-catégorie (ex. Prêt-à-porter › Robes)' }),
  T('price_cents', 'Prix de vente (TTC)', { type: 'money', required: true }),
  T('compare_at_cents', 'Prix avant réduction (prix barré)', { type: 'money', help: 'Laisser vide s’il n’y a pas de réduction' }),
  T('condition', 'État (français)', { required: true, help: 'Ex. Neuf avec étiquette, Neuf en boîte' }), T('condition_en', 'État (anglais)'),
  T('description', 'Description (français)', { type: 'textarea', rows: 5 }), T('description_en', 'Description (anglais)', { type: 'textarea', rows: 5 }),
  T('composition', 'Composition et entretien (français)', { type: 'textarea', rows: 3 }), T('composition_en', 'Composition et entretien (anglais)', { type: 'textarea', rows: 3 }),
  T('is_new', 'Afficher en « Nouveauté »', { type: 'bool' }),
  T('is_published', 'Publié sur le site', { type: 'bool', help: 'Un produit masqué reste dans l’administration mais n’apparaît pas sur le site.' }),
  T('is_sample', 'Produit d’exemple (jamais présenté comme réel)', { type: 'bool' })
];

async function variantsBlock(row, isNew) {
  const vars = isNew ? [] : ok(await sb.from('product_variants').select('*').eq('product_id', row.id).order('sort_order'));
  const cols = isNew ? [] : ok(await sb.from('collections').select('id,name').order('name'));
  const mine = isNew ? [] : ok(await sb.from('product_collections').select('collection_id').eq('product_id', row.id)).map((c) => c.collection_id);
  const imgs = isNew ? [] : ok(await sb.from('product_images').select('*').eq('product_id', row.id).order('sort_order'));
  const vrow = (v = {}) => `<tr data-vid="${v.id || ''}">
    <td><input data-v="size" value="${esc(v.size)}" placeholder="M" required maxlength="20"></td>
    <td><input data-v="color_name" value="${esc(v.color_name)}" placeholder="Noir" required></td>
    <td><input data-v="color_hex" type="color" value="${esc(v.color_hex || '#1c1917')}" style="min-width:44px;height:30px"></td>
    <td><input data-v="sku" value="${esc(v.sku)}" placeholder="Référence" maxlength="64"></td>
    <td><input data-v="price" type="number" step="0.01" min="0" value="${v.price_cents != null ? (v.price_cents / 100).toFixed(2) : ''}" placeholder="—"></td>
    <td>${v.id ? `<b>${v.stock}</b> <span class="actions" style="display:inline-flex;gap:6px;margin-left:6px"><button type="button" class="ul" data-adj="-1">−1</button><button type="button" class="ul" data-adj="1">+1</button><button type="button" class="ul" data-adj="x">±…</button></span>` : `<input data-v="stock" type="number" min="0" value="1" style="width:70px">`}</td>
    <td><label class="check"><input type="checkbox" data-v="is_active" ${v.is_active === false ? '' : 'checked'}></label></td>
    <td><button type="button" class="ul" data-vdel>Retirer</button></td></tr>`;
  return `
  <div class="panel"><h3>Tailles, couleurs et stock</h3>
    <p class="muted small" style="margin-top:-6px">Une ligne par combinaison taille + couleur. Le stock d’une ligne existante se corrige avec −1 / +1 : chaque mouvement est enregistré dans l’historique.</p>
    <div class="tablewrap"><table class="grid-edit"><thead><tr><th>Taille</th><th>Couleur</th><th>Teinte</th><th>Référence</th><th>Prix spécifique €</th><th>Stock</th><th>Actif</th><th></th></tr></thead>
    <tbody id="vars">${vars.map(vrow).join('')}</tbody></table></div>
    <div class="actions" style="margin-top:12px"><button type="button" class="btn line sm" id="addvar">Ajouter une taille / couleur</button></div>
    <template id="vtpl">${vrow()}</template>
  </div>
  ${isNew ? '<div class="notice">Les photos et collections s’ajoutent après le premier enregistrement.</div>' : `
  <div class="panel"><h3>Photos</h3>
    <p class="muted small" style="margin-top:-6px">Format portrait 3:4 conseillé (ex. 1200 × 1600), WebP ou JPEG, 5 Mo maximum. La première photo est la photo principale.</p>
    <div class="photos" id="photos">${imgs.map((i, k) => `<div class="photo" data-iid="${i.id}"><img src="${esc(photoUrl(i.storage_path))}" alt="${esc(i.alt || '')}">
      <div class="actions"><button type="button" class="ul" data-imove="-1" ${k === 0 ? 'disabled' : ''}>←</button><button type="button" class="ul" data-imove="1" ${k === imgs.length - 1 ? 'disabled' : ''}>→</button>
      <label class="check small"><input type="checkbox" data-illus ${i.is_illustrative ? 'checked' : ''}> Illustration</label><button type="button" class="ul" data-idel>Supprimer</button></div></div>`).join('')}</div>
    <label class="drop" style="display:block;margin-top:14px">Ajouter des photos<input type="file" id="upl" accept="image/webp,image/jpeg,image/png,image/avif" multiple hidden></label>
  </div>
  <div class="panel"><h3>Collections</h3>${cols.length ? `<div class="actions">${cols.map((c) => `<label class="check"><input type="checkbox" data-col="${c.id}" ${mine.includes(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('')}</div>` : '<p class="muted small">Aucune collection créée.</p>'}</div>`}`;
}

function bindVariants(el, row) {
  $('#addvar', el).addEventListener('click', () => { $('#vars', el).insertAdjacentHTML('beforeend', $('#vtpl', el).innerHTML); });
  $('#vars', el).addEventListener('click', async (e) => {
    const tr = e.target.closest('tr'); if (!tr) return;
    if (e.target.matches('[data-vdel]')) {
      if (tr.dataset.vid) { if (!confirm('Retirer cette taille / couleur ? (impossible si elle figure dans une commande : désactivez-la plutôt)')) return; tr.dataset.deleted = '1'; tr.hidden = true; } else tr.remove();
    }
    if (e.target.dataset.adj) {
      let d = e.target.dataset.adj === 'x' ? parseInt(prompt('Quantité à ajouter (ou à retirer avec un signe −) :', '1'), 10) : +e.target.dataset.adj;
      if (!d) return;
      const note = d > 0 ? 'Réassort' : 'Correction';
      const r = await sb.rpc('adjust_stock', { p_variant: tr.dataset.vid, p_delta: d, p_note: note });
      if (r.error) return fail(r.error);
      $('b', tr).textContent = r.data; toast(`Stock mis à jour : ${r.data}`);
    }
  });
  if (!row.id) return;
  $('#upl', el)?.addEventListener('change', async (e) => {
    const files = [...e.target.files]; let n = $$('.photo', el).length;
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) { toast(`${file.name} : 5 Mo maximum`); continue; }
      const ext = (file.name.split('.').pop() || 'webp').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${row.id}/${crypto.randomUUID()}.${ext}`;
      const up = await sb.storage.from('product-images').upload(path, file, { contentType: file.type });
      if (up.error) { fail(up.error); continue; }
      const ins = await sb.from('product_images').insert({ product_id: row.id, storage_path: path, alt: row.name, sort_order: n++ });
      if (ins.error) fail(ins.error);
    }
    toast('Photos ajoutées'); dispatchEvent(new HashChangeEvent('hashchange'));
  });
  $('#photos', el)?.addEventListener('click', async (e) => {
    const card = e.target.closest('.photo'); if (!card) return;
    const ids = $$('.photo', el).map((p) => p.dataset.iid);
    if (e.target.dataset.imove) {
      const i = ids.indexOf(card.dataset.iid), j = i + +e.target.dataset.imove; [ids[i], ids[j]] = [ids[j], ids[i]];
      for (let k = 0; k < ids.length; k++) await sb.from('product_images').update({ sort_order: k }).eq('id', ids[k]);
      dispatchEvent(new HashChangeEvent('hashchange'));
    }
    if (e.target.matches('[data-idel]')) {
      if (!confirm('Supprimer cette photo ?')) return;
      const img = ok(await sb.from('product_images').select('storage_path').eq('id', card.dataset.iid).single());
      await sb.storage.from('product-images').remove([img.storage_path]);
      const r = await sb.from('product_images').delete().eq('id', card.dataset.iid);
      if (r.error) return fail(r.error);
      card.remove(); toast('Photo supprimée');
    }
  });
  $('#photos', el)?.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-illus]')) return;
    const r = await sb.from('product_images').update({ is_illustrative: e.target.checked }).eq('id', e.target.closest('.photo').dataset.iid);
    if (r.error) fail(r.error); else toast('Enregistré');
  });
}

async function saveVariants(product, el) {
  const rows = $$('#vars tr', el);
  let k = 0;
  for (const tr of rows) {
    const g = (n) => $(`[data-v="${n}"]`, tr);
    if (tr.dataset.deleted) { const r = await sb.from('product_variants').delete().eq('id', tr.dataset.vid); if (r.error) throw new Error('Une taille déjà commandée ne peut pas être supprimée : décochez « Actif » à la place.'); continue; }
    const size = g('size').value.trim(), color = g('color_name').value.trim();
    if (!size || !color) continue;
    const price = g('price').value;
    const data = {
      size, color_name: color, color_hex: g('color_hex').value, is_active: g('is_active').checked, sort_order: k++,
      sku: g('sku').value.trim() || `${product.slug}-${size}-${color}`.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]+/g, '-').slice(0, 64),
      price_cents: price === '' ? null : Math.round(parseFloat(price) * 100)
    };
    if (tr.dataset.vid) ok(await sb.from('product_variants').update(data).eq('id', tr.dataset.vid));
    else {
      const stock = Math.max(0, parseInt(g('stock').value || '0', 10));
      const v = ok(await sb.from('product_variants').insert({ ...data, product_id: product.id, stock }).select('id').single());
      if (stock) await sb.from('stock_movements').insert({ variant_id: v.id, delta: stock, reason: 'initial' }).then(() => {}, () => {});
    }
  }
  const boxes = $$('[data-col]', el);
  if (boxes.length) {
    ok(await sb.from('product_collections').delete().eq('product_id', product.id));
    const sel = boxes.filter((b) => b.checked).map((b) => ({ product_id: product.id, collection_id: b.dataset.col }));
    if (sel.length) ok(await sb.from('product_collections').insert(sel));
  }
}

const formCfg = {
  key: 'produits', table: 'products', title: 'Produits', fields, stayAfterSave: true,
  defaults: { gender: 'femme', condition: 'Neuf avec étiquette', is_published: false },
  extraForm: variantsBlock,
  afterForm: (el, row) => bindVariants(el, row),
  beforeSave: (d) => {
    if (d.compare_at_cents != null && d.compare_at_cents <= d.price_cents) throw new Error('Le prix avant réduction doit être supérieur au prix de vente.');
    if (d.is_published && !d.published_at) d.published_at = new Date().toISOString();
  },
  afterSave: async (product, el) => { await saveVariants(product, el); clearRefCache(); }
};

export const productsList = (el, state) => listView({
  ...listCfg,
  extraActions: '<button class="btn line" id="delsamples" type="button">Supprimer les exemples</button>',
  afterList: (root) => $('#delsamples', root)?.addEventListener('click', async () => {
    if (!confirm('Supprimer tous les produits marqués « exemple » ?')) return;
    const r = await sb.from('products').delete().eq('is_sample', true);
    if (r.error) return fail(r.error); toast('Exemples supprimés'); productsList(el, state);
  })
}, el, state);
export const productForm = (el, id) => formView(formCfg, el, id);
