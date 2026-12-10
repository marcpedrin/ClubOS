-- =====================================================================
-- CLUBOS: athlete positions, coach profile fields, private athlete contacts and coach notes.
-- OWNED BY DEVELOPER 1. Additive only. Mirrors src/lib/contracts.js.
--
-- Privacy: phone and emergency contact are sensitive, so they are NOT columns on `athletes`
-- (which every club member can read). They live in `athlete_contacts`, readable by staff
-- (owner, admin, coach) and by the athlete themselves. Coach notes work the same way.
-- =====================================================================

alter table public.athletes add column if not exists position text;
alter table public.coaches add column if not exists phone text;
alter table public.coaches add column if not exists experience text;

create table public.athlete_contacts (
  id                 uuid primary key default gen_random_uuid(),
  club_id            uuid not null references public.clubs (id) on delete cascade,
  athlete_id         uuid not null unique references public.athletes (id) on delete cascade,
  phone              text,
  emergency_contact  text,
  created_at         timestamptz not null default now()
);
create index athlete_contacts_club_idx on public.athlete_contacts (club_id);

create table public.athlete_notes (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  athlete_id   uuid not null references public.athletes (id) on delete cascade,
  author_name  text,
  body         text not null,
  created_at   timestamptz not null default now()
);
create index athlete_notes_club_idx on public.athlete_notes (club_id);
create index athlete_notes_athlete_idx on public.athlete_notes (athlete_id, created_at desc);

do $$
declare
  tbl text;
begin
  foreach tbl in array array['athlete_contacts', 'athlete_notes']
  loop
    execute format('alter table public.%I enable row level security', tbl);
    -- staff read everything in their club; an athlete reads only their own rows
    execute format(
      'create policy "staff or own read" on public.%I for select to authenticated using (
         public.has_club_role(club_id, array[''owner'',''admin'',''coach''])
         or exists (select 1 from public.athletes a where a.id = %I.athlete_id and a.profile_id = (select auth.uid()))
       )', tbl, tbl);
    execute format(
      'create policy "staff insert" on public.%I for insert to authenticated with check (public.has_club_role(club_id, array[''owner'',''admin'',''coach'']))', tbl);
    execute format(
      'create policy "staff update" on public.%I for update to authenticated using (public.has_club_role(club_id, array[''owner'',''admin'',''coach''])) with check (public.has_club_role(club_id, array[''owner'',''admin'',''coach'']))', tbl);
    execute format(
      'create policy "staff delete" on public.%I for delete to authenticated using (public.has_club_role(club_id, array[''owner'',''admin'',''coach'']))', tbl);
  end loop;
end $$;
