-- Dulà: funzioni del database. Incolla nel SQL Editor dopo 1-schema.sql e premi Run.

-- ============ visite e "online adesso" ============
create or replace function public.ping(p_visitor text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_visitor is null or length(p_visitor) > 64 then return; end if;
  insert into presence (visitor, user_id, last_seen) values (p_visitor, auth.uid(), now())
    on conflict (visitor) do update set user_id = coalesce(excluded.user_id, presence.user_id), last_seen = now();
  insert into visits (day, visitor) values ((now() at time zone 'Europe/Rome')::date, p_visitor) on conflict do nothing;
  if auth.uid() is not null then update profiles set last_seen = now() where id = auth.uid(); end if;
end $$;

-- ============ profilo ============
create or replace function public.username_free(p_username text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from profiles where username = lower(p_username) and id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'))
$$;

create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then return; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ============ pre-accesso ============
-- Aperto se l'admin ha aperto, oppure se è passata la data di apertura programmata.
create or replace function public.is_open() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select open or (opens_at is not null and opens_at <= now()) from app_settings where id = 1), true)
$$;

create or replace function public.app_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open', is_open(),
    'opens_at', (select opens_at from app_settings where id = 1),
    'members', (select count(*) from profiles where card_no is not null))
$$;

-- La mia tessera: numero, quanti siamo, quanti amici ho portato e la mia posizione tra chi invita.
create or replace function public.my_pass() returns jsonb
language sql stable security definer set search_path = public as $$
  with inv as (
    select invited_by u, count(*) n from profiles where invited_by is not null and card_no is not null group by invited_by
  )
  select jsonb_build_object(
    'card_no', p.card_no,
    'members', (select count(*) from profiles where card_no is not null),
    'invited', coalesce((select n from inv where u = p.id), 0),
    'invite_rank', case when exists (select 1 from inv where u = p.id)
      then (select count(*) + 1 from inv where n > (select n from inv where u = p.id)) end,
    'inviter', (select username from profiles where id = p.invited_by))
  from profiles p where p.id = auth.uid()
$$;

-- Chi ti ha invitato. Si può fare una volta sola, entro 3 giorni dall'iscrizione.
create or replace function public.set_inviter(p_username text) returns text
language plpgsql security definer set search_path = public as $$
declare v uuid; me profiles;
begin
  if auth.uid() is null then return 'Accedi prima.'; end if;
  select * into me from profiles where id = auth.uid();
  if me.invited_by is not null then return 'già fatto'; end if;
  if me.created_at < now() - interval '3 days' then return 'troppo tardi'; end if;
  select id into v from profiles where username = lower(trim(both '@' from p_username));
  if v is null or v = auth.uid() then return 'non valido'; end if;
  perform set_config('dula.internal', '1', true);
  update profiles set invited_by = v where id = auth.uid();
  return 'ok';
end $$;

