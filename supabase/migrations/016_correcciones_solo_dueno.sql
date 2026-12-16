-- Las correcciones a la app solo las puede ESCRIBIR el dueño (Mario). Otros administradores
-- (y la cuenta de Claude) pueden leer la cola y actualizar el estado, pero no crear ni cambiar órdenes.
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() and public.app_user_id() = 'usr-001'
$$;
revoke execute on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

drop policy if exists correcciones_admin on fix_requests;
drop policy if exists correcciones_leer on fix_requests;
drop policy if exists correcciones_crear on fix_requests;
drop policy if exists correcciones_estado on fix_requests;
drop policy if exists correcciones_borrar on fix_requests;
create policy correcciones_leer   on fix_requests for select to authenticated using (public.is_admin());
create policy correcciones_crear  on fix_requests for insert to authenticated with check (public.is_owner());
create policy correcciones_estado on fix_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy correcciones_borrar on fix_requests for delete to authenticated using (public.is_owner());

create or replace function public.guard_fix_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.title, new.body, new.mode, new."createdBy", new."reportIds")
     is distinct from (old.title, old.body, old.mode, old."createdBy", old."reportIds")
     and not public.is_owner() then
    raise exception 'Solo el dueño puede cambiar el contenido de una corrección';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_fix_request on fix_requests;
create trigger trg_guard_fix_request before update on fix_requests
  for each row execute function public.guard_fix_request();
