-- ============================================================================
-- AutoPro · Migración 005 — suspender cuentas, última sesión y acceso solo
-- para miembros activos. REQUIERE las migraciones 003 y 004.
-- Es seguro ejecutarla más de una vez.
-- ============================================================================
-- POR QUÉ: hasta ahora cualquier persona con una cuenta de Supabase Auth (aunque
-- no tuviera perfil en AutoPro) podía LEER todos los datos. Con esta migración
-- solo leen y escriben los usuarios que tienen perfil en la tabla users y están
-- activos (isActive = true). Un usuario suspendido queda sin acceso.

-- 1) ÚLTIMA SESIÓN -----------------------------------------------------------
alter table users add column if not exists "lastSeenAt" timestamptz;

-- 2) ¿ES MIEMBRO ACTIVO? ------------------------------------------------------
create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select public.app_role() is not null
$$;

-- 3) LECTURA SOLO PARA MIEMBROS ACTIVOS ----------------------------------------
drop policy if exists users_leer on users;
create policy users_leer on users for select to authenticated
  using (public.is_member() or lower(email) = lower(auth.jwt() ->> 'email'));
  -- (un suspendido puede leer solo su propia fila, para mostrarle el aviso)

drop policy if exists columnas_leer on "columns";
create policy columnas_leer on "columns" for select to authenticated using (public.is_member());

drop policy if exists etiquetas_leer on labels;
create policy etiquetas_leer on labels for select to authenticated using (public.is_member());

drop policy if exists tarjetas_leer on cards;
create policy tarjetas_leer on cards for select to authenticated using (public.is_member());

drop policy if exists asignados_leer on card_assignees;
create policy asignados_leer on card_assignees for select to authenticated using (public.is_member());

drop policy if exists tarjeta_etiq_leer on card_labels;
create policy tarjeta_etiq_leer on card_labels for select to authenticated using (public.is_member());

drop policy if exists comentarios_leer on comments;
create policy comentarios_leer on comments for select to authenticated using (public.is_member());

drop policy if exists subtareas_leer on card_subtasks;
create policy subtareas_leer on card_subtasks for select to authenticated using (public.is_member());

drop policy if exists notif_leer on notifications;
create policy notif_leer on notifications for select to authenticated
  using (public.is_member() and "userId" = public.app_user_id());

-- 4) TABLAS DE LA MIGRACIÓN 001 (estaban abiertas a cualquier sesión) ----------
do $$
declare p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('push_subscriptions', 'notification_prefs', 'activity_log')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

alter table push_subscriptions enable row level security;
alter table notification_prefs  enable row level security;
alter table activity_log        enable row level security;

-- Historial: lo leen los miembros; solo lo escriben los disparadores del sistema.
create policy historial_leer on activity_log for select to authenticated using (public.is_member());

-- Suscripciones push y preferencias: cada quien solo las suyas.
create policy push_propias on push_subscriptions for all to authenticated
  using (public.is_member() and "userId" = public.app_user_id())
  with check (public.is_member() and "userId" = public.app_user_id());

create policy prefs_propias on notification_prefs for all to authenticated
  using (public.is_member() and "userId" = public.app_user_id())
  with check (public.is_member() and "userId" = public.app_user_id());
