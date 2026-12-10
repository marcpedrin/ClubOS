-- =====================================================================
-- CLUBOS hardening, from the Supabase security and performance advisors. OWNED BY DEVELOPER 1.
-- =====================================================================

-- 1. Trigger functions must not be callable through /rest/v1/rpc.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_new_club() from public, anon, authenticated;

-- 2. RLS helpers: signed-in users need EXECUTE (policies run as the caller); anonymous users don't.
--    They only ever answer "is the CALLER a member/role of this club", so exposure is harmless.
revoke execute on function public.is_club_member(uuid) from public, anon;
revoke execute on function public.has_club_role(uuid, text[]) from public, anon;
grant execute on function public.is_club_member(uuid) to authenticated;
grant execute on function public.has_club_role(uuid, text[]) to authenticated;

-- 3. Cover remaining foreign keys with indexes.
create index if not exists achievements_event_idx on public.achievements (event_id);
create index if not exists announcements_author_idx on public.announcements (author_id);
create index if not exists coaches_profile_idx on public.coaches (profile_id);
create index if not exists events_facility_idx on public.events (facility_id);
create index if not exists events_team_idx on public.events (team_id);
create index if not exists teams_head_coach_idx on public.teams (head_coach_id);
create index if not exists training_sessions_facility_idx on public.training_sessions (facility_id);
create index if not exists training_sessions_team_idx on public.training_sessions (team_id);
create index if not exists transactions_membership_idx on public.transactions (membership_id);
