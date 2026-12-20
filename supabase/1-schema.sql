-- Dulà: database per Supabase (piano gratuito).
-- Incolla tutto nel SQL Editor di Supabase e premi Run. Si può rieseguire senza danni.

create extension if not exists pg_cron;

-- ============ locali e serate ============
create table if not exists public.venues (
  id text primary key,
  name text not null,
  town text not null,
  prov text default '',
  lat double precision not null,
  lon double precision not null,
  kind text default 'c',            -- d discoteca, c locale, b beach club, l live club, p all'aperto
  to_verify boolean default false,
  address text default '',
  source_url text default '',       -- mai mostrata nell'app
  ext_ref text unique,              -- id della fonte usato dalla ricerca automatica
  updated_at timestamptz default now()
);

create table if not exists public.events (
  id text primary key,
  venue_id text not null references public.venues(id) on delete cascade,
  title text not null,
  night date not null,              -- la notte a cui appartiene (fino alle 06:00)
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  time_confirmed boolean default true,
  genres text[] default '{}',
  kind text default 'clu' check (kind in ('clu','liv','ape','pia')),
  min_age int default 0,
  price text default '',
  note text default '',
  cancelled boolean default false,
  source_url text default '',       -- mai mostrata nell'app
  origin text default 'manuale',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists events_night_idx on public.events(night);

-- ============ persone ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9._]{3,20}$'),
  display_name text default '',
  age_band text check (age_band in ('14-15','16-17','18+')),
  home_town text default 'Udine',
  radius_km int default 40,
  likes text[] default '{}',
  taste jsonb default '{}',
  avatar jsonb default '{}',
  pr_handle text unique check (pr_handle ~ '^[a-z0-9._]{3,20}$'),
  pr_since timestamptz,
  created_at timestamptz default now(),
  last_seen timestamptz default now()
);

