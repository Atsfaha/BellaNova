-- Tests de sécurité et de stock. Lancer avec : npm run test:db (voir README)
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create or replace function pg_temp.as_user(p_role text, p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', p_role)::text, false);
  execute format('set role %I', p_role);
end $$;
create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'ÉCHEC : %', label; end if;
  raise notice 'OK : %', label;
end $$;
set client_min_messages = notice;

-- Comptes de test (supprimés à la fin : tout se passe dans une transaction annulée)
begin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local', '{"first_name":"Ada"}'),
  ('00000000-0000-0000-0000-00000000000b', 'cliente@test.local', '{"first_name":"Bea"}'),
  ('00000000-0000-0000-0000-00000000000c', 'autre@test.local', '{}');
select pg_temp.ok((select count(*) from public.profiles) = 3, 'profil créé automatiquement à l''inscription');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';

-- Catalogue de test
insert into public.brands (id, slug, name) values ('10000000-0000-0000-0000-000000000001', 'marque-test', 'Marque test');
insert into public.products (id, slug, brand_id, category_id, gender, name, price_cents, is_published)
values ('20000000-0000-0000-0000-000000000001', 'robe-test', '10000000-0000-0000-0000-000000000001',
        (select id from public.categories where slug = 'pret-a-porter'), 'femme', 'Robe test', 4900, true),
       ('20000000-0000-0000-0000-000000000002', 'brouillon', null, null, 'femme', 'Brouillon', 1000, false);
insert into public.product_variants (id, product_id, sku, size, color_name, stock) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'RT-M-N', 'M', 'Noir', 2),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'BR-M', 'M', 'Noir', 5);

-- ===== Visiteur =====
select pg_temp.as_user('anon', null);
select pg_temp.ok((select count(*) from public.products) = 1, 'visiteur : voit seulement les produits publiés');
select pg_temp.ok((select count(*) from public.product_variants) = 1, 'visiteur : variantes des produits publiés seulement');
select pg_temp.ok((select count(*) from public.profiles) = 0, 'visiteur : aucun profil visible');
select pg_temp.ok((select count(*) from public.settings where key = 'emails') = 0, 'visiteur : réglages privés invisibles');
select pg_temp.ok(public.newsletter_subscribe('Test@Example.com', 'J''accepte de recevoir la newsletter'), 'visiteur : inscription newsletter');
select pg_temp.ok((select count(*) from public.newsletter_subscribers) = 0, 'visiteur : ne peut pas lire la liste des abonnés');
do $$ begin
  begin update public.products set price_cents = 1; exception when others then null; end;
  begin insert into public.orders (email, subtotal_cents, total_cents) values ('x@y.z', 0, 0);
        raise exception 'ÉCHEC : visiteur a créé une commande'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.ok((select price_cents from public.products where slug = 'robe-test') = 4900, 'visiteur : ne peut pas modifier un prix');

-- ===== Cliente =====
select pg_temp.as_user('authenticated', '00000000-0000-0000-0000-00000000000b');
select pg_temp.ok((select count(*) from public.profiles) = 1, 'cliente : ne voit que son propre profil');
update public.profiles set first_name = 'Béa' where id = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000b';
  raise exception 'ÉCHEC : la cliente s''est donné le rôle admin';
exception when insufficient_privilege then raise notice 'OK : cliente : ne peut pas devenir admin';
end $$;
insert into public.addresses (user_id, kind, full_name, line1, postal_code, city)
values ('00000000-0000-0000-0000-00000000000b', 'shipping', 'Béa Test', '1 rue Test', '75011', 'Paris');
do $$ begin
  insert into public.addresses (user_id, kind, full_name, line1, postal_code, city)
  values ('00000000-0000-0000-0000-00000000000c', 'shipping', 'Pirate', '1 rue', '75011', 'Paris');
  raise exception 'ÉCHEC : adresse créée pour un autre compte';
exception when insufficient_privilege then raise notice 'OK : cliente : ne peut pas écrire chez un autre client';
end $$;
insert into public.favorites (user_id, product_id) values ('00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000001');
do $$ begin
  perform public.adjust_stock('30000000-0000-0000-0000-000000000001', 100, 'triche');
  raise exception 'ÉCHEC : la cliente a modifié un stock';
