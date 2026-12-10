-- =====================================================================
-- CLUBOS: split "for all" policies into per-action policies (Supabase performance advisor:
-- multiple_permissive_policies). OWNED BY DEVELOPER 1.
-- Behaviour is identical; SELECT is just evaluated once instead of twice.
-- STATUS: NOT YET APPLIED to the live project. Run in the Supabase SQL editor, then `npm run test:rls`.
-- =====================================================================

-- Replace "for all" policies with per-action policies so SELECT is evaluated once.
drop policy if exists "admins manage members" on public.club_members;
create policy "admins add members" on public.club_members
  for insert to authenticated with check (public.has_club_role(club_id, array['owner', 'admin']));
create policy "admins update members" on public.club_members
  for update to authenticated
  using (public.has_club_role(club_id, array['owner', 'admin']))
  with check (public.has_club_role(club_id, array['owner', 'admin']));
create policy "admins remove members" on public.club_members
  for delete to authenticated using (public.has_club_role(club_id, array['owner', 'admin']));

drop policy if exists "admins write memberships" on public.memberships;
create policy "admins insert memberships" on public.memberships
  for insert to authenticated with check (public.has_club_role(club_id, array['owner', 'admin']));
create policy "admins update memberships" on public.memberships
  for update to authenticated
  using (public.has_club_role(club_id, array['owner', 'admin']))
  with check (public.has_club_role(club_id, array['owner', 'admin']));
create policy "admins delete memberships" on public.memberships
  for delete to authenticated using (public.has_club_role(club_id, array['owner', 'admin']));

drop policy if exists "admins write transactions" on public.transactions;
create policy "admins insert transactions" on public.transactions
  for insert to authenticated with check (public.has_club_role(club_id, array['owner', 'admin']));
create policy "admins update transactions" on public.transactions
  for update to authenticated
  using (public.has_club_role(club_id, array['owner', 'admin']))
  with check (public.has_club_role(club_id, array['owner', 'admin']));
create policy "admins delete transactions" on public.transactions
  for delete to authenticated using (public.has_club_role(club_id, array['owner', 'admin']));
