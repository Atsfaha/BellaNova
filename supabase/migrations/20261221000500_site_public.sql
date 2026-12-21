-- =====================================================================
-- BELLA NOVA · Mise à jour 1 · Branchement du site public
--  · sous-catégories reprenant le menu actuel du site
--  · envoi du formulaire de contact (avec limitation anti-abus)
-- =====================================================================

-- Sous-catégories (le menu du site s'appuie sur ces noms)
insert into public.categories (slug, name, name_en, sort_order) values
  ('pret-a-porter','Prêt-à-porter','Ready-to-wear',1), ('chaussures','Chaussures','Shoes',2),
  ('sacs','Sacs','Bags',3), ('accessoires','Accessoires','Accessories',4)
on conflict (slug) do nothing;
insert into public.categories (parent_id, slug, name, name_en, sort_order)
select p.id, p.slug || '-' || s.slug, s.name, s.name_en, s.ord
from (values
  ('pret-a-porter','robes','Robes','Dresses',1),
  ('pret-a-porter','tops-et-chemises','Tops et chemises','Tops & shirts',2),
  ('pret-a-porter','pantalons-et-jeans','Pantalons et jeans','Trousers & jeans',3),
  ('pret-a-porter','jupes','Jupes','Skirts',4),
  ('pret-a-porter','vestes-et-manteaux','Vestes et manteaux','Jackets & coats',5),
  ('pret-a-porter','t-shirts-et-polos','T-shirts et polos','T-shirts & polos',6),
  ('pret-a-porter','chemises','Chemises','Shirts',7),
  ('pret-a-porter','pulls-et-sweats','Pulls et sweats','Knitwear & sweatshirts',8),
  ('pret-a-porter','fille','Fille','Girls',9),
  ('pret-a-porter','garcon','Garçon','Boys',10),
  ('chaussures','escarpins','Escarpins','Pumps',1),
  ('chaussures','bottes-et-bottines','Bottes et bottines','Boots',2),
  ('chaussures','baskets','Baskets','Trainers',3),
  ('chaussures','sandales','Sandales','Sandals',4),
  ('chaussures','mocassins','Mocassins','Loafers',5),
  ('sacs','sacs-a-main','Sacs à main','Handbags',1),
  ('sacs','sacs-bandouliere','Sacs bandoulière','Crossbody bags',2),
  ('sacs','sacs-a-dos','Sacs à dos','Backpacks',3),
  ('sacs','portefeuilles','Portefeuilles','Wallets',4),
  ('sacs','pochettes','Pochettes','Clutches',5),
  ('sacs','cabas','Cabas','Totes',6),
  ('accessoires','bijoux','Bijoux','Jewellery',1),
  ('accessoires','lunettes','Lunettes','Sunglasses',2),
  ('accessoires','ceintures','Ceintures','Belts',3),
  ('accessoires','carres-et-foulards','Carrés et foulards','Scarves',4),
  ('accessoires','chapeaux-et-casquettes','Chapeaux et casquettes','Hats & caps',5)
) as s(parent, slug, name, name_en, ord)
join public.categories p on p.slug = s.parent
on conflict (slug) do nothing;

-- Formulaire de contact : 3 messages par adresse et par heure, 30 par heure au total
create or replace function public.submit_contact(p_name text, p_email text, p_order text, p_message text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email));
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(e) > 200 then raise exception 'Adresse e-mail invalide'; end if;
  if coalesce(trim(p_name),'') = '' or coalesce(trim(p_message),'') = '' then raise exception 'Champs obligatoires manquants'; end if;
  if not public.hit_rate_limit('contact:' || e, 3, 3600) or not public.hit_rate_limit('contact:*', 30, 3600) then
    raise exception 'Trop de messages envoyés. Merci de réessayer plus tard.' using errcode = 'P0429';
  end if;
  insert into public.contact_messages(name, email, order_number, message)
  values (left(trim(p_name),120), e, nullif(left(trim(p_order),40),''), left(trim(p_message),5000));
  return true;
end $$;
revoke execute on function public.submit_contact(text,text,text,text) from public;
grant execute on function public.submit_contact(text,text,text,text) to anon, authenticated;

-- Newsletter : même limitation contre les inscriptions en masse
create or replace function public.newsletter_subscribe(p_email text, p_consent_text text, p_locale text default 'fr', p_source text default 'footer')
returns boolean
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email));
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(e) > 200 then
    raise exception 'Adresse e-mail invalide';
  end if;
  if coalesce(trim(p_consent_text), '') = '' then raise exception 'Consentement requis'; end if;
  if not public.hit_rate_limit('newsletter:*', 200, 3600) then
    raise exception 'Trop de demandes. Merci de réessayer plus tard.' using errcode = 'P0429';
  end if;
  insert into public.newsletter_subscribers(email, locale, source, consent_text)
  values (e, case when p_locale = 'en' then 'en' else 'fr' end, left(p_source, 40), left(p_consent_text, 500))
  on conflict (email) do update set status = 'subscribed', consent_text = excluded.consent_text,
     consent_at = now(), unsubscribed_at = null;
  return true;
end $$;

-- Le client peut demander la suppression de son compte : la suppression effective
-- (compte de connexion compris) est faite par la fonction serveur delete-account.