exception when insufficient_privilege then raise notice 'OK : cliente : ne peut pas modifier le stock';
end $$;
do $$ begin
  perform public.confirm_order_payment(gen_random_uuid(), 'pi_x');
  raise exception 'ÉCHEC : la cliente a confirmé un paiement';
exception when insufficient_privilege then raise notice 'OK : cliente : ne peut pas confirmer un paiement';
end $$;
reset role;

-- ===== Serveur (webhook Stripe) : commande payée =====
insert into public.orders (id, user_id, email, subtotal_cents, shipping_cents, total_cents, shipping_method)
values ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'cliente@test.local', 9800, 0, 9800, 'relay');
insert into public.order_items (order_id, product_id, variant_id, product_name, unit_price_cents, quantity)
values ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Robe test', 4900, 2);
select pg_temp.as_user('service_role', null);
select public.confirm_order_payment('40000000-0000-0000-0000-000000000001', 'pi_test_1');
select public.confirm_order_payment('40000000-0000-0000-0000-000000000001', 'pi_test_1');  -- webhook reçu deux fois
reset role;
select pg_temp.ok((select stock from public.product_variants where sku = 'RT-M-N') = 0, 'paiement : stock décrémenté une seule fois (2 → 0)');
select pg_temp.ok((select status from public.orders where number like 'BN-%' and id = '40000000-0000-0000-0000-000000000001') = 'paid', 'paiement : commande payée');

-- Deuxième commande sur un stock épuisé → signalée, stock jamais négatif
insert into public.orders (id, email, subtotal_cents, total_cents) values ('40000000-0000-0000-0000-000000000002', 'x@test.local', 4900, 4900);
insert into public.order_items (order_id, variant_id, product_name, unit_price_cents, quantity)
values ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 'Robe test', 4900, 1);
select pg_temp.as_user('service_role', null);
select public.confirm_order_payment('40000000-0000-0000-0000-000000000002', 'pi_test_2');
reset role;
select pg_temp.ok((select stock_conflict from public.orders where id = '40000000-0000-0000-0000-000000000002'), 'stock épuisé : commande signalée à rembourser');
select pg_temp.ok((select stock from public.product_variants where sku = 'RT-M-N') = 0, 'stock épuisé : jamais négatif');

-- ===== Cliente : voit sa commande, pas celle des autres =====
select pg_temp.as_user('authenticated', '00000000-0000-0000-0000-00000000000b');
select pg_temp.ok((select count(*) from public.orders) = 1, 'cliente : voit uniquement ses commandes');
select pg_temp.ok((select count(*) from public.order_items) = 1, 'cliente : voit les articles de sa commande');
do $$ begin
  update public.orders set total_cents = 1 where id = '40000000-0000-0000-0000-000000000001';
  raise exception 'ÉCHEC : la cliente a modifié le total';
exception when insufficient_privilege then raise notice 'OK : cliente : ne peut pas modifier le montant d''une commande';
end $$;
select public.request_return('40000000-0000-0000-0000-000000000001', 'Taille trop grande', '[]');
select pg_temp.ok((public.export_my_data()->'commandes'->0->>'number') like 'BN-%', 'RGPD : export de mes données');
reset role;

-- ===== Admin : annulation → stock restitué =====
select pg_temp.as_user('authenticated', '00000000-0000-0000-0000-00000000000a');
select pg_temp.ok((select count(*) from public.products) = 2, 'admin : voit aussi les produits non publiés');
select pg_temp.ok((select count(*) from public.newsletter_subscribers where email = 'test@example.com') = 1, 'admin : voit les abonnés (e-mail normalisé)');
select public.cancel_order('40000000-0000-0000-0000-000000000001', 'Test annulation');
select pg_temp.ok((select stock from public.product_variants where sku = 'RT-M-N') = 2, 'annulation : stock restitué (0 → 2)');
select public.adjust_stock('30000000-0000-0000-0000-000000000001', 3, 'Réassort');
select pg_temp.ok((select stock from public.product_variants where sku = 'RT-M-N') = 5, 'admin : réassort manuel tracé');
select pg_temp.ok((select count(*) from public.stock_movements) = 3, 'historique : 3 mouvements de stock');
select pg_temp.ok((select count(*) from public.admin_audit_log) > 0, 'journal des actions admin alimenté');
do $$ begin
  update public.profiles set role = 'customer' where id = '00000000-0000-0000-0000-00000000000a';
  raise exception 'ÉCHEC : l''admin s''est retiré ses droits';
