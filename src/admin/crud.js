/* Écrans génériques « liste + fiche » pilotés par une configuration (voir sections.js). */
import { sb, $, $$, esc, eur, date, toast, fail, ok, pill, slugify, photoUrl } from './lib.js';

const PAGE = 50;

/* ---------- Champs de formulaire ---------- */
const refCache = {};
async function refOptions(f) {
  const key = f.ref + '|' + (f.refFilter || '');
  if (!refCache[key]) {
    let q = sb.from(f.ref).select(`id,${f.refLabel || 'name'}${f.refParent ? ',parent:parent_id(name)' : ''}`).order(f.refLabel || 'name').limit(1000);
    if (f.refFilter) q = f.refFilter(q);
    refCache[key] = ok(await q);
  }
  return refCache[key];
}
export const clearRefCache = () => Object.keys(refCache).forEach((k) => delete refCache[k]);

export async function fieldHTML(f, v) {
  const id = 'f_' + f.k, req = f.required ? 'required' : '', full = f.full || ['textarea', 'html'].includes(f.type) ? 'full' : '';
  const help = f.help ? `<span class="help">${esc(f.help)}</span>` : '';
  const lab = `<label for="${id}">${esc(f.label)}${f.required ? ' *' : ''}</label>`;
  switch (f.type) {
    case 'bool': return `<div class="fld ${full}"><label class="check"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>${help}</div>`;
    case 'textarea': case 'html': return `<div class="fld full">${lab}<textarea id="${id}" ${req} rows="${f.rows || 6}">${esc(v)}</textarea>${help}</div>`;
    case 'money': return `<div class="fld ${full}">${lab}<input id="${id}" type="number" step="0.01" min="0" ${req} value="${v == null ? '' : (v / 100).toFixed(2)}">${help}</div>`;
    case 'number': return `<div class="fld ${full}">${lab}<input id="${id}" type="number" step="1" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${req} value="${v ?? ''}">${help}</div>`;
    case 'datetime': return `<div class="fld ${full}">${lab}<input id="${id}" type="datetime-local" ${req} value="${v ? new Date(new Date(v).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}">${help}</div>`;
    case 'color': return `<div class="fld ${full}">${lab}<input id="${id}" type="color" value="${esc(v || '#d6c19c')}">${help}</div>`;
    case 'tags': return `<div class="fld ${full}">${lab}<input id="${id}" ${req} value="${esc((v || []).join(', '))}">${help || '<span class="help">Séparer par des virgules</span>'}</div>`;
    case 'select': return `<div class="fld ${full}">${lab}<select id="${id}" ${req}>${f.required ? '' : '<option value="">—</option>'}${f.options.map(([val, l]) => `<option value="${esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${help}</div>`;
    case 'ref': {
      const opts = await refOptions(f);
      return `<div class="fld ${full}">${lab}<select id="${id}" ${req}><option value="">—</option>${opts.map((o) => `<option value="${o.id}" ${v === o.id ? 'selected' : ''}>${esc(o.parent ? o.parent.name + ' › ' : '')}${esc(o[f.refLabel || 'name'])}</option>`).join('')}</select>${help}</div>`;
    }
    case 'image': return `<div class="fld ${full}">${lab}<div class="actions">${v ? `<img class="thumb" src="${esc(photoUrl(v, f.bucket))}" alt="">` : ''}<input id="${id}" type="hidden" value="${esc(v)}"><input type="file" accept="image/webp,image/jpeg,image/png,image/avif" data-upload="${id}" data-bucket="${f.bucket}">${v ? `<button type="button" class="ul" data-clear="${id}">Retirer</button>` : ''}</div>${help}</div>`;
    default: return `<div class="fld ${full}">${lab}<input id="${id}" type="${f.type || 'text'}" ${req} ${f.maxlength ? `maxlength="${f.maxlength}"` : ''} value="${esc(v)}">${help}</div>`;
  }
}

export function readField(f, root = document) {
  const el = $('#f_' + f.k, root);
  if (!el) return undefined;
  const v = el.value;
  switch (f.type) {
    case 'bool': return el.checked;
    case 'money': return v === '' ? null : Math.round(parseFloat(v.replace(',', '.')) * 100);
    case 'number': return v === '' ? null : parseInt(v, 10);
    case 'datetime': return v ? new Date(v).toISOString() : null;
    case 'tags': return v.split(',').map((s) => s.trim()).filter(Boolean);
    case 'ref': case 'select': return v || null;
    default: return v.trim() === '' ? (f.emptyAs !== undefined ? f.emptyAs : null) : v.trim();
  }
}

