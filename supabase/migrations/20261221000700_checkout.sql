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
