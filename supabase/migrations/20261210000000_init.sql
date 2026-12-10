-- =====================================================================
-- CLUBOS initial schema. OWNED BY DEVELOPER 1.
-- Mirrors src/lib/contracts.js. Change both together.
--
-- Tenancy: every club-owned table has club_id -> clubs(id).
-- Security: Row Level Security on every table. Users see only clubs they are members of
--           (club_members). Writes are limited by role. The frontend role switcher is
--           demo-only and is NOT authorization.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- core
create table public.clubs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  sports      text[] not null default '{}',
  logo_url    text,
  city        text,
  created_at  timestamptz not null default now()
);

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  avatar_url  text,
  created_at  timestamptz not null default now()
);

create table public.club_members (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  role        text not null check (role in ('owner', 'admin', 'coach', 'athlete', 'member')),
  created_at  timestamptz not null default now(),
  unique (club_id, user_id)
);
create index club_members_user_idx on public.club_members (user_id);

create table public.sports (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  slug        text not null,
  name        text not null,
  created_at  timestamptz not null default now(),
  unique (club_id, slug)
);

create table public.coaches (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null references public.clubs (id) on delete cascade,
  profile_id      uuid references public.profiles (id) on delete set null,
  full_name       text not null,
  email           text,
  sport           text not null,
  specialization  text,
  avatar_url      text,
  created_at      timestamptz not null default now()
);
create index coaches_club_idx on public.coaches (club_id);

