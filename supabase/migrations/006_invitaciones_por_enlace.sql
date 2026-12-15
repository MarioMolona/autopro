-- ============================================================================
-- AutoPro · Migración 006 — invitar por enlace temporal (sin depender del correo)
-- REQUIERE la 003 y la 005. Es seguro ejecutarla más de una vez.
-- ============================================================================
-- CÓMO FUNCIONA:
--   1) El admin genera un enlace (rol + vigencia). El enlace trae un código
--      secreto de un solo uso; en la base solo se guarda su huella (hash).
--   2) La persona abre el enlace, escribe nombre, correo y contraseña y crea su
--      cuenta. La función accept_invitation() valida el código y le crea el perfil
--      con el rol de la invitación.
--   3) Una cuenta SIN invitación válida nunca tiene perfil, y sin perfil no puede
--      leer ni escribir nada (migración 005).

create table if not exists invitations (
  id          uuid primary key default gen_random_uuid(),
  "tokenHash" text not null unique,
  role        text not null check (role in ('admin', 'user', 'viewer')),
  note        text,
  "createdBy" text not null references users(id) on delete cascade,
  "expiresAt" timestamptz not null,
  "usedAt"    timestamptz,
  "usedBy"    text,
  "createdAt" timestamptz not null default now()
);

alter table invitations enable row level security;
drop policy if exists invitaciones_leer on invitations;
create policy invitaciones_leer on invitations for select to authenticated using (public.is_admin());
-- Sin políticas de insert/update/delete: solo se escribe con las funciones de abajo.

-- Crear invitación (solo admin). Devuelve el código UNA vez; no se puede recuperar.
create or replace function public.create_invitation(p_role text, p_hours int default 72, p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_token text;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede invitar';
  end if;
  if p_role not in ('admin', 'user', 'viewer') then
    raise exception 'Rol no válido';
  end if;
  if p_hours < 1 or p_hours > 720 then
    raise exception 'La vigencia debe estar entre 1 y 720 horas';
  end if;
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into invitations ("tokenHash", role, note, "createdBy", "expiresAt")
  values (encode(sha256(convert_to(v_token, 'utf8')), 'hex'), p_role, p_note,
          public.app_user_id(), now() + make_interval(hours => p_hours));
  return v_token;
end $$;

-- Aceptar invitación: la ejecuta la persona recién registrada (con su sesión).
create or replace function public.accept_invitation(p_token text, p_full_name text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_inv    invitations%rowtype;
  v_email  text := lower(auth.jwt() ->> 'email');
  v_id     text;
  v_name   text := trim(coalesce(p_full_name, ''));
  v_colors text[] := array['#4A90D9','#38C97A','#F5A623','#E74C3C','#9B59B6','#1ABC9C','#3498DB','#E67E22'];
begin
  if v_email is null then
    raise exception 'Primero crea tu cuenta';
  end if;
  if exists (select 1 from users where lower(email) = v_email) then
    raise exception 'Esta cuenta ya tiene perfil';
  end if;
  if length(v_name) < 2 or length(v_name) > 80 then
    raise exception 'Escribe tu nombre completo';
  end if;

  select * into v_inv from invitations
  where "tokenHash" = encode(sha256(convert_to(coalesce(p_token, ''), 'utf8')), 'hex')
  for update;

  if not found or v_inv."usedAt" is not null or v_inv."expiresAt" < now() then
    raise exception 'La invitación no es válida, ya se usó o venció';
  end if;

  v_id := 'usr-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  insert into users (id, email, "fullName", role, "isActive", "isAiAgent", initials, color)
  values (v_id, v_email, v_name, v_inv.role, true, false,
          upper(left(regexp_replace(v_name, '(^|\s)(\S)\S*', '\2', 'g'), 2)),
          v_colors[1 + floor(random() * array_length(v_colors, 1))::int]);

  update invitations set "usedAt" = now(), "usedBy" = v_id where id = v_inv.id;
  return v_id;
end $$;

-- Solo usuarios con sesión pueden llamarlas (nunca el público anónimo).
revoke execute on function public.create_invitation(text, int, text) from public, anon;
revoke execute on function public.accept_invitation(text, text) from public, anon;
grant  execute on function public.create_invitation(text, int, text) to authenticated;
grant  execute on function public.accept_invitation(text, text) to authenticated;