exception when insufficient_privilege then raise notice 'OK : admin : ne peut pas changer son propre rôle (évite de perdre l''accès)';
end $$;
update public.profiles set role = 'staff' where id = '00000000-0000-0000-0000-00000000000c';
reset role;

-- ===== Staff : catalogue oui, réglages non =====
select pg_temp.as_user('authenticated', '00000000-0000-0000-0000-00000000000c');
update public.products set price_cents = 4500 where slug = 'robe-test';
update public.settings set value = '{}' where key = 'shop';
reset role;
select pg_temp.ok((select price_cents from public.products where slug = 'robe-test') = 4500, 'staff : peut modifier un prix');
select pg_temp.ok((select value->>'name' from public.settings where key = 'shop') = 'BELLA NOVA', 'staff : ne peut pas modifier les réglages généraux');

-- ===== Newsletter : désinscription =====
select set_config('test.token', (select unsubscribe_token::text from public.newsletter_subscribers limit 1), false);
select pg_temp.as_user('anon', null);
select public.newsletter_unsubscribe(current_setting('test.token')::uuid);
reset role;
select pg_temp.ok((select status from public.newsletter_subscribers) = 'unsubscribed', 'newsletter : désinscription par lien');

-- ===== RGPD : suppression de compte =====
select pg_temp.as_user('service_role', null);
select public.anonymize_user('00000000-0000-0000-0000-00000000000b');
reset role;
select pg_temp.ok(not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-00000000000b'), 'RGPD : profil supprimé');
select pg_temp.ok((select email from public.orders where id = '40000000-0000-0000-0000-000000000001') like 'supprime+%', 'RGPD : commande conservée mais anonymisée');

rollback;

-- ===== Contact et sous-catégories =====
begin;
select pg_temp.as_user('anon', null);
select pg_temp.ok(public.submit_contact('Test', 'c@test.local', '', 'Bonjour'), 'contact : message envoyé par un visiteur');
select public.submit_contact('Test', 'c@test.local', '', 'Bonjour 2');
select public.submit_contact('Test', 'c@test.local', '', 'Bonjour 3');
do $$ begin
  perform public.submit_contact('Test', 'c@test.local', '', 'Bonjour 4');
  raise exception 'ÉCHEC : 4e message accepté';
exception when sqlstate 'P0429' then raise notice 'OK : contact : limité à 3 messages par heure et par adresse';
end $$;
select pg_temp.ok((select count(*) from public.contact_messages) = 0, 'contact : un visiteur ne peut pas lire les messages');
select pg_temp.ok((select count(*) from public.categories where parent_id is not null) = 26, 'catalogue : 26 sous-catégories du menu');
reset role;
rollback;

-- ===== Paiement : prix recalculé côté serveur =====
begin;
select set_config('request.jwt.claims', '{}', true);
insert into public.brands (id, slug, name) values ('10000000-0000-0000-0000-000000000009', 'marque-paiement', 'Marque paiement');
insert into public.products (id, slug, brand_id, gender, name, price_cents, is_published)
values ('20000000-0000-0000-0000-000000000009', 'sac-test', '10000000-0000-0000-0000-000000000009', 'femme', 'Sac test', 4000, true),
       ('20000000-0000-0000-0000-000000000008', 'exemple', null, 'femme', 'Exemple', 1000, true);
update public.products set is_sample = true where id = '20000000-0000-0000-0000-000000000008';
insert into public.product_variants (id, product_id, sku, size, color_name, stock) values
  ('30000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000009', 'ST-U', 'Unique', 'Noir', 3),
  ('30000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000008', 'EX-U', 'Unique', 'Noir', 3);
insert into public.promotions (id, name, percent_off) values ('50000000-0000-0000-0000-000000000001', 'Soldes', 25);
insert into public.promotion_targets (promotion_id, product_id) values ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000009');
insert into public.discount_codes (code, kind, value, min_subtotal_cents) values ('BIENVENUE10', 'percent', 10, 0), ('GROS', 'amount', 1000, 50000);

do $$ begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  perform public.checkout_quote('{"items":[{"variant_id":"30000000-0000-0000-0000-000000000009","quantity":1}]}');
  raise exception 'ÉCHEC : un visiteur appelle le calcul de commande directement';
exception when insufficient_privilege then raise notice 'OK : paiement : calcul réservé au serveur';
end $$;

select pg_temp.as_user('service_role', null);
create temp table q as select public.checkout_quote(jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('variant_id','30000000-0000-0000-0000-000000000009','quantity',2)),
  'country','FR','code','bienvenue10')) as r;
