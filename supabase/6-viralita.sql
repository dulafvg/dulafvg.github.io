-- Dulà: quante persone vanno a una serata e cosa fa chi arriva sul sito.
-- Si può rilanciare quante volte vuoi. SQL Editor > New query > incolla > Run.

-- Quanti ci vanno, senza dire chi. Sotto le 3 persone non esce niente, così nessuno è riconoscibile.
create or replace function public.going_counts(p_from date, p_to date) returns table (event_id text, n int)
language sql stable security definer set search_path = public as $$
  select g.event_id, count(*)::int from going g join events e on e.id = g.event_id
  where e.night between p_from and p_to group by g.event_id having count(*) >= 3
$$;
revoke all on function public.going_counts(date, date) from public;
grant execute on function public.going_counts(date, date) to anon, authenticated;

-- Contatori del giorno: solo quante volte succede una cosa, mai chi l'ha fatta.
create table if not exists public.passi (
  day date not null,
  what text not null,
  n int not null default 0,
  primary key (day, what)
);
alter table public.passi enable row level security;

create or replace function public.track(p_what text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_what is null or p_what not in ('da_instagram', 'da_tiktok', 'da_google', 'da_amico', 'da_altro', 'apre_serata', 'prova_ci_vado', 'entra', 'ci_vado', 'condivide') then return; end if;
  insert into passi (day, what, n) values ((now() at time zone 'Europe/Rome')::date, p_what, 1)
    on conflict (day, what) do update set n = passi.n + 1;
end $$;
revoke all on function public.track(text) from public;
grant execute on function public.track(text) to anon, authenticated;

create or replace function public.admin_passi() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare today date := (now() at time zone 'Europe/Rome')::date;
begin
  if not is_admin() then raise exception 'Solo per admin'; end if;
  return (select coalesce(jsonb_object_agg(what, jsonb_build_object('oggi', oggi, 'sette', sette)), '{}'::jsonb) from (
    select what, coalesce(sum(n) filter (where day = today), 0) oggi, sum(n) sette from passi where day > today - 7 group by what) t);
end $$;
revoke all on function public.admin_passi() from public, anon;
grant execute on function public.admin_passi() to authenticated;
