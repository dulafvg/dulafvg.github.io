-- Dulà: elenco degli iscritti per il pannello admin (username, nome, email, tessera).
-- Solo chi è admin può leggerlo: per tutti gli altri la funzione si ferma con un errore.
create or replace function public.admin_members() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Solo per admin'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(t) order by t.created_at desc) from (
      select p.username, p.display_name, u.email::text as email,
             case when u.is_anonymous then 'username' else coalesce(u.raw_app_meta_data->>'provider', 'email') end as provider,
             p.card_no, p.home_town, p.age_band, p.created_at, p.last_seen,
             (select i.username from profiles i where i.id = p.invited_by) as inviter
      from profiles p join auth.users u on u.id = p.id
      order by p.created_at desc
      limit 2000
    ) t), '[]'::jsonb);
end $$;
revoke all on function public.admin_members() from public, anon;
grant execute on function public.admin_members() to authenticated;