create or replace function public.on_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(split_part(new.raw_user_meta_data->>'full_name', ' ', 1), ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists dula_new_user on auth.users;
create trigger dula_new_user after insert on auth.users for each row execute function public.on_new_user();

-- cosa possono vedere gli altri di te: nome, username, avatar, handle da PR. Mai età o paese.
create or replace view public.people as
  select id, username, display_name, avatar, pr_handle from public.profiles where username is not null;
grant select on public.people to anon, authenticated;

create table if not exists public.user_roles (
  user_id uuid references auth.users(id) on delete cascade,
  role text check (role = 'admin'),
  primary key (user_id, role)
);

create table if not exists public.friendships (
  a uuid references public.profiles(id) on delete cascade,   -- chi chiede
  b uuid references public.profiles(id) on delete cascade,   -- chi riceve
  status text default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz default now(),
  primary key (a, b),
  check (a <> b)
);

-- ============ azioni ============
create table if not exists public.going (
  user_id uuid references public.profiles(id) on delete cascade,
  event_id text references public.events(id) on delete cascade,
  via_pr uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now(),
  primary key (user_id, event_id)
);

create table if not exists public.checkins (
  id bigserial primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  event_id text references public.events(id) on delete cascade,
  via_pr uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now(),
  unique (user_id, event_id)
);

-- ============ PR ============
create table if not exists public.pr_offers (
  pr_id uuid references public.profiles(id) on delete cascade,
  event_id text references public.events(id) on delete cascade,
  price text not null,
  price_eur numeric,
  created_at timestamptz default now(),
  primary key (pr_id, event_id)
);

create table if not exists public.pr_clicks (
  id bigserial primary key,
  pr_id uuid references public.profiles(id) on delete cascade,
  event_id text references public.events(id) on delete cascade,
  visitor text not null,
  day date not null default (now() at time zone 'Europe/Rome')::date,
  created_at timestamptz default now(),
  unique (pr_id, event_id, visitor, day)
);

-- ============ classifiche, badge, wrapped ============
create table if not exists public.leaderboard_months (
  month date,
  board text check (board in ('users','pr')),
  rank int,
  user_id uuid references public.profiles(id) on delete cascade,
  score numeric,
  details jsonb default '{}',
  primary key (month, board, rank)
);

create table if not exists public.badges (
  user_id uuid references public.profiles(id) on delete cascade,
  code text,
  month date default '2000-01-01',
  awarded_at timestamptz default now(),
  primary key (user_id, code, month)
);

create table if not exists public.wrapped (
  user_id uuid references public.profiles(id) on delete cascade,
  year int,
  data jsonb,
  created_at timestamptz default now(),
  primary key (user_id, year)
);

-- ============ admin: visite, segnalazioni, ricerca automatica ============
create table if not exists public.presence (
  visitor text primary key,
  user_id uuid,
  last_seen timestamptz default now()
);
create table if not exists public.visits (
  day date,
  visitor text,
  primary key (day, visitor)
);
create table if not exists public.reports (
  id bigserial primary key,
  user_id uuid references public.profiles(id) on delete set null,
  kind text check (kind in ('serata','errore')),
  event_id text,
  url text default '',
  body text default '',
  status text default 'nuova' check (status in ('nuova','fatta','scartata')),
  created_at timestamptz default now()
);
create table if not exists public.scrape_runs (
  id bigserial primary key,
  started_at timestamptz default now(),
  source text,
  pages int default 0,
  found int default 0,
  added int default 0,
  updated int default 0,
  skipped int default 0,
  errors text default ''
);

-- ============ sicurezza (RLS) ============
alter table public.venues enable row level security;
alter table public.events enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.friendships enable row level security;
alter table public.going enable row level security;
alter table public.checkins enable row level security;
alter table public.pr_offers enable row level security;
alter table public.pr_clicks enable row level security;
alter table public.leaderboard_months enable row level security;
alter table public.badges enable row level security;
alter table public.wrapped enable row level security;
alter table public.presence enable row level security;
alter table public.visits enable row level security;
alter table public.reports enable row level security;
alter table public.scrape_runs enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
$$;

create or replace function public.are_friends(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friendships where status = 'accepted' and ((a = x and b = y) or (a = y and b = x)))
$$;

drop policy if exists "leggi locali" on public.venues;
create policy "leggi locali" on public.venues for select using (true);
drop policy if exists "admin locali" on public.venues;
create policy "admin locali" on public.venues for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "leggi serate" on public.events;
create policy "leggi serate" on public.events for select using (true);
drop policy if exists "admin serate" on public.events;
create policy "admin serate" on public.events for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "il mio profilo" on public.profiles;
create policy "il mio profilo" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "modifico il mio profilo" on public.profiles;
create policy "modifico il mio profilo" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "vedo i miei ruoli" on public.user_roles;
create policy "vedo i miei ruoli" on public.user_roles for select using (user_id = auth.uid());

drop policy if exists "le mie amicizie" on public.friendships;
create policy "le mie amicizie" on public.friendships for select using (a = auth.uid() or b = auth.uid());
drop policy if exists "tolgo amicizie" on public.friendships;
create policy "tolgo amicizie" on public.friendships for delete using (a = auth.uid() or b = auth.uid());

drop policy if exists "vedo chi va" on public.going;
create policy "vedo chi va" on public.going for select using (user_id = auth.uid() or public.are_friends(user_id, auth.uid()));
drop policy if exists "tolgo ci vado" on public.going;
create policy "tolgo ci vado" on public.going for delete using (user_id = auth.uid());

drop policy if exists "vedo i check-in" on public.checkins;
create policy "vedo i check-in" on public.checkins for select using (user_id = auth.uid() or public.are_friends(user_id, auth.uid()));

drop policy if exists "leggi offerte" on public.pr_offers;
create policy "leggi offerte" on public.pr_offers for select using (true);
drop policy if exists "tolgo offerte" on public.pr_offers;
create policy "tolgo offerte" on public.pr_offers for delete using (pr_id = auth.uid());

drop policy if exists "leggi classifiche" on public.leaderboard_months;
create policy "leggi classifiche" on public.leaderboard_months for select using (true);
drop policy if exists "leggi badge" on public.badges;
create policy "leggi badge" on public.badges for select using (true);
drop policy if exists "il mio wrapped" on public.wrapped;
create policy "il mio wrapped" on public.wrapped for select using (user_id = auth.uid());

drop policy if exists "segnalo" on public.reports;
create policy "segnalo" on public.reports for insert with check (auth.uid() is not null and user_id = auth.uid());
drop policy if exists "admin segnalazioni" on public.reports;
create policy "admin segnalazioni" on public.reports for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin ricerche" on public.scrape_runs;
create policy "admin ricerche" on public.scrape_runs for select using (public.is_admin());
-- presence, visits, pr_clicks: solo tramite le funzioni qui sotto.

-- ============ pre-accesso ============
-- Prima dell'apertura ci si iscrive, si prenota lo username e si riceve la tessera numerata.
-- Le porte le apre l'admin dalla pagina admin, subito o a una data fissata.
create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  open boolean default false,       -- aperto a mano dall'admin
  opens_at timestamptz,             -- apertura programmata (facoltativa)
  opened_at timestamptz             -- quando ha aperto davvero (badge Fondatore assegnati)
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;
alter table public.app_settings enable row level security;
drop policy if exists "leggi porte" on public.app_settings;
create policy "leggi porte" on public.app_settings for select using (true);

alter table public.profiles add column if not exists invited_by uuid references public.profiles(id) on delete set null;
alter table public.profiles add column if not exists card_no int unique;
create sequence if not exists public.card_seq;

-- Numero di tessera e invito non si possono cambiare dal sito: il numero arriva da solo
-- quando scegli lo username, l'invito solo tramite la funzione set_inviter.
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('dula.internal', true), '') <> '1' then
    new.card_no := old.card_no;
    new.invited_by := old.invited_by;
  end if;
  if new.username is not null and new.card_no is null then
    new.card_no := nextval('public.card_seq');
  end if;
  return new;
end $$;
drop trigger if exists dula_profiles_guard on public.profiles;
create trigger dula_profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- Chi aveva già uno username prima di questo aggiornamento riceve la tessera in ordine di iscrizione.
do $$
declare r record;
begin
  for r in select id from public.profiles where username is not null and card_no is null order by created_at loop
    update public.profiles set card_no = null where id = r.id;
  end loop;
end $$;
