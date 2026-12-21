/* Conversion des produits de la base vers le format utilisé par le site (public/js/app.js).
   Toutes les valeurs texte sont échappées : le site les insère comme du HTML. */

export const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const TYPE_BY_SLUG = { 'pret-a-porter': 'v', chaussures: 'c', sacs: 's', accessoires: 'a' };

/* Forme du dessin utilisé quand un produit n'a pas encore de photo */
const SHAPE_BY_SUB = {
  'Robes': 'robe', 'Jupes': 'robe', 'Fille': 'robe', 'Tops et chemises': 'chemise', 'Chemises': 'chemise',
  'Pantalons et jeans': 'pantalon', 'Vestes et manteaux': 'manteau', 'Pulls et sweats': 'pull',
  'T-shirts et polos': 'tshirt', 'Garçon': 'tshirt',
  'Escarpins': 'escarpins', 'Bottes et bottines': 'bottines', 'Baskets': 'baskets', 'Sandales': 'escarpins', 'Mocassins': 'baskets',
  'Sacs à main': 'cabas', 'Cabas': 'cabas', 'Sacs bandoulière': 'bandouliere', 'Sacs à dos': 'sacados',
  'Portefeuilles': 'portefeuille', 'Pochettes': 'pochette',
  'Bijoux': 'bijou', 'Lunettes': 'lunettes', 'Ceintures': 'ceinture', 'Carrés et foulards': 'foulard', 'Chapeaux et casquettes': 'casquette'
};
const DEFAULT_SHAPE = { v: 'robe', c: 'baskets', s: 'cabas', a: 'foulard' };
/* Formes sans dessin dédié : on retombe sur un dessin proche */
const DRAWN = new Set(['robe','manteau','chemise','pantalon','tshirt','pull','baskets','escarpins','bottines','cabas','bandouliere','pochette','foulard','ceinture','lunettes','bijou','casquette']);

export function photoUrl(base, bucket, path) {
  if (/^https:\/\//.test(path)) return path;
  return `${base}/storage/v1/object/public/${bucket}/${String(path).split('/').map(encodeURIComponent).join('/')}`;
}

export function mapProducts(rows, base) {
  const photos = {}, illustrative = [];
  const products = rows.map((r) => {
    const cat = r.category || {};
    const top = cat.parent ? cat.parent.slug : cat.slug;
    const t = TYPE_BY_SLUG[top] || 'a';
    const sub = cat.parent ? cat.name : '';
    let shape = SHAPE_BY_SUB[sub] || DEFAULT_SHAPE[t];
    const variants = (r.variants || []).filter((v) => v.is_active !== false)
      .sort((a, b) => (a.sort_order - b.sort_order) || 0);
    const colors = [], stock = {}, seen = new Set();
    for (const v of variants) {
      if (!seen.has(v.color_name)) { seen.add(v.color_name); colors.push({ n: esc(v.color_name), hex: v.color_hex || '#d6c19c' }); }
      stock[v.size] = (stock[v.size] || 0) + Math.max(0, v.stock | 0);
    }
    if (!colors.length) colors.push({ n: '', hex: '#d6c19c' });
    const imgs = (r.images || []).slice().sort((a, b) => a.sort_order - b.sort_order);
    if (imgs.length) {
      photos[r.id] = imgs.map((i) => photoUrl(base, 'product-images', i.storage_path));
      imgs.forEach((i, k) => { if (i.is_illustrative) illustrative.push(photos[r.id][k]); });
    }
    return {
      id: r.id,
      slug: r.slug,
      name: esc(r.name),
      brand: esc(r.brand ? r.brand.name : 'BELLA NOVA'),
      g: ['femme', 'homme', 'enfant'].includes(r.gender) ? r.gender : 'femme',
      t, sub: esc(sub),
      shape: DRAWN.has(shape) ? shape : DEFAULT_SHAPE[t],
      bagShape: shape,
      price: r.price_cents / 100,
      compare: r.compare_at_cents ? r.compare_at_cents / 100 : null,
      colors, stock,
      variants: variants.map((v) => ({ id: v.id, size: v.size, color: v.color_name, ci: colors.findIndex((c) => c.n === esc(v.color_name)), stock: v.stock })),
      isNew: !!r.is_new,
      desc: esc(r.description || ''),
      mat: esc(r.composition || ''),
      state: esc(r.condition || ''),
      real: true
    };
  });
  return { products, photos, illustrative };
}

export const PRODUCT_SELECT = [
  'id,slug,gender,name,description,composition,condition,price_cents,compare_at_cents,is_new,sort_order',
  'brand:brands(name)',
  'category:categories(slug,name,parent:parent_id(slug))',
  'variants:product_variants(id,size,color_name,color_hex,stock,is_active,sort_order)',
  'images:product_images(storage_path,color_name,alt,is_illustrative,sort_order)'
].join(',');
