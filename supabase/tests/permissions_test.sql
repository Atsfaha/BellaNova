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
\echo 'Tous les tests sont passés.'
