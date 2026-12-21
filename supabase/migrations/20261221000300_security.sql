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
