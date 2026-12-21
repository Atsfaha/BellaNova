-- BELLA NOVA · installation complète (généré à partir de supabase/migrations + seed.sql)
-- À coller tel quel dans Supabase › SQL Editor, puis cliquer sur Run. Pour une base neuve uniquement.

-- ===== supabase/migrations/20261221000100_schema.sql =====
-- =====================================================================
-- BELLA NOVA · 1/4 · Tables et relations
-- Montants en centimes d'euro (entiers) pour éviter les erreurs d'arrondi.
-- Les colonnes *_en contiennent la traduction anglaise (facultative).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Utilitaires ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- Clients ----------
create table public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  email             text,
  first_name        text check (char_length(first_name) <= 80),
  last_name         text check (char_length(last_name) <= 80),
  phone             text check (char_length(phone) <= 30),
  role              text not null default 'customer' check (role in ('customer','staff','admin')),
  preferred_locale  text not null default 'fr' check (preferred_locale in ('fr','en')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
comment on column public.profiles.role is 'customer : client · staff : gestion catalogue et commandes · admin : tout, y compris rôles et réglages';

create table public.addresses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  kind         text not null check (kind in ('shipping','billing')),
  full_name    text not null check (char_length(full_name) between 1 and 120),
  line1        text not null check (char_length(line1) between 1 and 200),
  line2        text check (char_length(line2) <= 200),
  postal_code  text not null check (char_length(postal_code) between 2 and 12),
  city         text not null check (char_length(city) between 1 and 100),
  country      text not null default 'FR' check (country ~ '^[A-Z]{2}$'),
  phone        text check (char_length(phone) <= 30),
  is_default   boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index on public.addresses(user_id);

-- ---------- Catalogue ----------
create table public.brands (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name           text not null,
  description    text,
  description_en text,
  is_published   boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.categories (
  id             uuid primary key default gen_random_uuid(),
  parent_id      uuid references public.categories(id) on delete restrict,
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name           text not null,
  name_en        text,
  description    text,
  description_en text,
  is_published   boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index on public.categories(parent_id);

create table public.collections (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name           text not null,
  name_en        text,
  description    text,
  description_en text,
  is_published   boolean not null default false,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.products (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  brand_id         uuid references public.brands(id) on delete restrict,
  category_id      uuid references public.categories(id) on delete restrict,
  gender           text not null check (gender in ('femme','homme','enfant','mixte')),
  name             text not null check (char_length(name) between 1 and 160),
  name_en          text,
  description      text,
  description_en   text,
  composition      text,
  composition_en   text,
  condition        text not null default 'Neuf avec étiquette',
  condition_en     text,
  price_cents      int not null check (price_cents >= 0),
  compare_at_cents int check (compare_at_cents is null or compare_at_cents > price_cents),
  is_new           boolean not null default false,
  is_published     boolean not null default false,
  is_sample        boolean not null default false,
  sort_order       int not null default 0,
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  search           tsvector generated always as (
                     to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(name_en,'') || ' ' || coalesce(description,''))
                   ) stored
);
comment on column public.products.is_sample is 'Article d''exemple (aperçu) : jamais présenté comme réel, supprimable en un clic';
create index on public.products(brand_id);
create index on public.products(category_id);
create index on public.products(gender);
create index products_published_idx on public.products(is_published, sort_order);
create index products_search_idx on public.products using gin(search);

create table public.product_collections (
  product_id    uuid references public.products(id) on delete cascade,
  collection_id uuid references public.collections(id) on delete cascade,
  sort_order    int not null default 0,
  primary key (product_id, collection_id)
);
create index on public.product_collections(collection_id);

create table public.product_variants (
  id             uuid primary key default gen_random_uuid(),
  product_id     uuid not null references public.products(id) on delete cascade,
  sku            text not null unique check (char_length(sku) between 1 and 64),
  size           text not null check (char_length(size) between 1 and 20),
  color_name     text not null,
  color_name_en  text,
  color_hex      text check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  price_cents    int check (price_cents >= 0),   -- vide = prix du produit
  stock          int not null default 0 check (stock >= 0),
  is_active      boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (product_id, size, color_name)
);
create index on public.product_variants(product_id);

create table public.product_images (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references public.products(id) on delete cascade,
  color_name       text,            -- vide = toutes les couleurs
  storage_path     text not null,   -- chemin dans le bucket « product-images »
  alt              text,
  alt_en           text,
  is_illustrative  boolean not null default false,   -- « Photo d'illustration »
  sort_order       int not null default 0,
  created_at       timestamptz not null default now()
);
create index on public.product_images(product_id, sort_order);

create table public.stock_movements (
  id          bigint generated always as identity primary key,
  variant_id  uuid not null references public.product_variants(id) on delete cascade,
  delta       int not null,
  reason      text not null check (reason in ('order','cancel','return','manual','initial')),
  order_id    uuid,
  note        text,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index on public.stock_movements(variant_id, created_at desc);

-- ---------- Promotions ----------
create table public.promotions (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  percent_off   int not null check (percent_off between 1 and 90),
  starts_at     timestamptz not null default now(),
  ends_at       timestamptz,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create table public.promotion_targets (
  id             uuid primary key default gen_random_uuid(),
  promotion_id   uuid not null references public.promotions(id) on delete cascade,
  product_id     uuid references public.products(id) on delete cascade,
  category_id    uuid references public.categories(id) on delete cascade,
  brand_id       uuid references public.brands(id) on delete cascade,
  collection_id  uuid references public.collections(id) on delete cascade,
  check (num_nonnulls(product_id, category_id, brand_id, collection_id) = 1)
);
create index on public.promotion_targets(promotion_id);

create table public.discount_codes (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,32}$'),
  kind                text not null check (kind in ('percent','amount','free_shipping')),
  value               int not null default 0 check (value >= 0),   -- % ou centimes
  min_subtotal_cents  int not null default 0 check (min_subtotal_cents >= 0),
  starts_at           timestamptz not null default now(),
  ends_at             timestamptz,
  max_uses            int check (max_uses > 0),
  uses_count          int not null default 0,
  once_per_customer   boolean not null default true,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (kind <> 'percent' or value between 1 and 90)
);

-- ---------- Livraison ----------
create table public.shipping_carriers (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null,
  tracking_url_template  text,   -- ex. https://…/suivi?num={tracking}
  is_active              boolean not null default true,
  sort_order             int not null default 0,
  created_at             timestamptz not null default now()
);
create table public.shipping_zones (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  countries  text[] not null check (array_length(countries,1) > 0),
  created_at timestamptz not null default now()
);
create table public.shipping_rates (
  id               uuid primary key default gen_random_uuid(),
  carrier_id       uuid references public.shipping_carriers(id) on delete set null,
  zone_id          uuid not null references public.shipping_zones(id) on delete cascade,
  method           text not null check (method in ('relay','home')),
  name             text not null,
  name_en          text,
  price_cents      int not null check (price_cents >= 0),
  free_over_cents  int check (free_over_cents >= 0),   -- vide = jamais offerte
  min_days         int,
  max_days         int,
  is_active        boolean not null default true,
  sort_order       int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ---------- Commandes ----------
create sequence public.order_number_seq start 1001;

create table public.orders (
  id                          uuid primary key default gen_random_uuid(),
  number                      text not null unique default ('BN-' || nextval('public.order_number_seq')),
  user_id                     uuid references public.profiles(id) on delete set null,
  email                       text not null,
  status                      text not null default 'pending_payment' check (status in
                                ('pending_payment','paid','preparing','shipped','delivered','cancelled','refunded','partially_refunded')),
  locale                      text not null default 'fr',
  currency                    text not null default 'EUR',
  subtotal_cents              int not null check (subtotal_cents >= 0),
  discount_cents              int not null default 0 check (discount_cents >= 0),
  shipping_cents              int not null default 0 check (shipping_cents >= 0),
  tax_cents                   int not null default 0 check (tax_cents >= 0),   -- TVA incluse dans les prix (information)
  total_cents                 int not null check (total_cents >= 0),
  refunded_cents              int not null default 0 check (refunded_cents >= 0),
  discount_code_id            uuid references public.discount_codes(id) on delete set null,
  discount_code               text,
  shipping_rate_id            uuid references public.shipping_rates(id) on delete set null,
  shipping_method             text check (shipping_method in ('relay','home')),
  shipping_name               text,
  relay_point                 jsonb,
  shipping_address            jsonb,
  billing_address             jsonb,
  customer_note               text check (char_length(customer_note) <= 1000),
  stripe_checkout_session_id  text unique,
  stripe_payment_intent_id    text unique,
  stock_applied               boolean not null default false,
  stock_conflict              boolean not null default false,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  paid_at                     timestamptz,
  cancelled_at                timestamptz,
  check (total_cents = subtotal_cents - discount_cents + shipping_cents)
);
comment on column public.orders.stock_conflict is 'Payée mais stock insuffisant au moment de la confirmation : à traiter (remboursement)';
create index on public.orders(user_id, created_at desc);
create index on public.orders(status, created_at desc);

create table public.order_items (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders(id) on delete cascade,
  product_id        uuid references public.products(id) on delete set null,
  variant_id        uuid references public.product_variants(id) on delete set null,
  product_name      text not null,
  brand_name        text,
  sku               text,
  size              text,
  color_name        text,
  unit_price_cents  int not null check (unit_price_cents >= 0),
  quantity          int not null check (quantity between 1 and 20),
  total_cents       int generated always as (unit_price_cents * quantity) stored
);
create index on public.order_items(order_id);

create table public.order_events (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders(id) on delete cascade,
  status      text not null,
  note        text,
  notify      boolean not null default false,  -- e-mail envoyé au client
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index on public.order_events(order_id, created_at);

create table public.shipments (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders(id) on delete cascade,
  carrier_id       uuid references public.shipping_carriers(id) on delete set null,
  tracking_number  text,
  tracking_url     text,
  status           text not null default 'label_created' check (status in ('label_created','in_transit','ready_for_pickup','delivered','returned')),
  shipped_at       timestamptz,
  delivered_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on public.shipments(order_id);

create table public.returns (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  user_id      uuid references public.profiles(id) on delete set null,
  status       text not null default 'requested' check (status in ('requested','approved','received','refunded','rejected')),
  reason       text check (char_length(reason) <= 1000),
  items        jsonb not null default '[]',   -- [{order_item_id, quantity}]
  admin_note   text,
  restock      boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index on public.returns(order_id);

create table public.refunds (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders(id) on delete cascade,
  return_id         uuid references public.returns(id) on delete set null,
  amount_cents      int not null check (amount_cents > 0),
  reason            text,
  status            text not null default 'pending' check (status in ('pending','succeeded','failed')),
  stripe_refund_id  text unique,
  created_by        uuid references public.profiles(id) on delete set null,
  created_at        timestamptz not null default now()
);
create index on public.refunds(order_id);

-- Événements Stripe déjà traités (évite de traiter deux fois le même webhook)
create table public.stripe_events (
  id           text primary key,
  type         text not null,
  received_at  timestamptz not null default now()
);

-- ---------- Espace client ----------
create table public.favorites (
  user_id     uuid references public.profiles(id) on delete cascade,
  product_id  uuid references public.products(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, product_id)
);
create table public.carts (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  items       jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 50),
  updated_at  timestamptz not null default now()
);

-- ---------- Newsletter et contact ----------
create table public.newsletter_subscribers (
  id                 uuid primary key default gen_random_uuid(),
  email              text not null unique check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  locale             text not null default 'fr',
  status             text not null default 'subscribed' check (status in ('pending','subscribed','unsubscribed')),
  source             text,
  consent_text       text not null,
  consent_at         timestamptz not null default now(),
  unsubscribe_token  uuid not null unique default gen_random_uuid(),
  unsubscribed_at    timestamptz,
  created_at         timestamptz not null default now()
);

create table public.contact_messages (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 120),
  email         text not null check (char_length(email) <= 200),
  order_number  text check (char_length(order_number) <= 40),
  message       text not null check (char_length(message) between 1 and 5000),
  is_handled    boolean not null default false,
  created_at    timestamptz not null default now()
);

-- ---------- Contenus du site ----------
create table public.pages (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title         text not null,
  title_en      text,
  body          text not null default '',   -- HTML simple, nettoyé à l'affichage
  body_en       text,
  footer_group  text check (footer_group in ('services','maison','legal')),
  is_published  boolean not null default false,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create table public.faq_items (
  id            uuid primary key default gen_random_uuid(),
  question      text not null,
  question_en   text,
  answer        text not null,
  answer_en     text,
  is_published  boolean not null default true,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create table public.menu_items (
  id            uuid primary key default gen_random_uuid(),
  location      text not null check (location in ('header','footer_services','footer_maison','footer_legal')),
  parent_id     uuid references public.menu_items(id) on delete cascade,
  label         text not null,
  label_en      text,
  url           text not null check (url ~ '^(#|/|https://)'),
  is_published  boolean not null default true,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create table public.banners (
  id               uuid primary key default gen_random_uuid(),
  placement        text not null check (placement in ('hero','panel','ticker','announcement')),
  title            text,
  title_en         text,
  subtitle         text,
  subtitle_en      text,
  cta_label        text,
  cta_label_en     text,
  cta_url          text check (cta_url is null or cta_url ~ '^(#|/|https://)'),
  image_path       text,
  is_illustrative  boolean not null default false,
  starts_at        timestamptz,
  ends_at          timestamptz,
  is_published     boolean not null default false,
  sort_order       int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
-- Textes de l'interface (boutons, titres…) : clé → français / anglais
create table public.site_texts (
  key         text primary key check (key ~ '^[a-z0-9_.-]+$'),
  fr          text not null,
  en          text,
  updated_at  timestamptz not null default now()
);
-- Réglages : coordonnées, informations légales, livraison, taxes…
create table public.settings (
  key         text primary key,
  value       jsonb not null,
  is_public   boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- ---------- Sécurité ----------
create table public.admin_audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  action      text not null,
  table_name  text not null,
  record_id   text,
  changes     jsonb,
  created_at  timestamptz not null default now()
);
create index on public.admin_audit_log(created_at desc);

create table public.rate_limits (
  key           text not null,
  window_start  timestamptz not null,
  hits          int not null default 0,
  primary key (key, window_start)
);

-- ---------- Mises à jour automatiques de updated_at ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','addresses','brands','categories','collections','products','product_variants',
    'promotions','discount_codes','shipping_rates','orders','shipments','returns','pages','faq_items','menu_items',
    'banners','site_texts','settings','carts']
  loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ===== supabase/migrations/20261221000200_functions.sql =====
-- =====================================================================
-- BELLA NOVA · 2/4 · Fonctions serveur
-- Les opérations sensibles (stock, commandes, rôles) passent par ces
-- fonctions : le navigateur ne peut jamais modifier un prix ou un stock.
-- =====================================================================

-- ---------- Rôles ----------
create or replace function public.current_role_name() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'anon')
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_role_name() = 'admin'
$$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_role_name() in ('staff','admin')
$$;

-- ---------- Profil créé automatiquement à l'inscription ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, first_name, last_name)
  values (new.id, new.email,
          left(new.raw_user_meta_data->>'first_name', 80),
          left(new.raw_user_meta_data->>'last_name', 80))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Un client ne peut pas changer son propre rôle ; seul un admin le peut.
create or replace function public.protect_profile_role() returns trigger
language plpgsql as $$   -- volontairement sans security definer : current_user = appelant
begin
  if new.role is distinct from old.role and current_user in ('anon','authenticated') then
    if not public.is_admin() then
      raise exception 'Modification du rôle non autorisée' using errcode = '42501';
    end if;
    if old.id = auth.uid() then
      raise exception 'Un administrateur ne peut pas changer son propre rôle' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger protect_profile_role before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------- Une seule adresse par défaut par type ----------
create or replace function public.single_default_address() returns trigger
language plpgsql as $$
begin
  if new.is_default then
    update public.addresses set is_default = false
    where user_id = new.user_id and kind = new.kind and id <> new.id and is_default;
  end if;
  return new;
end $$;
create trigger single_default_address after insert or update of is_default on public.addresses
  for each row execute function public.single_default_address();

-- ---------- Prix réel d'une variante (promotions en cours comprises) ----------
create or replace function public.variant_price_cents(p_variant uuid) returns int
language sql stable security definer set search_path = public as $$
  select round(coalesce(v.price_cents, p.price_cents)
               * (100 - coalesce(max(pr.percent_off), 0)) / 100.0)::int
  from public.product_variants v
  join public.products p on p.id = v.product_id
  left join public.promotion_targets t on
        t.product_id = p.id or t.category_id = p.category_id or t.brand_id = p.brand_id
     or t.collection_id in (select collection_id from public.product_collections pc where pc.product_id = p.id)
  left join public.promotions pr on pr.id = t.promotion_id and pr.is_active
        and pr.starts_at <= now() and (pr.ends_at is null or pr.ends_at > now())
  where v.id = p_variant
  group by v.price_cents, p.price_cents
$$;

-- ---------- Stock : confirmation de paiement ----------
-- Appelée par le webhook Stripe (clé serveur uniquement). Idempotente.
create or replace function public.confirm_order_payment(p_order uuid, p_payment_intent text)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  it record;
  conflict boolean := false;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Commande introuvable'; end if;
  if o.stock_applied then return o; end if;             -- déjà traitée
  if o.status not in ('pending_payment') then return o; end if;

  -- verrouille les variantes dans un ordre stable (évite les interblocages)
  for it in
    select oi.variant_id, sum(oi.quantity)::int as qty
    from public.order_items oi where oi.order_id = p_order and oi.variant_id is not null
    group by oi.variant_id order by oi.variant_id
  loop
    perform 1 from public.product_variants where id = it.variant_id for update;
    update public.product_variants set stock = stock - it.qty
      where id = it.variant_id and stock >= it.qty;
    if found then
      insert into public.stock_movements(variant_id, delta, reason, order_id)
      values (it.variant_id, -it.qty, 'order', p_order);
    else
      conflict := true;
    end if;
  end loop;

  update public.orders set status = 'paid', paid_at = now(), stock_applied = true,
         stock_conflict = conflict, stripe_payment_intent_id = coalesce(p_payment_intent, stripe_payment_intent_id)
   where id = p_order returning * into o;

  if o.discount_code_id is not null then
    update public.discount_codes set uses_count = uses_count + 1 where id = o.discount_code_id;
  end if;
  insert into public.order_events(order_id, status, note, notify)
  values (p_order, 'paid', case when conflict then 'Stock insuffisant pour au moins un article : à rembourser' end, true);
  return o;
end $$;

-- ---------- Stock : annulation ----------
create or replace function public.cancel_order(p_order uuid, p_note text default null)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  m record;
begin
  if not (public.is_staff() or coalesce(auth.role(),'') = 'service_role') then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Commande introuvable'; end if;
  if o.status in ('cancelled','shipped','delivered','refunded') then
    raise exception 'Cette commande ne peut plus être annulée (statut : %)', o.status;
  end if;
  if o.stock_applied then
    -- remet en stock exactement ce qui a été retiré pour cette commande
    for m in select variant_id, -sum(delta)::int as qty from public.stock_movements
             where order_id = p_order group by variant_id having sum(delta) < 0 order by variant_id
    loop
      update public.product_variants set stock = stock + m.qty where id = m.variant_id;
      insert into public.stock_movements(variant_id, delta, reason, order_id, created_by)
      values (m.variant_id, m.qty, 'cancel', p_order, auth.uid());
    end loop;
  end if;
  update public.orders set status = 'cancelled', cancelled_at = now(), stock_applied = false
   where id = p_order returning * into o;
  insert into public.order_events(order_id, status, note, notify, created_by)
  values (p_order, 'cancelled', p_note, true, auth.uid());
  return o;
end $$;

-- ---------- Stock : ajustement manuel (back-office) ----------
create or replace function public.adjust_stock(p_variant uuid, p_delta int, p_note text default null)
returns int
language plpgsql security definer set search_path = public as $$
declare new_stock int;
begin
  if not public.is_staff() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  update public.product_variants set stock = stock + p_delta
   where id = p_variant and stock + p_delta >= 0 returning stock into new_stock;
  if not found then raise exception 'Stock insuffisant ou variante introuvable'; end if;
  insert into public.stock_movements(variant_id, delta, reason, note, created_by)
  values (p_variant, p_delta, 'manual', p_note, auth.uid());
  return new_stock;
end $$;

-- ---------- Statut de commande (back-office) ----------
create or replace function public.set_order_status(p_order uuid, p_status text, p_note text default null, p_notify boolean default true)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if not public.is_staff() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if p_status not in ('preparing','shipped','delivered') then
    raise exception 'Statut non autorisé ici (annulation et remboursement ont leurs propres actions)';
  end if;
  update public.orders set status = p_status
   where id = p_order and status in ('paid','preparing','shipped','delivered') returning * into o;
  if not found then raise exception 'Commande introuvable ou non payée'; end if;
  insert into public.order_events(order_id, status, note, notify, created_by)
  values (p_order, p_status, p_note, p_notify, auth.uid());
  return o;
end $$;

-- ---------- Rétractation par le client (14 jours) ----------
create or replace function public.request_return(p_order uuid, p_reason text, p_items jsonb)
returns public.returns
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  r public.returns;
begin
  select * into o from public.orders where id = p_order and user_id = auth.uid();
  if not found then raise exception 'Commande introuvable'; end if;
  if o.status not in ('paid','preparing','shipped','delivered') then
    raise exception 'Cette commande ne peut pas faire l''objet d''un retour';
  end if;
  if o.paid_at < now() - interval '30 days' then   -- 14 j après réception, avec marge de livraison
    raise exception 'Le délai de rétractation est dépassé';
  end if;
  if jsonb_typeof(p_items) <> 'array' then raise exception 'Articles invalides'; end if;
  insert into public.returns(order_id, user_id, reason, items)
  values (p_order, auth.uid(), left(p_reason, 1000), p_items) returning * into r;
  return r;
end $$;

-- ---------- Newsletter ----------
create or replace function public.newsletter_subscribe(p_email text, p_consent_text text, p_locale text default 'fr', p_source text default 'footer')
returns boolean
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email));
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(e) > 200 then
    raise exception 'Adresse e-mail invalide';
  end if;
  if coalesce(trim(p_consent_text), '') = '' then raise exception 'Consentement requis'; end if;
  insert into public.newsletter_subscribers(email, locale, source, consent_text)
  values (e, case when p_locale = 'en' then 'en' else 'fr' end, left(p_source, 40), left(p_consent_text, 500))
  on conflict (email) do update set status = 'subscribed', consent_text = excluded.consent_text,
     consent_at = now(), unsubscribed_at = null;
  return true;   -- même réponse que l'adresse soit connue ou non
end $$;

create or replace function public.newsletter_unsubscribe(p_token uuid) returns boolean
language sql security definer set search_path = public as $$
  with u as (
    update public.newsletter_subscribers set status = 'unsubscribed', unsubscribed_at = now()
    where unsubscribe_token = p_token and status <> 'unsubscribed' returning 1)
  select true
$$;

-- ---------- RGPD : export des données du client connecté ----------
create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'profil',     (select to_jsonb(p) - 'role' from public.profiles p where id = auth.uid()),
    'adresses',   coalesce((select jsonb_agg(to_jsonb(a) - 'user_id') from public.addresses a where user_id = auth.uid()), '[]'),
    'favoris',    coalesce((select jsonb_agg(product_id) from public.favorites where user_id = auth.uid()), '[]'),
    'commandes',  coalesce((select jsonb_agg(to_jsonb(o) - 'stripe_checkout_session_id' - 'stripe_payment_intent_id'
                    || jsonb_build_object('articles', (select jsonb_agg(to_jsonb(i)) from public.order_items i where i.order_id = o.id)))
                    from public.orders o where user_id = auth.uid()), '[]'),
    'newsletter', (select jsonb_build_object('statut', status, 'consentement', consent_text, 'date', consent_at)
                    from public.newsletter_subscribers where email = (select lower(email) from public.profiles where id = auth.uid())),
    'exporte_le', now())
$$;

-- RGPD : anonymisation avant suppression du compte (appelée par le serveur).
-- Les commandes sont conservées 10 ans (obligation comptable) mais détachées du client.
create or replace function public.anonymize_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (coalesce(auth.role(),'') = 'service_role' or auth.uid() = p_user) then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  update public.orders set user_id = null, email = 'supprime+' || left(id::text, 8) || '@invalid',
         shipping_address = case when shipping_address is null then null else jsonb_build_object('country', shipping_address->>'country', 'postal_code', shipping_address->>'postal_code') end,
         billing_address = null, customer_note = null
   where user_id = p_user;
  delete from public.newsletter_subscribers
   where email = (select lower(email) from public.profiles where id = p_user);
  delete from public.profiles where id = p_user;   -- adresses, favoris, panier supprimés en cascade
end $$;

-- ---------- Limitation des requêtes (utilisée par les fonctions Netlify) ----------
create or replace function public.hit_rate_limit(p_key text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n int;
begin
  insert into public.rate_limits(key, window_start, hits) values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = rate_limits.hits + 1
  returning hits into n;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return n <= p_max;   -- false = trop de requêtes
end $$;

-- ---------- Journal des actions du back-office ----------
create or replace function public.audit_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_staff() then
    insert into public.admin_audit_log(actor_id, action, table_name, record_id, changes)
    values (auth.uid(), lower(tg_op), tg_table_name,
            coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id',
                     (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'key'),
            case when tg_op = 'UPDATE' then jsonb_build_object('avant', to_jsonb(old), 'apres', to_jsonb(new))
                 when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end);
  end if;
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['profiles','brands','categories','collections','products','product_variants','product_images',
    'promotions','discount_codes','shipping_carriers','shipping_zones','shipping_rates','orders','shipments','returns','refunds',
    'pages','faq_items','menu_items','banners','site_texts','settings','newsletter_subscribers']
  loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I for each row execute function public.audit_change()', t);
  end loop;
end $$;

-- ===== supabase/migrations/20261221000300_security.sql =====
-- =====================================================================
-- BELLA NOVA · 3/4 · Règles de sécurité (Row Level Security)
-- Principe : tout est fermé par défaut, puis ouvert au strict nécessaire.
--  · visiteurs (anon)        : lecture du catalogue et des contenus publiés
--  · clients (authenticated) : + leurs propres profil, adresses, favoris, panier, commandes
--  · staff / admin           : gestion via le back-office
--  · serveur (service_role)  : paiements et webhooks (contourne RLS, jamais exposé au navigateur)
-- =====================================================================

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------- Catalogue et contenus : lecture publique de ce qui est publié ----------
create policy "lecture publique" on public.brands       for select using (is_published or public.is_staff());
create policy "lecture publique" on public.categories   for select using (is_published or public.is_staff());
create policy "lecture publique" on public.collections  for select using (is_published or public.is_staff());
create policy "lecture publique" on public.products     for select using (is_published or public.is_staff());
create policy "lecture publique" on public.product_variants for select using (
  public.is_staff() or (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_published)));
create policy "lecture publique" on public.product_images for select using (
  public.is_staff() or exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy "lecture publique" on public.product_collections for select using (
  public.is_staff() or exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy "lecture publique" on public.promotions   for select using (
  public.is_staff() or (is_active and starts_at <= now() and (ends_at is null or ends_at > now())));
create policy "lecture publique" on public.promotion_targets for select using (true);
create policy "lecture publique" on public.shipping_carriers for select using (is_active or public.is_staff());
create policy "lecture publique" on public.shipping_zones    for select using (true);
create policy "lecture publique" on public.shipping_rates    for select using (is_active or public.is_staff());
create policy "lecture publique" on public.pages      for select using (is_published or public.is_staff());
create policy "lecture publique" on public.faq_items  for select using (is_published or public.is_staff());
create policy "lecture publique" on public.menu_items for select using (is_published or public.is_staff());
create policy "lecture publique" on public.banners    for select using (
  public.is_staff() or (is_published and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())));
create policy "lecture publique" on public.site_texts for select using (true);
create policy "lecture publique" on public.settings   for select using (is_public or public.is_admin());

-- Écriture du catalogue et des contenus : staff (catalogue) ou admin (réglages)
do $$
declare t text;
begin
  foreach t in array array['brands','categories','collections','products','product_variants','product_images',
    'product_collections','promotions','promotion_targets','discount_codes','shipping_carriers','shipping_zones',
    'shipping_rates','pages','faq_items','menu_items','banners','site_texts']
  loop
    execute format('create policy "gestion staff" on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;
create policy "gestion admin" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Les variantes ne changent de stock que via adjust_stock / commandes (historique garanti)
revoke update on public.product_variants from anon, authenticated;
grant update (sku, size, color_name, color_name_en, color_hex, price_cents, is_active, sort_order)
  on public.product_variants to authenticated;
revoke insert on public.product_variants from anon;

-- Codes promo : jamais listés publiquement (vérifiés côté serveur au paiement)
create policy "lecture staff" on public.discount_codes for select to authenticated using (public.is_staff());

-- ---------- Profil client ----------
create policy "mon profil" on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
create policy "modifier mon profil" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
-- le rôle est en plus protégé par le déclencheur protect_profile_role

create policy "mes adresses" on public.addresses for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "adresses (staff)" on public.addresses for select to authenticated using (public.is_staff());

create policy "mes favoris" on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "mon panier" on public.carts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Commandes : le client lit les siennes ; seules les fonctions serveur écrivent ----------
create policy "mes commandes" on public.orders for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "gestion staff" on public.orders for update to authenticated using (public.is_staff()) with check (public.is_staff());
-- montants, statut et paiement : uniquement via les fonctions serveur
revoke insert, update, delete on public.orders, public.order_items, public.order_events, public.refunds,
  public.stock_movements, public.stripe_events, public.rate_limits, public.admin_audit_log from anon, authenticated;
grant update (shipping_address, billing_address, relay_point, customer_note) on public.orders to authenticated;

create policy "mes articles" on public.order_items for select to authenticated using (
  public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "suivi" on public.order_events for select to authenticated using (
  public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "mes expéditions" on public.shipments for select to authenticated using (
  public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "gestion staff" on public.shipments for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "mes retours" on public.returns for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "gestion staff" on public.returns for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "remboursements" on public.refunds for select to authenticated using (
  public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "mouvements (staff)" on public.stock_movements for select to authenticated using (public.is_staff());

-- ---------- Newsletter, contact, journal : back-office uniquement ----------
create policy "gestion staff" on public.newsletter_subscribers for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "gestion staff" on public.contact_messages for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "lecture admin" on public.admin_audit_log for select to authenticated using (public.is_admin());
-- stripe_events et rate_limits : aucune politique = aucun accès hors serveur

-- ---------- Fonctions : qui peut les appeler ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin(), public.is_staff(), public.current_role_name(),
  public.variant_price_cents(uuid) to anon, authenticated;
grant execute on function public.newsletter_subscribe(text, text, text, text), public.newsletter_unsubscribe(uuid) to anon, authenticated;
grant execute on function public.request_return(uuid, text, jsonb), public.export_my_data(),
  public.anonymize_user(uuid), public.adjust_stock(uuid, int, text), public.cancel_order(uuid, text),
  public.set_order_status(uuid, text, text, boolean) to authenticated;
-- confirm_order_payment et hit_rate_limit : serveur uniquement (service_role)
grant execute on all functions in schema public to service_role;

-- ===== supabase/migrations/20261221000400_storage.sql =====
-- =====================================================================
-- BELLA NOVA · 4/4 · Stockage des photos (Supabase Storage)
-- Lecture publique, envoi et suppression réservés au back-office.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/webp','image/jpeg','image/png','image/avif']),
       ('site-images',    'site-images',    true, 8388608, array['image/webp','image/jpeg','image/png','image/avif'])
on conflict (id) do nothing;

create policy "photos : lecture publique" on storage.objects for select
  using (bucket_id in ('product-images','site-images'));
create policy "photos : envoi staff" on storage.objects for insert to authenticated
  with check (bucket_id in ('product-images','site-images') and public.is_staff());
create policy "photos : modification staff" on storage.objects for update to authenticated
  using (bucket_id in ('product-images','site-images') and public.is_staff());
create policy "photos : suppression staff" on storage.objects for delete to authenticated
  using (bucket_id in ('product-images','site-images') and public.is_staff());

-- ===== supabase/migrations/20261221000500_site_public.sql =====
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

-- ===== supabase/migrations/20261221000600_back_office.sql =====
-- =====================================================================
-- BELLA NOVA · Mise à jour 2 · Back-office
-- Historique du stock de départ quand l'équipe crée une taille / couleur.
-- =====================================================================
grant insert on public.stock_movements to authenticated;
drop policy if exists "stock initial (staff)" on public.stock_movements;
create policy "stock initial (staff)" on public.stock_movements for insert to authenticated
  with check (public.is_staff() and reason = 'initial' and delta >= 0);

-- ===== supabase/migrations/20261221000700_checkout.sql =====
-- BELLA NOVA · étape 5 : calcul du prix réel et création de la commande avant paiement.
-- Appelée uniquement par la fonction serveur Netlify (clé service_role), jamais par le navigateur :
-- les prix, remises et frais de port sont toujours recalculés ici à partir de la base.
-- Rejouable sans risque.

create or replace function public.checkout_quote(p jsonb, p_create boolean default false)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_items     jsonb := coalesce(p->'items', '[]'::jsonb);
  v_email     text  := lower(trim(coalesce(p->>'email', '')));
  v_user      uuid  := nullif(p->>'user_id', '')::uuid;
  v_country   text  := upper(coalesce(nullif(p->>'country', ''), 'FR'));
  v_rate_id   uuid  := nullif(p->>'shipping_rate_id', '')::uuid;
  v_code      text  := upper(trim(coalesce(p->>'code', '')));
  v_lines     jsonb := '[]'::jsonb;
  v_sub       int := 0;
  v_ship      int := 0;
  v_disc      int := 0;
  v_rate      public.shipping_rates;
  v_dc        public.discount_codes;
  v_code_ok   boolean := false;
  v_code_msg  text;
  v_order     public.orders;
  r           record;
  it          jsonb;
  n           int := 0;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    raise exception 'Votre panier est vide.' using errcode = 'P0400';
  end if;
  if jsonb_array_length(v_items) > 30 then
    raise exception 'Trop d’articles dans le panier.' using errcode = 'P0400';
  end if;

  -- Articles : quantités regroupées par variante, prix et stock lus en base
  for r in
    with req as (
      select (e->>'variant_id')::uuid as variant_id, sum((e->>'quantity')::int)::int as qty
      from jsonb_array_elements(v_items) e group by 1
    )
    select req.variant_id, req.qty, v.sku, v.size, v.color_name, v.stock, v.is_active,
           p.id as product_id, p.name, p.is_published, p.is_sample, b.name as brand_name,
           public.variant_price_cents(v.id) as unit
    from req
    left join public.product_variants v on v.id = req.variant_id
    left join public.products p on p.id = v.product_id
    left join public.brands b on b.id = p.brand_id
    order by req.variant_id
  loop
    if r.sku is null or not r.is_active or not r.is_published or r.is_sample then
      raise exception 'Un article de votre panier n’est plus disponible.' using errcode = 'P0409';
    end if;
    if r.qty < 1 or r.qty > 20 then
      raise exception 'Quantité invalide.' using errcode = 'P0400';
    end if;
    if r.stock < r.qty then
      raise exception '% (%) n’est plus disponible dans cette quantité.', r.name, r.size using errcode = 'P0409';
    end if;
    n := n + 1;
    v_sub := v_sub + r.unit * r.qty;
    v_lines := v_lines || jsonb_build_object(
      'variant_id', r.variant_id, 'product_id', r.product_id, 'name', r.name, 'brand', r.brand_name,
      'sku', r.sku, 'size', r.size, 'color', r.color_name, 'unit_cents', r.unit, 'quantity', r.qty);
  end loop;

  -- Livraison : tarif actif de la zone du pays choisi
  if v_rate_id is not null then
    select sr.* into v_rate from public.shipping_rates sr
      join public.shipping_zones z on z.id = sr.zone_id
     where sr.id = v_rate_id and sr.is_active and v_country = any(z.countries);
  end if;
  if v_rate.id is null then
    select sr.* into v_rate from public.shipping_rates sr
      join public.shipping_zones z on z.id = sr.zone_id
     where sr.is_active and v_country = any(z.countries)
     order by sr.sort_order, sr.price_cents limit 1;
  end if;
  if v_rate.id is null then
    raise exception 'Aucun mode de livraison n’est disponible pour ce pays.' using errcode = 'P0400';
  end if;
  v_ship := case when v_rate.free_over_cents is not null and v_sub >= v_rate.free_over_cents then 0 else v_rate.price_cents end;

  -- Code promo
  if v_code <> '' then
    select * into v_dc from public.discount_codes where code = v_code;
    if v_dc.id is null or not v_dc.is_active or v_dc.starts_at > now() or (v_dc.ends_at is not null and v_dc.ends_at <= now()) then
      v_code_msg := 'Ce code n’est pas valable.';
    elsif v_dc.max_uses is not null and v_dc.uses_count >= v_dc.max_uses then
      v_code_msg := 'Ce code a déjà été utilisé le nombre de fois prévu.';
    elsif v_sub < v_dc.min_subtotal_cents then
      v_code_msg := format('Ce code est valable dès %s € d’achat.', to_char(v_dc.min_subtotal_cents / 100.0, 'FM999990D00'));
    elsif v_dc.once_per_customer and exists (
            select 1 from public.orders o
             where o.discount_code_id = v_dc.id and o.status not in ('pending_payment','cancelled')
               and (lower(o.email) = v_email or (v_user is not null and o.user_id = v_user))) then
      v_code_msg := 'Vous avez déjà utilisé ce code.';
    else
      v_code_ok := true;
      if v_dc.kind = 'percent' then v_disc := round(v_sub * v_dc.value / 100.0)::int;
      elsif v_dc.kind = 'amount' then v_disc := least(v_dc.value, v_sub);
      else v_ship := 0;
      end if;
    end if;
  end if;

  if p_create then
    if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 200 then
      raise exception 'Adresse e-mail invalide.' using errcode = 'P0400';
    end if;
    if v_code <> '' and not v_code_ok then
      raise exception '%', v_code_msg using errcode = 'P0400';
    end if;
    if jsonb_typeof(p->'shipping_address') is distinct from 'object'
       or coalesce(p->'shipping_address'->>'full_name', '') = ''
       or coalesce(p->'shipping_address'->>'line1', '') = ''
       or coalesce(p->'shipping_address'->>'postal_code', '') = ''
       or coalesce(p->'shipping_address'->>'city', '') = '' then
      raise exception 'Adresse incomplète.' using errcode = 'P0400';
    end if;
    insert into public.orders(user_id, email, locale, subtotal_cents, discount_cents, shipping_cents, total_cents,
                              discount_code_id, discount_code, shipping_rate_id, shipping_method, shipping_name,
                              relay_point, shipping_address, billing_address, customer_note)
    values (v_user, v_email, case when p->>'locale' = 'en' then 'en' else 'fr' end,
            v_sub, v_disc, v_ship, v_sub - v_disc + v_ship,
            case when v_code_ok then v_dc.id end, case when v_code_ok then v_dc.code end,
            v_rate.id, v_rate.method, v_rate.name,
            case when v_rate.method = 'relay' and jsonb_typeof(p->'relay_point') = 'object' then p->'relay_point' end,
            p->'shipping_address', case when jsonb_typeof(p->'billing_address') = 'object' then p->'billing_address' end,
            left(nullif(trim(p->>'note'), ''), 1000))
    returning * into v_order;
    for it in select * from jsonb_array_elements(v_lines) loop
      insert into public.order_items(order_id, product_id, variant_id, product_name, brand_name, sku, size, color_name, unit_price_cents, quantity)
      values (v_order.id, (it->>'product_id')::uuid, (it->>'variant_id')::uuid, it->>'name', it->>'brand', it->>'sku',
              it->>'size', it->>'color', (it->>'unit_cents')::int, (it->>'quantity')::int);
    end loop;
    insert into public.order_events(order_id, status, note) values (v_order.id, 'pending_payment', 'Commande créée, en attente du paiement');
  end if;

  return jsonb_build_object(
    'order_id', v_order.id, 'number', v_order.number,
    'lines', v_lines, 'subtotal_cents', v_sub, 'discount_cents', v_disc, 'shipping_cents', v_ship,
    'total_cents', v_sub - v_disc + v_ship,
    'shipping', jsonb_build_object('id', v_rate.id, 'name', v_rate.name, 'name_en', v_rate.name_en, 'method', v_rate.method,
                                   'free_over_cents', v_rate.free_over_cents),
    'code', case when v_code = '' then null else jsonb_build_object('code', v_code, 'ok', v_code_ok, 'message', v_code_msg,
                                                                     'free_shipping', v_code_ok and v_dc.kind = 'free_shipping') end);
end $$;

revoke execute on function public.checkout_quote(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.checkout_quote(jsonb, boolean) to service_role;

-- Suivi du paiement Stripe : montant remboursé total lu sur Stripe (jamais additionné deux fois)
create or replace function public.record_refund(p_payment_intent text, p_refunded_cents int, p_refund_id text, p_amount_cents int, p_status text)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  select * into o from public.orders where stripe_payment_intent_id = p_payment_intent for update;
  if not found then return null; end if;
  if p_refund_id is not null and p_amount_cents > 0 then
    insert into public.refunds(order_id, amount_cents, status, stripe_refund_id, reason)
    values (o.id, p_amount_cents, coalesce(p_status, 'succeeded'), p_refund_id, 'Remboursement Stripe')
    on conflict (stripe_refund_id) do update set status = excluded.status;
  end if;
  if p_refunded_cents is not null and p_refunded_cents > o.refunded_cents then
    update public.orders set refunded_cents = least(p_refunded_cents, total_cents),
           status = case when p_refunded_cents >= total_cents then 'refunded'
                         when status in ('paid','preparing','shipped','delivered') then 'partially_refunded'
                         else status end
     where id = o.id returning * into o;
    insert into public.order_events(order_id, status, note, notify)
    values (o.id, o.status, format('Remboursement de %s €', to_char(p_refunded_cents / 100.0, 'FM999990D00')), true);
  end if;
  return o;
end $$;

revoke execute on function public.record_refund(text, int, text, int, text) from public, anon, authenticated;
grant execute on function public.record_refund(text, int, text, int, text) to service_role;

-- ===== supabase/seed.sql =====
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
