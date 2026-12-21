-- =====================================================================
-- BELLA NOVA · Mise à jour 2 · Back-office
-- Historique du stock de départ quand l'équipe crée une taille / couleur.
-- =====================================================================
grant insert on public.stock_movements to authenticated;
drop policy if exists "stock initial (staff)" on public.stock_movements;
create policy "stock initial (staff)" on public.stock_movements for insert to authenticated
  with check (public.is_staff() and reason = 'initial' and delta >= 0);
