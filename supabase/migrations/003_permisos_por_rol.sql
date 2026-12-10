-- ============================================================================
-- AutoPro · Migración 003 — permisos por rol (seguridad)
-- ============================================================================
-- PROBLEMA: hasta ahora cualquier usuario con sesión podía leer y ESCRIBIR todo
-- desde la API (por ejemplo, crear un perfil de administrador o cambiarse el
-- rol). Los roles solo se respetaban en la pantalla, no en la base de datos.
--
-- QUÉ HACE ESTA MIGRACIÓN (el rol se toma de la tabla users, por correo):
--   users           leer: todos · crear/borrar: admin · editar: admin, o cada
--                   quien su propia fila SIN poder cambiar rol, correo ni estado
--   columns, labels leer: todos · escribir: solo admin
--   cards           leer: todos · crear/editar/mover: admin y editor · borrar: admin
--   card_assignees, card_labels   leer: todos · escribir: admin y editor
--   comments        leer: todos · crear: admin y editor (a su nombre)
--                   · editar/borrar: el autor o un admin
--   notifications   leer/editar/borrar: solo las propias · crear: admin y editor
--   Lectores (viewer): solo lectura, y reciben sus propias notificaciones.
--
-- Es seguro ejecutarla más de una vez. No toca push_subscriptions,
-- notification_prefs, activity_log ni audit_log (siguen como en la 001).
-- ============================================================================

-- 1) FUNCIONES AUXILIARES ---------------------------------------------------
create or replace function public.app_user_id()
returns text language sql stable security definer set search_path = public as $$
  select id from public.users
  where lower(email) = lower(auth.jwt() ->> 'email')
  limit 1
$$;

create or replace function public.app_role()
returns text language sql stable security definer set search_path = public as $$
  select case when coalesce("isActive", true) then role end
  from public.users
  where lower(email) = lower(auth.jwt() ->> 'email')
  limit 1
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'admin', false)
$$;

create or replace function public.can_write()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() in ('admin', 'user'), false)
$$;

-- 2) BORRAR LAS POLÍTICAS ANTERIORES DE ESTAS TABLAS ------------------------
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('users','columns','labels','cards','card_assignees',
                        'card_labels','comments','notifications')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

alter table users          enable row level security;
alter table "columns"      enable row level security;
alter table labels         enable row level security;
alter table cards          enable row level security;
alter table card_assignees enable row level security;
alter table card_labels    enable row level security;
alter table comments       enable row level security;
alter table notifications  enable row level security;

-- 3) USERS ------------------------------------------------------------------
create policy users_leer     on users for select to authenticated using (true);
create policy users_crear    on users for insert to authenticated with check (public.is_admin());
create policy users_borrar   on users for delete to authenticated using (public.is_admin());
create policy users_editar   on users for update to authenticated
  using (public.is_admin() or lower(email) = lower(auth.jwt() ->> 'email'))
  with check (public.is_admin() or lower(email) = lower(auth.jwt() ->> 'email'));

-- Un usuario normal puede editar su perfil, pero NO su rol, correo ni estado.
-- (Desde el SQL Editor de Supabase sí se puede: ahí no hay sesión de usuario.)
create or replace function public.guard_users_update()
returns trigger language plpgsql as $$
begin
  if auth.jwt() is null or (auth.jwt() ->> 'role') is distinct from 'authenticated' then
    return new;
  end if;
  if public.is_admin() then
    return new;
  end if;
  if new.id        is distinct from old.id
  or new.email     is distinct from old.email
  or new.role      is distinct from old.role
  or new."isActive"  is distinct from old."isActive"
  or new."isAiAgent" is distinct from old."isAiAgent" then
    raise exception 'Solo un administrador puede cambiar el rol, el correo o el estado';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_users_update on users;
create trigger trg_guard_users_update before update on users
  for each row execute function public.guard_users_update();

-- 4) COLUMNAS Y ETIQUETAS (solo admin escribe) -------------------------------
create policy columnas_leer    on "columns" for select to authenticated using (true);
create policy columnas_escribir on "columns" for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy etiquetas_leer    on labels for select to authenticated using (true);
create policy etiquetas_escribir on labels for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 5) TARJETAS ---------------------------------------------------------------
create policy tarjetas_leer    on cards for select to authenticated using (true);
create policy tarjetas_crear   on cards for insert to authenticated with check (public.can_write());
create policy tarjetas_borrar  on cards for delete to authenticated using (public.is_admin());
create policy tarjetas_editar  on cards for update to authenticated
  using (public.can_write()) with check (public.can_write());

create policy asignados_leer     on card_assignees for select to authenticated using (true);
create policy asignados_escribir on card_assignees for all to authenticated
  using (public.can_write()) with check (public.can_write());

create policy tarjeta_etiq_leer     on card_labels for select to authenticated using (true);
create policy tarjeta_etiq_escribir on card_labels for all to authenticated
  using (public.can_write()) with check (public.can_write());

-- 6) COMENTARIOS ------------------------------------------------------------
create policy comentarios_leer   on comments for select to authenticated using (true);
create policy comentarios_crear  on comments for insert to authenticated
  with check (public.can_write() and "userId" = public.app_user_id());
create policy comentarios_editar on comments for update to authenticated
  using (public.is_admin() or "userId" = public.app_user_id())
  with check (public.is_admin() or "userId" = public.app_user_id());
create policy comentarios_borrar on comments for delete to authenticated
  using (public.is_admin() or "userId" = public.app_user_id());

-- 7) NOTIFICACIONES ---------------------------------------------------------
create policy notif_leer    on notifications for select to authenticated
  using ("userId" = public.app_user_id());
create policy notif_editar  on notifications for update to authenticated
  using ("userId" = public.app_user_id()) with check ("userId" = public.app_user_id());
create policy notif_borrar  on notifications for delete to authenticated
  using ("userId" = public.app_user_id() or public.is_admin());
create policy notif_crear   on notifications for insert to authenticated
  with check (public.can_write());
