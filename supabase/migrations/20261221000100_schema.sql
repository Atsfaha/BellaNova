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