-- All'apertura: badge Fondatore a chi si è iscritto prima, badge Apripista ai 10 che hanno portato più amici.
create or replace function public.award_founders(p_at timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into badges (user_id, code) select id, 'fondatore' from profiles where card_no is not null and created_at < p_at
    on conflict do nothing;
  insert into badges (user_id, code)
    select u, 'apripista' from (
      select invited_by u, count(*) n, min(created_at) t from profiles
      where invited_by is not null and card_no is not null and created_at < p_at group by invited_by
      order by n desc, t asc limit 10) x
    on conflict do nothing;
  update app_settings set opened_at = coalesce(opened_at, p_at) where id = 1;
end $$;

create or replace function public.admin_open(p_open boolean, p_opens_at timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s app_settings;
begin
  if not is_admin() then raise exception 'Solo per admin'; end if;
  update app_settings set open = p_open, opens_at = case when p_open then opens_at else p_opens_at end where id = 1;
  select * into s from app_settings where id = 1;
  if is_open() and s.opened_at is null then perform award_founders(now()); end if;
  return app_state();
end $$;

-- ============ ci vado, check-in ============
create or replace function public.go(p_event text, p_on boolean, p_pr text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_pr uuid;
begin
  if auth.uid() is null then raise exception 'Accedi prima'; end if;
  if not is_open() and not is_admin() then raise exception 'Dulà apre presto'; end if;
  if not p_on then delete from going where user_id = auth.uid() and event_id = p_event; return; end if;
  select id into v_pr from profiles where pr_handle = lower(p_pr) and id <> auth.uid();
  insert into going (user_id, event_id, via_pr) values (auth.uid(), p_event, v_pr)
    on conflict (user_id, event_id) do update set via_pr = coalesce(going.via_pr, excluded.via_pr);
end $$;

-- Il check-in conta solo se sei entro 300 m dal locale e durante la serata.
create or replace function public.check_in(p_event text, p_lat double precision, p_lon double precision) returns text
language plpgsql security definer set search_path = public as $$
declare e record; d double precision;
begin
  if auth.uid() is null then return 'Accedi prima.'; end if;
  if not is_open() and not is_admin() then return 'Il check-in si sblocca quando Dulà apre.'; end if;
  select ev.*, v.lat, v.lon into e from events ev join venues v on v.id = ev.venue_id where ev.id = p_event;
  if not found then return 'Serata non trovata.'; end if;
  if e.cancelled then return 'Questa serata è annullata.'; end if;
  if now() < e.starts_at - interval '1 hour' or now() > e.ends_at + interval '1 hour' then
    return 'Il check-in si apre un''ora prima dell''inizio e si chiude un''ora dopo la fine.';
  end if;
  d := 6371000 * 2 * asin(sqrt(power(sin(radians(p_lat - e.lat) / 2), 2) + cos(radians(e.lat)) * cos(radians(p_lat)) * power(sin(radians(p_lon - e.lon) / 2), 2)));
  if d > 300 then return 'Sei a ' || round(d) || ' m dal locale: avvicinati a meno di 300 m.'; end if;
  insert into checkins (user_id, event_id, via_pr)
    values (auth.uid(), p_event, (select via_pr from going where user_id = auth.uid() and event_id = p_event))
    on conflict (user_id, event_id) do nothing;
  insert into going (user_id, event_id) values (auth.uid(), p_event) on conflict do nothing;
  return 'ok';
end $$;

create or replace function public.friends_going(p_from date, p_to date) returns table (event_id text, user_id uuid, display_name text, avatar jsonb)
language sql stable security definer set search_path = public as $$
  select g.event_id, p.id, coalesce(nullif(p.display_name, ''), p.username), p.avatar
  from going g join events e on e.id = g.event_id join profiles p on p.id = g.user_id
  where e.night between p_from and p_to and are_friends(g.user_id, auth.uid())
$$;

-- ============ amici ============
create or replace function public.add_friend(p_username text) returns text
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null then return 'Accedi prima.'; end if;
  select id into v from profiles where username = lower(trim(both '@' from p_username));
  if v is null then return 'Nessuno con questo username.'; end if;
  if v = auth.uid() then return 'Sei tu.'; end if;
  if exists (select 1 from friendships where ((a = auth.uid() and b = v) or (a = v and b = auth.uid())) and status = 'accepted') then
    return 'Siete già amici.';
  end if;
  if exists (select 1 from friendships where a = auth.uid() and b = v) then
    return 'Richiesta già inviata.';
  end if;
  if exists (select 1 from friendships where a = v and b = auth.uid()) then
    update friendships set status = 'accepted' where a = v and b = auth.uid();
    return 'ok';
  end if;
  insert into friendships (a, b) values (auth.uid(), v);
  return 'ok';
end $$;

create or replace function public.answer_friend(p_user uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_accept then update friendships set status = 'accepted' where a = p_user and b = auth.uid();
  else delete from friendships where a = p_user and b = auth.uid(); end if;
end $$;

create or replace function public.my_friends() returns table (user_id uuid, username text, display_name text, avatar jsonb, status text, incoming boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar, f.status, f.b = auth.uid()
  from friendships f join profiles p on p.id = case when f.a = auth.uid() then f.b else f.a end
  where f.a = auth.uid() or f.b = auth.uid()
$$;

-- ============ PR ============
create or replace function public.become_pr(p_handle text) returns text
language plpgsql security definer set search_path = public as $$
declare h text := lower(trim(both '@' from p_handle));
begin
  if auth.uid() is null then return 'Accedi prima.'; end if;
  if h !~ '^[a-z0-9._]{3,20}$' then return 'Usa da 3 a 20 tra lettere, numeri, punto e trattino basso.'; end if;
  if exists (select 1 from profiles where pr_handle = h and id <> auth.uid()) then return 'Questo nome da PR è già preso.'; end if;
  update profiles set pr_handle = h, pr_since = coalesce(pr_since, now()) where id = auth.uid();
  return 'ok';
end $$;

create or replace function public.set_offer(p_event text, p_price text) returns void
language plpgsql security definer set search_path = public as $$
declare n numeric;
begin
  if not exists (select 1 from profiles where id = auth.uid() and pr_handle is not null) then raise exception 'Solo per i PR'; end if;
  if coalesce(trim(p_price), '') = '' then delete from pr_offers where pr_id = auth.uid() and event_id = p_event; return; end if;
  n := nullif(replace(substring(p_price from '[0-9]+(?:[.,][0-9]+)?'), ',', '.'), '')::numeric;
  if p_price ~* 'gratis|omaggio|free' then n := 0; end if;
  insert into pr_offers (pr_id, event_id, price, price_eur) values (auth.uid(), p_event, left(p_price, 80), n)
    on conflict (pr_id, event_id) do update set price = excluded.price, price_eur = excluded.price_eur, created_at = now();
end $$;

create or replace function public.pr_click(p_handle text, p_event text, p_visitor text) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select id into v from profiles where pr_handle = lower(p_handle);
  if v is null or v = auth.uid() or p_visitor is null then return; end if;
  if not exists (select 1 from events where id = p_event) then return; end if;
  insert into pr_clicks (pr_id, event_id, visitor) values (v, p_event, left(p_visitor, 64)) on conflict do nothing;
end $$;

create or replace function public.offers_for(p_event text) returns table (handle text, display_name text, avatar jsonb, price text, price_eur numeric)
language sql stable security definer set search_path = public as $$
  select p.pr_handle, coalesce(nullif(p.display_name, ''), p.username), p.avatar, o.price, o.price_eur
  from pr_offers o join profiles p on p.id = o.pr_id
  where o.event_id = p_event and p.pr_handle is not null
  order by o.price_eur nulls last, o.created_at
$$;

-- ============ classifiche del mese ============
-- Serate: conta i check-in verificati del mese. A parità vince chi ha girato più locali.
create or replace function public.board_users(p_month date, p_friends boolean default false)
returns table (rank bigint, user_id uuid, username text, display_name text, avatar jsonb, nights bigint, venues bigint)
language sql stable security definer set search_path = public as $$
  with c as (
    select ch.user_id, count(*) n, count(distinct e.venue_id) v, max(ch.created_at) last_at
    from checkins ch join events e on e.id = ch.event_id
    where e.night >= p_month and e.night < (p_month + interval '1 month')::date
    group by ch.user_id
  )
  select row_number() over (order by c.n desc, c.v desc, c.last_at asc), p.id, p.username,
         coalesce(nullif(p.display_name, ''), p.username), p.avatar, c.n, c.v
  from c join profiles p on p.id = c.user_id
  where p.username is not null and (not p_friends or p.id = auth.uid() or are_friends(p.id, auth.uid()))
  order by 1 limit 100
$$;

-- PR: 1 punto per click unico, 5 per chi mette "Ci vado" dal suo link, 15 per chi entra davvero (check-in).
create or replace function public.board_pr(p_month date)
returns table (rank bigint, user_id uuid, handle text, display_name text, avatar jsonb, clicks bigint, liste bigint, entrati bigint, points bigint, best_price numeric)
language sql stable security definer set search_path = public as $$
  with m as (select p_month a, (p_month + interval '1 month')::date b),
  k as (select pr_id, count(*) n from pr_clicks, m where day >= m.a and day < m.b group by pr_id),
  l as (select via_pr pr_id, count(*) n from going g join events e on e.id = g.event_id, m where g.via_pr is not null and e.night >= m.a and e.night < m.b group by via_pr),
  i as (select via_pr pr_id, count(*) n from checkins c join events e on e.id = c.event_id, m where c.via_pr is not null and e.night >= m.a and e.night < m.b group by via_pr),
  o as (select pr_id, min(price_eur) n from pr_offers o join events e on e.id = o.event_id, m where e.night >= m.a and e.night < m.b group by pr_id),
  s as (
    select p.id, p.pr_handle, coalesce(nullif(p.display_name, ''), p.username) dn, p.avatar,
           coalesce(k.n, 0) clicks, coalesce(l.n, 0) liste, coalesce(i.n, 0) entrati,
           coalesce(k.n, 0) + 5 * coalesce(l.n, 0) + 15 * coalesce(i.n, 0) points, o.n best, p.pr_since
    from profiles p left join k on k.pr_id = p.id left join l on l.pr_id = p.id left join i on i.pr_id = p.id left join o on o.pr_id = p.id
    where p.pr_handle is not null
  )
  select row_number() over (order by points desc, entrati desc, pr_since asc), id, pr_handle, dn, avatar, clicks, liste, entrati, points, best
  from s order by 1 limit 100
$$;

create or replace function public.pr_dashboard(p_month date) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select to_jsonb(b) from board_pr(p_month) b where b.user_id = auth.uid()), '{}'::jsonb)
    || jsonb_build_object('total', (select count(*) from profiles where pr_handle is not null))
$$;

-- La lista del PR: chi ha scelto me per le prossime serate (nome e se è entrato).
create or replace function public.pr_list() returns table (event_id text, display_name text, checked boolean)
language sql stable security definer set search_path = public as $$
  select g.event_id, coalesce(nullif(p.display_name, ''), p.username),
         exists (select 1 from checkins c where c.user_id = g.user_id and c.event_id = g.event_id)
  from going g join events e on e.id = g.event_id join profiles p on p.id = g.user_id
  where g.via_pr = auth.uid() and e.night >= (now() at time zone 'Europe/Rome')::date - 1
  order by e.starts_at, 2
$$;

-- Chiude il mese: salva le classifiche e assegna i badge. Si può chiamare più volte.
create or replace function public.close_month(p_month date) returns void
language plpgsql security definer set search_path = public as $$
declare w uuid;
begin
  if exists (select 1 from leaderboard_months where month = p_month) then return; end if;
  insert into leaderboard_months (month, board, rank, user_id, score, details)
    select p_month, 'users', b.rank, b.user_id, b.nights, jsonb_build_object('venues', b.venues) from board_users(p_month) b;
  insert into leaderboard_months (month, board, rank, user_id, score, details)
    select p_month, 'pr', b.rank, b.user_id, b.points, jsonb_build_object('clicks', b.clicks, 'liste', b.liste, 'entrati', b.entrati, 'best_price', b.best_price)
    from board_pr(p_month) b where b.points > 0;
  insert into badges (user_id, code, month) select user_id, case when rank = 1 then 'notte_oro' else 'notte_podio' end, p_month
    from leaderboard_months where month = p_month and board = 'users' and rank <= 3 on conflict do nothing;
  insert into badges (user_id, code, month) select user_id, case when rank = 1 then 'pr_mese' else 'pr_podio' end, p_month
    from leaderboard_months where month = p_month and board = 'pr' and rank <= 3 on conflict do nothing;
  select user_id into w from leaderboard_months
    where month = p_month and board = 'pr' and rank <= 20 and (details->>'best_price') is not null and (details->>'entrati')::int >= 1
    order by (details->>'best_price')::numeric asc, rank asc limit 1;
  if w is not null then insert into badges (user_id, code, month) values (w, 'pr_prezzo', p_month) on conflict do nothing; end if;
end $$;

-- ============ Wrapped ============
create or replace function public.wrapped_for(p_user uuid, p_year int) returns jsonb
language sql stable security definer set search_path = public as $$
  with c as (
    select ch.event_id, ch.created_at at time zone 'Europe/Rome' lt, e.title, e.night, e.kind, e.genres, v.id vid, v.name vname, v.town, v.prov
    from checkins ch join events e on e.id = ch.event_id join venues v on v.id = e.venue_id
    where ch.user_id = p_user and extract(year from e.night) = p_year
  ), g as (
    select e.id, e.title, e.night, e.kind, e.genres, v.id vid, v.name vname, v.town, v.prov
    from going gg join events e on e.id = gg.event_id join venues v on v.id = e.venue_id
    where gg.user_id = p_user and extract(year from e.night) = p_year and e.night < (now() at time zone 'Europe/Rome')::date
  )
  select jsonb_build_object(
    'year', p_year,
    'checkins', (select count(*) from c),
    'going', (select count(*) from g),
    'nights', greatest((select count(*) from c), (select count(*) from g)),
    'venues', (select count(distinct vid) from g),
    'provinces', (select count(distinct prov) from g),
    'top_venue', (select jsonb_build_object('name', vname, 'town', town, 'n', count(*)) from g group by vid, vname, town order by count(*) desc, max(night) desc limit 1),
    'kinds', (select coalesce(jsonb_object_agg(kind, n), '{}') from (select kind, count(*) n from g group by kind) k),
    'genres', (select coalesce(jsonb_object_agg(x, n), '{}') from (select x, count(*) n from g, unnest(genres) x group by x) k),
    'months', (select jsonb_agg(coalesce(x.n, 0) order by m) from generate_series(1, 12) m left join (select extract(month from night)::int mm, count(*) n from g group by 1) x on x.mm = m),
    'latest', (select to_char(lt, 'HH24:MI') from c where extract(hour from lt) < 7 order by lt::time desc limit 1),
    'first', (select jsonb_build_object('title', title, 'venue', vname, 'night', night) from g order by night asc limit 1),
    'crew', (select jsonb_build_object('name', coalesce(nullif(p.display_name, ''), p.username), 'n', count(*))
             from going me join going o on o.event_id = me.event_id and o.user_id <> me.user_id
             join events e on e.id = me.event_id join profiles p on p.id = o.user_id
             where me.user_id = p_user and extract(year from e.night) = p_year and are_friends(me.user_id, o.user_id)
             group by p.id, p.display_name, p.username order by count(*) desc limit 1),
    'best_rank', (select min(rank) from leaderboard_months where board = 'users' and user_id = p_user and extract(year from month) = p_year),
    'badges', (select count(*) from badges where user_id = p_user and extract(year from awarded_at) = p_year)
  )
$$;

create or replace function public.my_wrapped(p_year int) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select data from wrapped where user_id = auth.uid() and year = p_year), wrapped_for(auth.uid(), p_year))
$$;

create or replace function public.build_wrapped(p_year int) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into wrapped (user_id, year, data)
    select distinct g.user_id, p_year, wrapped_for(g.user_id, p_year)
    from going g join events e on e.id = g.event_id where extract(year from e.night) = p_year
  on conflict (user_id, year) do update set data = excluded.data, created_at = now();
end $$;

-- ============ lavoro automatico di ogni notte ============
create or replace function public.dula_daily() returns void
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Europe/Rome')::date;
begin
  perform close_month((date_trunc('month', today) - interval '1 month')::date);
  if extract(month from today) = 1 and extract(day from today) <= 7 then
    perform build_wrapped(extract(year from today)::int - 1);
  end if;
  delete from presence where last_seen < now() - interval '2 days';
  delete from visits where day < today - 400;
  -- apertura programmata passata: assegna i badge del pre-accesso
  if (select opened_at is null and opens_at is not null and opens_at <= now() from app_settings where id = 1) then
    perform award_founders((select opens_at from app_settings where id = 1));
  end if;
end $$;

-- Ogni 10 minuti controlla se è arrivata l'ora dell'apertura programmata.
create or replace function public.dula_gate() returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select opened_at is null and opens_at is not null and opens_at <= now() from app_settings where id = 1) then
    perform award_founders((select opens_at from app_settings where id = 1));
  end if;
