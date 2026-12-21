-- =====================================================================
-- BELLA NOVA · Données de départ (structure du site actuel, aucun produit)
-- Toutes ces valeurs sont modifiables ensuite dans le back-office.
-- =====================================================================

-- Catégories (reprend la navigation actuelle)
insert into public.categories (slug, name, name_en, sort_order) values
  ('pret-a-porter', 'Prêt-à-porter', 'Ready-to-wear', 1),
  ('chaussures',    'Chaussures',    'Shoes',         2),
  ('sacs',          'Sacs',          'Bags',          3),
  ('accessoires',   'Accessoires',   'Accessories',   4)
on conflict (slug) do nothing;

-- Livraison : tarifs actuellement affichés sur le site (4,90 €, offerte dès 60 €)
with z as (
  insert into public.shipping_zones (name, countries) values ('France métropolitaine', array['FR']) returning id
)
insert into public.shipping_rates (zone_id, method, name, name_en, price_cents, free_over_cents, min_days, max_days, sort_order)
select z.id, 'relay', 'Livraison en point relais', 'Pick-up point delivery', 490, 6000, 3, 5, 1 from z
union all
-- domicile : tarif à confirmer par BELLA NOVA, désactivé tant qu'il n'est pas validé
select z.id, 'home', 'Livraison à domicile', 'Home delivery', 0, null, 2, 4, 2 from z;
update public.shipping_rates set is_active = false where method = 'home';

-- Réglages généraux (publics sauf mention contraire)
insert into public.settings (key, value, is_public) values
  ('shop',     '{"name":"BELLA NOVA","tagline":"L''élégance dans chaque détail.","default_locale":"fr","locales":["fr","en"]}', true),
  ('preview',  '{"enabled":true,"message":"Aperçu BELLA NOVA · Articles, marques et visuels d''exemple · Aucun paiement réel"}', true),
  ('contact',  '{"email":"","phone":"","response_time":"Nous répondons sous 48 heures ouvrées, du lundi au samedi."}', true),
  ('legal',    '{"company":"","siret":"","address":"","vat_number":"","mediator":"","publisher":"","host":"Netlify, Inc."}', true),
  ('tax',      '{"mode":"franchise","mention":"TVA non applicable, art. 293 B du CGI"}', true),
  ('returns',  '{"withdrawal_days":14}', true),
  ('social',   '{"instagram":"","tiktok":"","vinted":""}', true),
  ('emails',   '{"from_name":"BELLA NOVA","from_email":"","admin_notify_email":""}', false)
on conflict (key) do nothing;
