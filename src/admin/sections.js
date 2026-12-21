/* Configuration des écrans « liste + fiche » du back-office. */
import { esc, eur, date, pill, photoUrl, isAdmin } from './lib.js';
import { cols } from './crud.js';

const T = (k, label, extra = {}) => ({ k, label, ...extra });
const name = T('name', 'Nom (français)', { required: true });
const nameEn = T('name_en', 'Nom (anglais)');
const slug = T('slug', 'Adresse (identifiant URL)', { required: true, help: 'Minuscules et tirets, ex. robes-de-soiree' });
const desc = T('description', 'Description (français)', { type: 'textarea', rows: 4 });
const descEn = T('description_en', 'Description (anglais)', { type: 'textarea', rows: 4 });
const pub = T('is_published', 'Publié sur le site', { type: 'bool' });
const active = T('is_active', 'Actif', { type: 'bool' });

export const SECTIONS = {
  categories: {
    key: 'categories', table: 'categories', title: 'Catégories', group: 'Catalogue', sortable: true,
    intro: 'Les 4 catégories principales (Prêt-à-porter, Chaussures, Sacs, Accessoires) structurent le menu du site. Les sous-catégories doivent garder le nom du menu pour y apparaître.',
    select: 'id,name,name_en,slug,is_published,sort_order,parent:parent_id(name)', search: ['name', 'slug'],
    order: [['sort_order', true], ['name', true]],
    columns: [{ label: 'Nom', render: (r) => `${r.parent ? `<span class="muted">${esc(r.parent.name)} › </span>` : ''}${esc(r.name)}` }, T('name_en', 'Anglais'), cols.pub],
    fields: [name, nameEn, slug, T('parent_id', 'Catégorie parente', { type: 'ref', ref: 'categories', refFilter: (q) => q.is('parent_id', null) }), desc, descEn, pub],
    defaults: { is_published: true }
  },
  marques: {
    key: 'marques', table: 'brands', title: 'Marques', group: 'Catalogue', sortable: true, search: ['name'],
    columns: [T('name', 'Marque'), T('slug', 'Adresse'), cols.pub],
    fields: [T('name', 'Nom de la marque', { required: true }), slug, desc, descEn, pub], defaults: { is_published: true }
  },
  collections: {
    key: 'collections', table: 'collections', title: 'Collections', group: 'Catalogue', sortable: true, search: ['name'],
    intro: 'Regroupements libres (ex. « Fêtes de fin d’année ») ; les produits s’y ajoutent depuis leur fiche.',
    columns: [T('name', 'Collection'), T('name_en', 'Anglais'), cols.pub],
    fields: [name, nameEn, slug, desc, descEn, pub]
  },
  promotions: {
    key: 'promotions', table: 'promotions', title: 'Promotions', group: 'Ventes', order: [['starts_at', false]],
    intro: 'Réduction en pourcentage, appliquée automatiquement aux produits ciblés pendant la période choisie. Pour un prix barré fixe, utilisez plutôt le « prix avant réduction » du produit.',
    select: 'id,name,percent_off,starts_at,ends_at,is_active', search: ['name'],
    columns: [T('name', 'Promotion'), { label: 'Remise', render: (r) => `−${r.percent_off} %` }, cols.date('starts_at', 'Début'), cols.date('ends_at', 'Fin'), cols.active],
    fields: [T('name', 'Nom interne', { required: true }), T('percent_off', 'Remise (%)', { type: 'number', min: 1, max: 90, required: true }),
      T('starts_at', 'Début', { type: 'datetime', required: true }), T('ends_at', 'Fin (vide = sans fin)', { type: 'datetime' }), active],
    defaults: { is_active: true, starts_at: new Date().toISOString() }, stayAfterSave: true
  },
  'codes-promo': {
    key: 'codes-promo', table: 'discount_codes', title: 'Codes promo', group: 'Ventes', order: [['created_at', false]], search: ['code'],
    columns: [{ label: 'Code', render: (r) => `<b style="font-weight:500">${esc(r.code)}</b>` },
      { label: 'Avantage', render: (r) => r.kind === 'percent' ? `−${r.value} %` : r.kind === 'amount' ? `−${eur(r.value)}` : 'Livraison offerte' },
      { label: 'Utilisations', render: (r) => `${r.uses_count}${r.max_uses ? ' / ' + r.max_uses : ''}` }, cols.date('ends_at', 'Fin'), cols.active],
    fields: [T('code', 'Code (majuscules)', { required: true, help: 'Ex. BIENVENUE10' }),
      T('kind', 'Type', { type: 'select', required: true, options: [['percent', 'Pourcentage'], ['amount', 'Montant fixe'], ['free_shipping', 'Livraison offerte']] }),
      T('value', 'Valeur (% ou centimes)', { type: 'number', min: 0, help: '10 = 10 % ; pour un montant : 500 = 5,00 €' }),
      T('min_subtotal_cents', 'Panier minimum', { type: 'money' }), T('starts_at', 'Début', { type: 'datetime', required: true }), T('ends_at', 'Fin', { type: 'datetime' }),
      T('max_uses', 'Nombre maximum d’utilisations', { type: 'number', min: 1 }), T('once_per_customer', 'Une seule fois par client', { type: 'bool' }), active],
    defaults: { kind: 'percent', value: 10, min_subtotal_cents: 0, is_active: true, once_per_customer: true, starts_at: new Date().toISOString() },
    beforeSave: (d) => { if (d.code) d.code = d.code.toUpperCase().replace(/\s/g, ''); if (d.value == null) d.value = 0; if (d.min_subtotal_cents == null) d.min_subtotal_cents = 0; }
  },
  transporteurs: {
    key: 'transporteurs', table: 'shipping_carriers', title: 'Transporteurs', group: 'Livraison', sortable: true,
    columns: [T('name', 'Transporteur'), T('tracking_url_template', 'Lien de suivi'), cols.active],
    fields: [T('name', 'Nom', { required: true }), T('tracking_url_template', 'Adresse de suivi', { full: true, help: 'Écrire {tracking} à la place du numéro, ex. https://www.laposte.fr/outils/suivre-vos-envois?code={tracking}' }), active],
    defaults: { is_active: true }
  },
  zones: {
    key: 'zones', table: 'shipping_zones', title: 'Zones de livraison', group: 'Livraison', order: [['name', true]],
    columns: [T('name', 'Zone'), { label: 'Pays', render: (r) => esc((r.countries || []).join(', ')) }],
    fields: [T('name', 'Nom', { required: true }), T('countries', 'Codes pays', { type: 'tags', required: true, help: 'Codes à 2 lettres séparés par des virgules, ex. FR, BE' })],
    beforeSave: (d) => { d.countries = (d.countries || []).map((c) => c.toUpperCase()); }
  },
  tarifs: {
    key: 'tarifs', table: 'shipping_rates', title: 'Tarifs de livraison', group: 'Livraison', sortable: true,
    intro: 'Le seuil de livraison offerte se règle ici, tarif par tarif.',
    select: 'id,name,method,price_cents,free_over_cents,is_active,sort_order,zone:zone_id(name)',
    columns: [T('name', 'Tarif'), { label: 'Mode', render: (r) => r.method === 'relay' ? 'Point relais' : 'Domicile' }, { label: 'Zone', render: (r) => esc(r.zone?.name) },
      cols.money('price_cents', 'Prix'), { label: 'Offerte dès', render: (r) => r.free_over_cents != null ? eur(r.free_over_cents) : '—' }, cols.active],
    fields: [T('name', 'Nom affiché (français)', { required: true }), T('name_en', 'Nom affiché (anglais)'),
      T('method', 'Mode', { type: 'select', required: true, options: [['relay', 'Point relais'], ['home', 'À domicile']] }),
      T('zone_id', 'Zone', { type: 'ref', ref: 'shipping_zones', required: true }), T('carrier_id', 'Transporteur', { type: 'ref', ref: 'shipping_carriers' }),
      T('price_cents', 'Prix', { type: 'money', required: true }), T('free_over_cents', 'Offerte à partir de (vide = jamais)', { type: 'money' }),
      T('min_days', 'Délai minimum (jours ouvrés)', { type: 'number', min: 0 }), T('max_days', 'Délai maximum (jours ouvrés)', { type: 'number', min: 0 }), active]
  },
  pages: {
    key: 'pages', table: 'pages', title: 'Pages', group: 'Contenus', sortable: true, search: ['title', 'slug'],
    intro: 'Une page publiée remplace sur le site la page qui a la même adresse (ex. legal, livraison, retours, a-propos, contact, paiement, guide-tailles).',
    columns: [T('title', 'Titre'), T('slug', 'Adresse'), cols.pub],
    fields: [T('title', 'Titre (français)', { required: true }), T('title_en', 'Titre (anglais)'), slug,
      T('footer_group', 'Rubrique du pied de page', { type: 'select', options: [['services', 'Services'], ['maison', 'La maison'], ['legal', 'Informations légales']] }),
      T('body', 'Contenu (français)', { type: 'html', rows: 16, help: 'Paragraphes séparés par une ligne vide. Balises autorisées : <h2>, <strong>, <em>, <ul>, <li>, <a>.' }),
      T('body_en', 'Contenu (anglais)', { type: 'html', rows: 10 }), pub],
    beforeSave: (d) => { for (const k of ['body', 'body_en']) if (d[k] && !/<p|<h2|<ul/.test(d[k])) d[k] = d[k].split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join(''); if (d.body == null) d.body = ''; }
  },
  faq: {
    key: 'faq', table: 'faq_items', title: 'Questions fréquentes', group: 'Contenus', sortable: true, search: ['question'],
    intro: 'Dès qu’une question est publiée ici, la page FAQ du site affiche cette liste à la place de la FAQ d’origine.',
    columns: [T('question', 'Question'), cols.pub],
    fields: [T('question', 'Question (français)', { required: true, full: true }), T('question_en', 'Question (anglais)', { full: true }),
      T('answer', 'Réponse (français)', { type: 'textarea', required: true, rows: 4 }), T('answer_en', 'Réponse (anglais)', { type: 'textarea', rows: 4 }), pub],
    defaults: { is_published: true }
  },
  menus: {
    key: 'menus', table: 'menu_items', title: 'Liens de menu', group: 'Contenus', sortable: true,
    intro: 'Liens supplémentaires du pied de page. La navigation principale du site reste celle validée.',
    select: 'id,label,url,location,is_published,sort_order',
    columns: [T('label', 'Libellé'), T('url', 'Lien'), { label: 'Emplacement', render: (r) => ({ header: 'En-tête', footer_services: 'Services', footer_maison: 'La maison', footer_legal: 'Légal' })[r.location] }, cols.pub],
    fields: [T('label', 'Libellé (français)', { required: true }), T('label_en', 'Libellé (anglais)'), T('url', 'Lien', { required: true, help: 'Ex. #livraison ou https://…' }),
      T('location', 'Emplacement', { type: 'select', required: true, options: [['footer_services', 'Pied de page · Services'], ['footer_maison', 'Pied de page · La maison'], ['footer_legal', 'Pied de page · Légal'], ['header', 'En-tête']] }), pub],
    defaults: { is_published: true, location: 'footer_services' }
  },
  bannieres: {
    key: 'bannieres', table: 'banners', title: 'Bannières', group: 'Contenus', sortable: true,
    intro: 'Bandeau d’annonce (en haut du site) et visuels de l’accueil. Une bannière publiée avec dates s’affiche seulement pendant cette période.',
    select: 'id,placement,title,image_path,starts_at,ends_at,is_published,sort_order',
    columns: [{ label: 'Visuel', render: (r) => r.image_path ? `<img class="thumb" src="${esc(photoUrl(r.image_path, 'site-images'))}" alt="">` : '' }, T('title', 'Titre'),
      { label: 'Emplacement', render: (r) => ({ hero: 'Accueil · grand visuel', panel: 'Accueil · panneau', ticker: 'Bandeau défilant', announcement: 'Annonce en haut' })[r.placement] }, cols.date('ends_at', 'Fin'), cols.pub],
    fields: [T('placement', 'Emplacement', { type: 'select', required: true, options: [['ticker', 'Bandeau défilant'], ['announcement', 'Annonce en haut'], ['hero', 'Accueil · grand visuel'], ['panel', 'Accueil · panneau']] }),
      T('title', 'Titre / texte (français)'), T('title_en', 'Titre / texte (anglais)'), T('subtitle', 'Sous-titre (français)'), T('subtitle_en', 'Sous-titre (anglais)'),
      T('cta_label', 'Bouton (français)'), T('cta_label_en', 'Bouton (anglais)'), T('cta_url', 'Lien du bouton', { help: 'Ex. #nouveautes' }),
      T('image_path', 'Image', { type: 'image', bucket: 'site-images' }), T('is_illustrative', 'Photo d’illustration (mention affichée)', { type: 'bool' }),
      T('starts_at', 'Début', { type: 'datetime' }), T('ends_at', 'Fin', { type: 'datetime' }), pub]
  },
  textes: {
    key: 'textes', table: 'site_texts', pk: 'key', title: 'Textes et traductions', group: 'Contenus', order: [['key', true]], search: ['key', 'fr', 'en'],
    intro: 'Textes courts du site en français et en anglais (clé technique + texte).',
    columns: [T('key', 'Clé'), T('fr', 'Français'), T('en', 'Anglais')],
    fields: [T('key', 'Clé', { required: true, createOnly: true, help: 'Minuscules, chiffres, points et tirets' }), T('fr', 'Français', { type: 'textarea', required: true, rows: 3 }), T('en', 'Anglais', { type: 'textarea', rows: 3 })],
    label: (r) => r.key
  },
  journal: {
    key: 'journal', table: 'admin_audit_log', title: 'Journal des actions', group: 'Administration', noCreate: true, order: [['created_at', false]],
    intro: 'Toutes les modifications faites dans l’administration, avec leur auteur.',
    select: 'id,created_at,action,table_name,record_id,actor_id', search: ['table_name', 'action'],
    columns: [cols.date('created_at', 'Date'), { label: 'Action', render: (r) => pill(({ insert: 'Ajout', update: 'Modification', delete: 'Suppression' })[r.action] || r.action) }, T('table_name', 'Élément'), T('record_id', 'Identifiant')],
    fields: []
  }
};
export const canEdit = (key) => key !== 'journal' || isAdmin();