end $$;
select cron.schedule('dula-apertura', '*/10 * * * *', 'select public.dula_gate()');

select cron.schedule('dula-ogni-notte', '20 0 * * *', 'select public.dula_daily()');

-- ============ admin ============
create or replace function public.admin_exists() returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from user_roles where role = 'admin') $$;

-- Il primo che lo chiama diventa admin. Dopo non funziona più per nessuno.
create or replace function public.claim_admin() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or exists (select 1 from user_roles where role = 'admin') then return false; end if;
  insert into user_roles (user_id, role) values (auth.uid(), 'admin');
  return true;
end $$;

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare today date := (now() at time zone 'Europe/Rome')::date; r jsonb;
begin
  if not is_admin() then raise exception 'Solo per admin'; end if;
  select jsonb_build_object(
    'online', (select count(*) from presence where last_seen > now() - interval '3 minutes'),
    'online_users', (select count(distinct user_id) from presence where user_id is not null and last_seen > now() - interval '3 minutes'),
    'visitors_today', (select count(*) from visits where day = today),
    'users', (select count(*) from profiles),
    'users_today', (select count(*) from profiles where (created_at at time zone 'Europe/Rome')::date = today),
    'users_7d', (select count(*) from profiles where created_at > now() - interval '7 days'),
    'active_today', (select count(*) from profiles where (last_seen at time zone 'Europe/Rome')::date = today),
    'prs', (select count(*) from profiles where pr_handle is not null),
    'checkins_month', (select count(*) from checkins where created_at >= date_trunc('month', now())),
    'days', (select jsonb_agg(jsonb_build_object('d', d, 'users', (select count(*) from profiles where (created_at at time zone 'Europe/Rome')::date = d), 'visits', (select count(*) from visits where day = d)) order by d)
             from (select (today - s)::date d from generate_series(0, 29) s) x),
    'top_events', (select coalesce(jsonb_agg(t), '[]') from (select e.title, v.name venue, e.night, count(*) n from going g join events e on e.id = g.event_id join venues v on v.id = e.venue_id
                   where e.night >= today group by e.id, e.title, v.name, e.night order by n desc limit 8) t),
    'runs', (select coalesce(jsonb_agg(t), '[]') from (select * from scrape_runs order by started_at desc limit 6) t),
    'reports', (select coalesce(jsonb_agg(t), '[]') from (select r.id, r.kind, r.event_id, r.url, r.body, r.created_at from reports r where status = 'nuova' order by created_at desc limit 30) t),
    'events_upcoming', (select count(*) from events where night >= today and not cancelled),
    'gate', (select jsonb_build_object('open', is_open(), 'manual', open, 'opens_at', opens_at, 'opened_at', opened_at) from app_settings where id = 1),
    'members', (select count(*) from profiles where card_no is not null),
    'invited', (select count(*) from profiles where invited_by is not null and card_no is not null),
    'inviters', (select coalesce(jsonb_agg(t), '[]') from (select p.username, p.display_name, count(*) n from profiles i join profiles p on p.id = i.invited_by
                 where i.card_no is not null group by p.id, p.username, p.display_name order by n desc limit 10) t)
  ) into r;
  return r;
end $$;

-- Le funzioni interne le lancia solo il lavoro automatico di ogni notte, mai il sito.
revoke execute on function public.close_month(date), public.build_wrapped(int), public.dula_daily(), public.wrapped_for(uuid, int),
  public.award_founders(timestamptz), public.dula_gate() from public, anon, authenticated;