create table public.teams (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid not null references public.clubs (id) on delete cascade,
  name           text not null,
  sport          text not null,
  age_group      text,
  head_coach_id  uuid references public.coaches (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index teams_club_idx on public.teams (club_id);

create table public.athletes (
  id                 uuid primary key default gen_random_uuid(),
  club_id            uuid not null references public.clubs (id) on delete cascade,
  profile_id         uuid references public.profiles (id) on delete set null,
  full_name          text not null,
  email              text,
  sport              text not null,
  team_id            uuid references public.teams (id) on delete set null,
  skill_level        text not null default 'beginner' check (skill_level in ('beginner', 'intermediate', 'advanced', 'elite')),
  membership_status  text not null default 'pending' check (membership_status in ('active', 'pending', 'expired', 'suspended')),
  avatar_url         text,
  date_of_birth      date,
  joined_at          timestamptz not null default now(),
  created_at         timestamptz not null default now()
);
create index athletes_club_idx on public.athletes (club_id);
create index athletes_team_idx on public.athletes (team_id);
create index athletes_profile_idx on public.athletes (profile_id);

create table public.memberships (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  athlete_id  uuid not null references public.athletes (id) on delete cascade,
  plan        text not null,
  status      text not null check (status in ('active', 'pending', 'expired', 'suspended')),
  price       numeric(10, 2) not null default 0,
  currency    text not null default 'GBP',
  start_date  date not null,
  end_date    date,
  created_at  timestamptz not null default now()
);
create index memberships_club_idx on public.memberships (club_id);
create index memberships_athlete_idx on public.memberships (athlete_id);

create table public.facilities (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  name         text not null,
  type         text not null,
  sport        text,
  capacity     integer,
  hourly_rate  numeric(10, 2),
  status       text not null default 'available' check (status in ('available', 'maintenance', 'closed')),
  created_at   timestamptz not null default now()
);
create index facilities_club_idx on public.facilities (club_id);

create table public.training_sessions (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  title        text not null,
  sport        text not null,
  team_id      uuid references public.teams (id) on delete set null,
  coach_id     uuid references public.coaches (id) on delete set null,
  facility_id  uuid references public.facilities (id) on delete set null,
  start_time   timestamptz not null,
  end_time     timestamptz not null,
  capacity     integer,
  status       text not null default 'scheduled' check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  created_at   timestamptz not null default now(),
  check (end_time > start_time)
);
create index training_sessions_club_start_idx on public.training_sessions (club_id, start_time);
create index training_sessions_coach_idx on public.training_sessions (coach_id);

create table public.attendance (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  session_id  uuid not null references public.training_sessions (id) on delete cascade,
  athlete_id  uuid not null references public.athletes (id) on delete cascade,
  status      text not null check (status in ('present', 'late', 'absent', 'excused')),
  created_at  timestamptz not null default now(),
  unique (session_id, athlete_id)
);
create index attendance_club_idx on public.attendance (club_id);
create index attendance_athlete_idx on public.attendance (athlete_id);

create table public.bookings (
  id              uuid primary key default gen_random_uuid(),
  club_id         uuid not null references public.clubs (id) on delete cascade,
  facility_id     uuid not null references public.facilities (id) on delete cascade,
  title           text not null,
  booked_by_name  text,
  start_time      timestamptz not null,
  end_time        timestamptz not null,
  status          text not null default 'pending' check (status in ('confirmed', 'pending', 'cancelled')),
  created_at      timestamptz not null default now(),
  check (end_time > start_time)
);
create index bookings_facility_start_idx on public.bookings (facility_id, start_time);
create index bookings_club_idx on public.bookings (club_id);

create table public.performance_records (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  athlete_id   uuid not null references public.athletes (id) on delete cascade,
  metric       text not null,
  value        numeric not null,
  unit         text not null,
  recorded_at  timestamptz not null default now(),
  notes        text,
  created_at   timestamptz not null default now()
);
create index performance_records_club_metric_idx on public.performance_records (club_id, metric, recorded_at);
create index performance_records_athlete_idx on public.performance_records (athlete_id, recorded_at);

create table public.events (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  title        text not null,
  type         text not null check (type in ('match', 'tournament', 'meet', 'trial', 'social')),
  sport        text,
  team_id      uuid references public.teams (id) on delete set null,
  facility_id  uuid references public.facilities (id) on delete set null,
  opponent     text,
  location     text,
  start_time   timestamptz not null,
  end_time     timestamptz,
  status       text not null default 'upcoming' check (status in ('upcoming', 'live', 'completed', 'cancelled')),
  result       text,
  created_at   timestamptz not null default now()
);
create index events_club_start_idx on public.events (club_id, start_time);

create table public.achievements (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  athlete_id   uuid not null references public.athletes (id) on delete cascade,
  event_id     uuid references public.events (id) on delete set null,
  title        text not null,
  description  text,
  awarded_at   timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create index achievements_club_idx on public.achievements (club_id);
create index achievements_athlete_idx on public.achievements (athlete_id);

create table public.transactions (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid not null references public.clubs (id) on delete cascade,
  athlete_id     uuid references public.athletes (id) on delete set null,
  membership_id  uuid references public.memberships (id) on delete set null,
  type           text not null check (type in ('income', 'expense')),
  category       text not null,
  description    text,
  amount         numeric(12, 2) not null check (amount >= 0),
  currency       text not null default 'GBP',
  status         text not null default 'pending' check (status in ('paid', 'pending', 'overdue', 'refunded')),
  occurred_at    timestamptz not null default now(),
  created_at     timestamptz not null default now()
);
create index transactions_club_occurred_idx on public.transactions (club_id, occurred_at);
create index transactions_athlete_idx on public.transactions (athlete_id);

create table public.announcements (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs (id) on delete cascade,
  author_id     uuid references public.profiles (id) on delete set null,
  author_name   text,
  title         text not null,
  body          text not null,
  audience      text not null default 'all' check (audience in ('all', 'athletes', 'coaches', 'parents', 'staff')),
  pinned        boolean not null default false,
  published_at  timestamptz not null default now(),
  created_at    timestamptz not null default now()
);
create index announcements_club_published_idx on public.announcements (club_id, published_at desc);

-- ---------------------------------------------------------------- profile on sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- RLS helpers
-- SECURITY DEFINER so policies on club_members do not recurse into themselves.
create or replace function public.is_club_member(target_club uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.club_members
    where club_id = target_club and user_id = (select auth.uid())
  );
$$;

create or replace function public.has_club_role(target_club uuid, allowed text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.club_members
    where club_id = target_club and user_id = (select auth.uid()) and role = any (allowed)
  );
$$;

-- Creating a club makes the creator its owner.
create or replace function public.handle_new_club()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    insert into public.club_members (club_id, user_id, role) values (new.id, auth.uid(), 'owner');
  end if;
  return new;
end;
$$;

create trigger on_club_created
  after insert on public.clubs
  for each row execute function public.handle_new_club();

-- ---------------------------------------------------------------- RLS: clubs, profiles, members
alter table public.clubs enable row level security;
alter table public.profiles enable row level security;
alter table public.club_members enable row level security;

create policy "members read their clubs" on public.clubs
  for select to authenticated using (public.is_club_member(id));
create policy "signed-in users create clubs" on public.clubs
  for insert to authenticated with check (true);
create policy "owners and admins update club" on public.clubs
  for update to authenticated using (public.has_club_role(id, array['owner', 'admin']));
create policy "owners delete club" on public.clubs
  for delete to authenticated using (public.has_club_role(id, array['owner']));

create policy "read own profile or clubmates" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (
      select 1 from public.club_members mine
      join public.club_members theirs on theirs.club_id = mine.club_id
      where mine.user_id = (select auth.uid()) and theirs.user_id = profiles.id
    )
  );
create policy "update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid()));

create policy "members read club membership list" on public.club_members
  for select to authenticated using (user_id = (select auth.uid()) or public.is_club_member(club_id));
create policy "admins manage members" on public.club_members
  for all to authenticated
  using (public.has_club_role(club_id, array['owner', 'admin']))
  with check (public.has_club_role(club_id, array['owner', 'admin']));

-- ---------------------------------------------------------------- RLS: club-owned tables
-- read:  any member of the club
-- write: roles listed per table
do $$
declare
  rule record;
begin
  for rule in
    select * from (values
      ('sports',              array['owner','admin']),
      ('teams',               array['owner','admin']),
      ('athletes',            array['owner','admin','coach']),
      ('coaches',             array['owner','admin']),
      ('facilities',          array['owner','admin']),
      ('training_sessions',   array['owner','admin','coach']),
      ('attendance',          array['owner','admin','coach']),
      ('bookings',            array['owner','admin','coach']),
      ('performance_records', array['owner','admin','coach']),
      ('events',              array['owner','admin','coach']),
      ('achievements',        array['owner','admin','coach']),
      ('announcements',       array['owner','admin','coach'])
    ) as t(tbl, writers)
  loop
    execute format('alter table public.%I enable row level security', rule.tbl);
    execute format(
      'create policy "members read" on public.%I for select to authenticated using (public.is_club_member(club_id))',
      rule.tbl);
    execute format(
      'create policy "staff insert" on public.%I for insert to authenticated with check (public.has_club_role(club_id, %L::text[]))',
      rule.tbl, rule.writers);
    execute format(
      'create policy "staff update" on public.%I for update to authenticated using (public.has_club_role(club_id, %L::text[])) with check (public.has_club_role(club_id, %L::text[]))',
      rule.tbl, rule.writers, rule.writers);
    execute format(
      'create policy "staff delete" on public.%I for delete to authenticated using (public.has_club_role(club_id, %L::text[]))',
      rule.tbl, rule.writers);
  end loop;
end $$;

-- Finance: admins only, plus athletes can see their own payments and memberships.
alter table public.memberships enable row level security;
alter table public.transactions enable row level security;

create policy "admins read memberships" on public.memberships
  for select to authenticated using (
    public.has_club_role(club_id, array['owner', 'admin'])
    or exists (select 1 from public.athletes a where a.id = memberships.athlete_id and a.profile_id = (select auth.uid()))
  );
create policy "admins write memberships" on public.memberships
  for all to authenticated
  using (public.has_club_role(club_id, array['owner', 'admin']))
  with check (public.has_club_role(club_id, array['owner', 'admin']));

create policy "admins read transactions" on public.transactions
  for select to authenticated using (
    public.has_club_role(club_id, array['owner', 'admin'])
    or exists (select 1 from public.athletes a where a.id = transactions.athlete_id and a.profile_id = (select auth.uid()))
  );
create policy "admins write transactions" on public.transactions
  for all to authenticated
  using (public.has_club_role(club_id, array['owner', 'admin']))
  with check (public.has_club_role(club_id, array['owner', 'admin']));
