-- ============================================================================
-- AutoPro · Migración 010 — verificación en dos pasos (2FA) obligatoria para
-- quien la active, registro de auditoría y alertas de seguridad.
-- REQUIERE las migraciones 003 a 006. Es seguro ejecutarla más de una vez.
-- ============================================================================

-- 1) 2FA: SI UNA CUENTA ACTIVÓ LA VERIFICACIÓN EN DOS PASOS, SU CONTRASEÑA SOLA
--    YA NO ABRE NADA ------------------------------------------------------------
-- Quien tenga un factor verificado solo recibe permisos con una sesión "aal2"
-- (contraseña + código). Con una sesión de solo contraseña (aal1) la base la
-- trata como si no tuviera acceso. Así, aunque roben la contraseña de un admin
-- con 2FA, no pueden leer ni cambiar nada.
create or replace function public.mfa_ok()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select case
    when exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
      then coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    else true
  end
$$;

create or replace function public.app_role()
returns text language sql stable security definer set search_path = public as $$
  select case when coalesce("isActive", true) and public.mfa_ok() then role end
  from public.users
  where lower(email) = lower(auth.jwt() ->> 'email')
  limit 1
$$;

-- 2) REGISTRO DE AUDITORÍA --------------------------------------------------------
-- (audit_log ya existe desde la 001) Si se borra a un usuario, su historial se
-- conserva sin autor en vez de impedir el borrado.
do $$
declare c record;
begin
  for c in
    select conrelid::regclass::text as tbl, conname
    from pg_constraint
    where contype = 'f'
      and conrelid in ('public.audit_log'::regclass, 'public.activity_log'::regclass)
      and confrelid = 'public.users'::regclass
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;
alter table audit_log    add constraint audit_log_actor_fk    foreign key ("actorId") references users(id) on delete set null;
alter table activity_log add constraint activity_log_actor_fk foreign key ("actorId") references users(id) on delete set null;

alter table audit_log enable row level security;
drop policy if exists auditoria_leer on audit_log;
create policy auditoria_leer on audit_log for select to authenticated using (public.is_admin());
-- Sin políticas de escritura: solo la escriben las funciones del sistema (de abajo).

-- Anota el evento y, si trae mensaje, avisa a los administradores (menos a quien lo hizo).
create or replace function public.log_audit(p_action text, p_type text, p_id text, p_meta jsonb, p_alert text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_actor text := public.app_user_id();
begin
  insert into audit_log ("actorId", action, "resourceType", "resourceId", "metadataJson")
  values (v_actor, p_action, p_type, p_id, p_meta);

  if p_alert is not null then
    insert into notifications (id, "userId", type, payload, "isRead", "createdAt")
    select 'notif-' || gen_random_uuid()::text, u.id, 'security',
           jsonb_build_object('message', p_alert), false, now()
    from users u
    where u.role = 'admin' and coalesce(u."isActive", true) and u.id is distinct from v_actor;
  end if;
end $$;
revoke execute on function public.log_audit(text, text, text, jsonb, text) from public, anon, authenticated;

create or replace function public.audit_users()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_audit('user_created', 'user', new.id,
      jsonb_build_object('role', new.role, 'name', new."fullName"),
      case when new.role = 'admin' then '⚠️ Se creó un NUEVO ADMINISTRADOR: ' || new."fullName"
           else 'Se sumó al equipo: ' || new."fullName" || ' (' || new.role || ')' end);
  elsif tg_op = 'UPDATE' then
    if new.role is distinct from old.role then
      perform public.log_audit('role_changed', 'user', new.id,
        jsonb_build_object('from', old.role, 'to', new.role, 'name', new."fullName"),
        '⚠️ Cambio de rol: ' || new."fullName" || ' pasó de ' || old.role || ' a ' || new.role);
    end if;
    if new."isActive" is distinct from old."isActive" then
      perform public.log_audit(case when new."isActive" then 'user_reactivated' else 'user_suspended' end, 'user', new.id,
        jsonb_build_object('name', new."fullName"),
        case when new."isActive" then 'Cuenta reactivada: ' else 'Cuenta suspendida: ' end || new."fullName");
    end if;
  elsif tg_op = 'DELETE' then
    perform public.log_audit('user_deleted', 'user', old.id,
      jsonb_build_object('name', old."fullName", 'role', old.role),
      '⚠️ Se eliminó la cuenta de ' || old."fullName");
    return old;
  end if;
  return new;
end $$;
drop trigger if exists trg_audit_users on users;
create trigger trg_audit_users after insert or update or delete on users
  for each row execute function public.audit_users();

create or replace function public.audit_invitations()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_audit('invitation_created', 'invitation', new.id::text,
      jsonb_build_object('role', new.role, 'expiresAt', new."expiresAt"),
      case when new.role = 'admin' then '⚠️ Se generó una invitación de ADMINISTRADOR' else null end);
  elsif tg_op = 'UPDATE' and new."usedAt" is not null and old."usedAt" is null then
    perform public.log_audit('invitation_used', 'invitation', new.id::text,
      jsonb_build_object('role', new.role, 'usedBy', new."usedBy"), null);
  end if;
  return new;
end $$;
drop trigger if exists trg_audit_invitations on invitations;
create trigger trg_audit_invitations after insert or update on invitations
  for each row execute function public.audit_invitations();
