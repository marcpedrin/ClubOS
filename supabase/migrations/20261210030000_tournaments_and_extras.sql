-- =====================================================================
-- CLUBOS: knockout tournaments, announcement priority/sport, achievement categories.
-- OWNED BY DEVELOPER 1. Additive only (no drops). Mirrors src/lib/contracts.js.
-- =====================================================================

-- announcements: priority levels and sport targeting
alter table public.announcements add column if not exists sport text;
alter table public.announcements
  add column if not exists priority text not null default 'normal'
  check (priority in ('normal', 'important', 'urgent'));

-- achievements: how they appear in the trophy cabinet
alter table public.achievements
  add column if not exists category text not null default 'medal'
  check (category in ('medal', 'record', 'certificate', 'coach_award', 'participation'));

-- tournaments (single elimination, 2 to 16 teams; champion = winner of the final match)
create table public.tournaments (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  name         text not null,
  sport        text not null,
  format       text not null default 'single_elimination' check (format in ('single_elimination')),
  status       text not null default 'draft' check (status in ('draft', 'in_progress', 'completed')),
  start_date   date not null,
  end_date     date,
  entry_fee    numeric(10, 2) not null default 0 check (entry_fee >= 0),
  currency     text not null default 'GBP',
  max_teams    integer not null default 16 check (max_teams between 2 and 16),
  created_at   timestamptz not null default now()
);
create index tournaments_club_start_idx on public.tournaments (club_id, start_date);

create table public.tournament_entries (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid not null references public.clubs (id) on delete cascade,
  tournament_id  uuid not null references public.tournaments (id) on delete cascade,
  team_id        uuid references public.teams (id) on delete set null,
  name           text not null,
  seed           integer not null check (seed between 1 and 16),
  created_at     timestamptz not null default now(),
  unique (tournament_id, seed)
);
create index tournament_entries_club_idx on public.tournament_entries (club_id);
create index tournament_entries_tournament_idx on public.tournament_entries (tournament_id);
create index tournament_entries_team_idx on public.tournament_entries (team_id);

create table public.tournament_matches (
  id               uuid primary key default gen_random_uuid(),
  club_id          uuid not null references public.clubs (id) on delete cascade,
  tournament_id    uuid not null references public.tournaments (id) on delete cascade,
  round            integer not null check (round between 1 and 4),
  position         integer not null check (position >= 0),
  entry_a_id       uuid references public.tournament_entries (id) on delete set null,
  entry_b_id       uuid references public.tournament_entries (id) on delete set null,
  score_a          integer check (score_a >= 0),
  score_b          integer check (score_b >= 0),
  winner_entry_id  uuid references public.tournament_entries (id) on delete set null,
  status           text not null default 'pending' check (status in ('pending', 'completed', 'bye')),
  scheduled_at     timestamptz,
  created_at       timestamptz not null default now(),
  unique (tournament_id, round, position)
);
create index tournament_matches_club_idx on public.tournament_matches (club_id);
create index tournament_matches_tournament_idx on public.tournament_matches (tournament_id);
create index tournament_matches_entry_a_idx on public.tournament_matches (entry_a_id);
create index tournament_matches_entry_b_idx on public.tournament_matches (entry_b_id);
create index tournament_matches_winner_idx on public.tournament_matches (winner_entry_id);

-- RLS: any club member reads; owner, admin and coach write (same rule as events)
do $$
declare
  tbl text;
begin
  foreach tbl in array array['tournaments', 'tournament_entries', 'tournament_matches']
  loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format(
      'create policy "members read" on public.%I for select to authenticated using (public.is_club_member(club_id))', tbl);
    execute format(
      'create policy "staff insert" on public.%I for insert to authenticated with check (public.has_club_role(club_id, array[''owner'',''admin'',''coach'']))', tbl);
    execute format(
      'create policy "staff update" on public.%I for update to authenticated using (public.has_club_role(club_id, array[''owner'',''admin'',''coach''])) with check (public.has_club_role(club_id, array[''owner'',''admin'',''coach'']))', tbl);
    execute format(
      'create policy "staff delete" on public.%I for delete to authenticated using (public.has_club_role(club_id, array[''owner'',''admin'',''coach'']))', tbl);
  end loop;
end $$;
