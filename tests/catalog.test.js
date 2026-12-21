// Tests de la conversion des produits de la base vers le format du site : node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapProducts, esc } from '../src/catalog.js';

const row = {
  id: '11111111-1111-1111-1111-111111111111', slug: 'robe', gender: 'femme', name: 'Robe <b>fluide</b>',
  description: 'Belle "robe"', composition: 'Viscose', condition: 'Neuf avec étiquette',
  price_cents: 4900, compare_at_cents: 8900, is_new: true, sort_order: 0,
  brand: { name: 'Maison & Co' },
  category: { slug: 'pret-a-porter-robes', name: 'Robes', parent: { slug: 'pret-a-porter' } },
  variants: [
    { id: 'v1', size: 'S', color_name: 'Noir', color_hex: '#1c1917', stock: 1, is_active: true, sort_order: 0 },
    { id: 'v2', size: 'M', color_name: 'Noir', color_hex: '#1c1917', stock: 2, is_active: true, sort_order: 1 },
    { id: 'v3', size: 'S', color_name: 'Bordeaux', color_hex: '#6c2a31', stock: 3, is_active: true, sort_order: 2 },
    { id: 'v4', size: 'L', color_name: 'Bordeaux', color_hex: '#6c2a31', stock: 9, is_active: false, sort_order: 3 }
  ],
  images: [{ storage_path: 'robe/2.webp', sort_order: 2, is_illustrative: false }, { storage_path: 'robe/1.webp', sort_order: 1, is_illustrative: true }]
};

test('convertit un produit de la base', () => {
  const { products, photos, illustrative } = mapProducts([row], 'https://x.supabase.co');
  const p = products[0];
  assert.equal(p.price, 49); assert.equal(p.compare, 89);
  assert.equal(p.t, 'v'); assert.equal(p.sub, 'Robes'); assert.equal(p.shape, 'robe'); assert.equal(p.g, 'femme');
  assert.deepEqual(p.stock, { S: 4, M: 2 });                 // variante inactive ignorée
  assert.deepEqual(p.colors.map((c) => c.n), ['Noir', 'Bordeaux']);
  assert.equal(photos[row.id][0], 'https://x.supabase.co/storage/v1/object/public/product-images/robe/1.webp');
  assert.deepEqual(illustrative, [photos[row.id][0]]);
});

test('échappe le HTML venant de la base', () => {
  const p = mapProducts([row], 'https://x').products[0];
  assert.equal(p.name, 'Robe &lt;b&gt;fluide&lt;/b&gt;');
  assert.equal(p.brand, 'Maison &amp; Co');
  assert.equal(p.desc, 'Belle &quot;robe&quot;');
  assert.equal(esc('<img onerror=x>'), '&lt;img onerror=x&gt;');
});

test('sacs : le type de sac suit la sous-catégorie', () => {
  const r = { ...row, category: { slug: 'sacs-sacs-a-dos', name: 'Sacs à dos', parent: { slug: 'sacs' } } };
  const p = mapProducts([r], 'https://x').products[0];
  assert.equal(p.t, 's'); assert.equal(p.bagShape, 'sacados'); assert.equal(p.shape, 'cabas');
});