/* Envoi d'image vers Supabase Storage */
export function bindUploads(root) {
  $$('[data-upload]', root).forEach((inp) => inp.addEventListener('change', async () => {
    const file = inp.files[0]; if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast('Image trop lourde (5 Mo maximum).'); return; }
    const ext = (file.name.split('.').pop() || 'webp').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
    const r = await sb.storage.from(inp.dataset.bucket).upload(path, file, { contentType: file.type, upsert: false });
    if (r.error) return fail(r.error);
    $('#' + inp.dataset.upload, root).value = path; toast('Image envoyée');
  }));
  $$('[data-clear]', root).forEach((b) => b.addEventListener('click', () => { $('#' + b.dataset.clear, root).value = ''; b.previousElementSibling?.remove?.(); toast('Image retirée (pensez à enregistrer)'); }));
}

/* ---------- Liste ---------- */
export async function listView(cfg, el, state = {}) {
  const page = state.page || 0, q = state.q || '';
  let query = sb.from(cfg.table).select(cfg.select || '*', { count: 'exact' });
  if (q && cfg.search) query = query.or(cfg.search.map((c) => `${c}.ilike.%${q.replace(/[%,()]/g, ' ')}%`).join(','));
  if (cfg.filter && state.filter) query = cfg.filter.apply(query, state.filter);
  for (const [c, asc] of (cfg.order || [['sort_order', true], ['created_at', false]])) query = query.order(c, { ascending: asc });
  const { data, error, count } = await query.range(page * PAGE, page * PAGE + PAGE - 1);
  if (error) { el.innerHTML = `<p class="err">${esc(fail(error))}</p>`; return; }
  const cols = cfg.columns;
  el.innerHTML = `
  <div class="top"><div><span class="eyebrow">${esc(cfg.group || '')}</span><h1>${esc(cfg.title)}</h1>${cfg.intro ? `<p class="muted small" style="max-width:640px">${esc(cfg.intro)}</p>` : ''}</div>
    <div class="actions">${cfg.extraActions || ''}${cfg.noCreate ? '' : `<a class="btn" href="#/${cfg.key}/nouveau">Ajouter</a>`}</div></div>
  <div class="toolbar">${cfg.search ? `<input id="q" type="search" placeholder="Rechercher…" value="${esc(q)}">` : ''}${cfg.filter ? `<select id="flt">${cfg.filter.options.map(([v, l]) => `<option value="${v}" ${state.filter === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` : ''}<span class="muted small">${count ?? 0} élément${count > 1 ? 's' : ''}</span></div>
  <div class="tablewrap"><table><thead><tr>${cols.map((c) => `<th>${esc(c.label)}</th>`).join('')}${cfg.sortable ? '<th>Ordre</th>' : ''}</tr></thead><tbody>
  ${data.length ? data.map((r) => `<tr class="click" data-id="${r[cfg.pk || 'id']}">${cols.map((c) => `<td>${c.render ? c.render(r) : esc(r[c.k])}</td>`).join('')}${cfg.sortable ? `<td class="actions" style="flex-wrap:nowrap"><button class="ul" data-move="-1" data-id="${r.id}" title="Monter">↑</button><button class="ul" data-move="1" data-id="${r.id}" title="Descendre">↓</button></td>` : ''}</tr>`).join('') : `<tr><td colspan="${cols.length + 1}" class="muted" style="padding:28px">Aucun élément pour le moment.</td></tr>`}
  </tbody></table></div>
  <div class="pager">${page > 0 ? '<button class="ul" id="prev">Précédent</button>' : ''}${(page + 1) * PAGE < count ? '<button class="ul" id="next">Suivant</button>' : ''}</div>`;
  const go = (s) => listView(cfg, el, { ...state, ...s });
  $('#q', el)?.addEventListener('change', (e) => go({ q: e.target.value, page: 0 }));
  $('#flt', el)?.addEventListener('change', (e) => go({ filter: e.target.value, page: 0 }));
  $('#prev', el)?.addEventListener('click', () => go({ page: page - 1 }));
  $('#next', el)?.addEventListener('click', () => go({ page: page + 1 }));
  if (cfg.fields.length) $$('tr.click', el).forEach((tr) => tr.addEventListener('click', (e) => { if (e.target.closest('button,a')) return; location.hash = `#/${cfg.key}/${encodeURIComponent(tr.dataset.id)}`; }));
  $$('[data-move]', el).forEach((b) => b.addEventListener('click', async () => {
    try { await move(cfg, data, b.dataset.id, +b.dataset.move); go({}); } catch (e) { fail(e); }
  }));
  cfg.afterList?.(el, data);
}

/* Réorganiser : renumérote la page affichée puis échange deux éléments */
async function move(cfg, rows, id, dir) {
  const i = rows.findIndex((r) => r.id === id), j = i + dir;
  if (j < 0 || j >= rows.length) return;
  const list = rows.map((r) => r.id); [list[i], list[j]] = [list[j], list[i]];
  for (let k = 0; k < list.length; k++) ok(await sb.from(cfg.table).update({ sort_order: k }).eq('id', list[k]));
}

/* ---------- Fiche ---------- */
export async function formView(cfg, el, id) {
  const isNew = id === 'nouveau';
  let row = {};
  if (!isNew) {
    const r = await sb.from(cfg.table).select('*').eq(cfg.pk || 'id', id).maybeSingle();
    if (r.error || !r.data) { el.innerHTML = `<p class="err">Élément introuvable.</p>`; return; }
    row = r.data;
  } else row = { ...(cfg.defaults || {}) };
  const fields = cfg.fields.filter((f) => !(f.createOnly && !isNew));
  const html = await Promise.all(fields.map((f) => fieldHTML(f, row[f.k])));
  el.innerHTML = `
  <div class="top"><div><a class="ul" href="#/${cfg.key}">← ${esc(cfg.title)}</a><h1 style="margin-top:10px">${isNew ? 'Nouveau' : esc(cfg.label ? cfg.label(row) : (row.name || row.title || row.code || row.key || ''))}</h1></div>
  <div class="actions">${!isNew && !cfg.noDelete ? '<button class="btn danger" id="del">Supprimer</button>' : ''}</div></div>
  <form class="form" id="frm" novalidate><div class="fields">${html.join('')}</div>
  ${cfg.extraForm ? await cfg.extraForm(row, isNew) : ''}
  <p class="err" id="ferr"></p>
  <div class="actions"><button class="btn">Enregistrer</button><a class="btn line" href="#/${cfg.key}">Annuler</a></div></form>`;
  bindUploads(el);
  const nameField = $('#f_name', el) || $('#f_title', el), slugField = $('#f_slug', el);
  if (nameField && slugField && isNew) nameField.addEventListener('input', () => { slugField.value = slugify(nameField.value); });
  cfg.afterForm?.(el, row, isNew);
  $('#frm', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; if (!f.checkValidity()) { f.reportValidity(); return; }
    const data = {}; for (const fd of fields) { if (fd.readonly) continue; const v = readField(fd, el); if (v !== undefined) data[fd.k] = v; }
    try {
      if (cfg.beforeSave) await cfg.beforeSave(data, row, isNew, el);
      const btn = $('button.btn', f); btn.disabled = true;
      const r = isNew ? await sb.from(cfg.table).insert(data).select().single() : await sb.from(cfg.table).update(data).eq(cfg.pk || 'id', id).select().single();
      btn.disabled = false;
      if (r.error) { $('#ferr', el).textContent = fail(r.error); return; }
      if (cfg.afterSave) await cfg.afterSave(r.data, el, isNew);
      clearRefCache(); toast('Enregistré');
      location.hash = cfg.stayAfterSave ? `#/${cfg.key}/${encodeURIComponent(r.data[cfg.pk || 'id'])}` : `#/${cfg.key}`;
    } catch (err) { $('#ferr', el).textContent = fail(err); $('button.btn', f).disabled = false; }
  });
  $('#del', el)?.addEventListener('click', async () => {
    if (!confirm('Supprimer définitivement cet élément ?')) return;
    const r = await sb.from(cfg.table).delete().eq(cfg.pk || 'id', id);
    if (r.error) return fail(r.error);
    clearRefCache(); toast('Supprimé'); location.hash = `#/${cfg.key}`;
  });
}

export const cols = {
  pub: { label: 'Publié', render: (r) => r.is_published ? pill('En ligne', 'on') : pill('Masqué', 'off') },
  active: { label: 'Actif', render: (r) => r.is_active ? pill('Actif', 'on') : pill('Inactif', 'off') },
  money: (k, label) => ({ label, render: (r) => eur(r[k]) }),
  date: (k, label) => ({ label, render: (r) => date(r[k]) })
};