select pg_temp.ok((select (r->>'subtotal_cents')::int from q) = 6000, 'paiement : promotion appliquée au prix (2 × 30 €)');
select pg_temp.ok((select (r->>'discount_cents')::int from q) = 600, 'paiement : code promo de 10 %');
select pg_temp.ok((select (r->>'shipping_cents')::int from q) = 0, 'paiement : livraison offerte dès 60 €');
select pg_temp.ok((select (r->>'total_cents')::int from q) = 5400, 'paiement : total calculé par le serveur');
select pg_temp.ok((select r->>'order_id' from q) is null, 'paiement : simple calcul, aucune commande créée');
select pg_temp.ok((select (public.checkout_quote('{"items":[{"variant_id":"30000000-0000-0000-0000-000000000009","quantity":1}],"code":"GROS"}')->'code'->>'ok')::boolean) = false, 'paiement : minimum d’achat du code respecté');
select pg_temp.ok((select (public.checkout_quote('{"items":[{"variant_id":"30000000-0000-0000-0000-000000000009","quantity":1}]}')->>'shipping_cents')::int) = 490, 'paiement : frais de port sous le seuil');
do $$ begin
  perform public.checkout_quote('{"items":[{"variant_id":"30000000-0000-0000-0000-000000000009","quantity":4}]}');
  raise exception 'ÉCHEC : quantité supérieure au stock acceptée';
exception when sqlstate 'P0409' then raise notice 'OK : paiement : stock vérifié avant le paiement';
end $$;
do $$ begin
  perform public.checkout_quote('{"items":[{"variant_id":"30000000-0000-0000-0000-000000000008","quantity":1}]}');
  raise exception 'ÉCHEC : article d''exemple vendable';
exception when sqlstate 'P0409' then raise notice 'OK : paiement : les articles d’exemple ne sont jamais vendus';
end $$;
create temp table c as select public.checkout_quote(jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('variant_id','30000000-0000-0000-0000-000000000009','quantity',2)),
  'email','Client@Test.local','code','BIENVENUE10',
  'shipping_address', jsonb_build_object('full_name','Client Test','line1','1 rue Test','postal_code','75001','city','Paris','country','FR')), true) as r;
reset role;
select pg_temp.ok((select total_cents from public.orders where id = (select (r->>'order_id')::uuid from c)) = 5400
  and (select status from public.orders where id = (select (r->>'order_id')::uuid from c)) = 'pending_payment', 'paiement : commande créée en attente de paiement');
select pg_temp.ok((select stock from public.product_variants where id = '30000000-0000-0000-0000-000000000009') = 3, 'paiement : stock inchangé tant que le paiement n’est pas confirmé');
select pg_temp.as_user('service_role', null);
select public.confirm_order_payment((select (r->>'order_id')::uuid from c), 'pi_test_1');
select public.confirm_order_payment((select (r->>'order_id')::uuid from c), 'pi_test_1');
reset role;
select pg_temp.ok((select stock from public.product_variants where id = '30000000-0000-0000-0000-000000000009') = 1, 'paiement : stock retiré une seule fois même si Stripe renvoie l’événement');
select pg_temp.ok((select uses_count from public.discount_codes where code = 'BIENVENUE10') = 1, 'paiement : utilisation du code comptée');
select pg_temp.as_user('service_role', null);
select pg_temp.ok((public.checkout_quote('{"items":[{"variant_id":"30000000-0000-0000-0000-000000000009","quantity":1}],"email":"client@test.local","code":"BIENVENUE10"}')->'code'->>'ok')::boolean = false, 'paiement : code à usage unique par cliente');
select public.record_refund('pi_test_1', 2000, 're_1', 2000, 'succeeded');
select public.record_refund('pi_test_1', 2000, 're_1', 2000, 'succeeded');
reset role;
select pg_temp.ok((select refunded_cents from public.orders where stripe_payment_intent_id = 'pi_test_1') = 2000
  and (select status from public.orders where stripe_payment_intent_id = 'pi_test_1') = 'partially_refunded'
  and (select count(*) from public.refunds) = 1, 'remboursement : enregistré une seule fois, statut « remboursée en partie »');
rollback;
\echo 'Tous les tests sont passés.'
