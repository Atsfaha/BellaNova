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
