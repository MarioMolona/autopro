-- ============================================================================
-- AutoPro · Migración 009 — reportes de problemas, cola de correcciones y
-- autor de las subtareas. REQUIERE las migraciones 003 a 006.
-- Es seguro ejecutarla más de una vez.
-- ============================================================================
-- QUIÉN VE QUÉ:
--   problem_reports  (bandeja de entrada)   crear: cualquier miembro activo (a su nombre)
--                                           leer / marcar / borrar: SOLO administradores
--   fix_requests     (cola para Claude)     todo: SOLO administradores
-- Quien envía un reporte no puede leerlo después; solo lo ve el admin.

-- 1) AUTOR DE LAS SUBTAREAS -------------------------------------------------
alter table card_subtasks add column if not exists "createdBy" text references users(id) on delete set null;
alter table card_subtasks alter column "createdBy" set default public.app_user_id();

-- 2) BANDEJA DE ENTRADA DE REPORTES --------------------------------------------
create table if not exists problem_reports (
  id          uuid primary key default gen_random_uuid(),
  "authorId"  text not null default public.app_user_id() references users(id) on delete cascade,
  subject     text not null check (char_length(subject) between 3 and 120),
  body        text not null check (char_length(body) between 5 and 4000),
  status      text not null default 'new' check (status in ('new', 'read', 'archived')),
  "createdAt" timestamptz not null default now()
);
create index if not exists problem_reports_status_idx on problem_reports (status, "createdAt" desc);

alter table problem_reports enable row level security;
drop policy if exists reportes_crear on problem_reports;
drop policy if exists reportes_admin_leer on problem_reports;
drop policy if exists reportes_admin_editar on problem_reports;
drop policy if exists reportes_admin_borrar on problem_reports;
create policy reportes_crear on problem_reports for insert to authenticated
  with check (public.is_member() and "authorId" = public.app_user_id() and status = 'new');
create policy reportes_admin_leer on problem_reports for select to authenticated using (public.is_admin());
create policy reportes_admin_editar on problem_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy reportes_admin_borrar on problem_reports for delete to authenticated using (public.is_admin());

-- Máximo 10 reportes por persona y hora (evita spam).
create or replace function public.limit_reports()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from problem_reports
      where "authorId" = new."authorId" and "createdAt" > now() - interval '1 hour') >= 10 then
    raise exception 'Enviaste demasiados reportes seguidos. Intenta de nuevo en una hora.';
  end if;
  return new;
end $$;
drop trigger if exists trg_limit_reports on problem_reports;
create trigger trg_limit_reports before insert on problem_reports
  for each row execute function public.limit_reports();

-- 3) COLA DE CORRECCIONES PARA CLAUDE (solo admin) ------------------------------
create table if not exists fix_requests (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 3 and 120),
  body         text not null check (char_length(body) between 5 and 8000),
  mode         text not null default 'night' check (mode in ('night', 'now')),
  status       text not null default 'pending' check (status in ('pending', 'working', 'done', 'failed')),
  "reportIds"  uuid[] not null default '{}',
  "createdBy"  text not null default public.app_user_id() references users(id),
  "createdAt"  timestamptz not null default now(),
  "startedAt"  timestamptz,
  "finishedAt" timestamptz,
  "resultNote" text
);
create index if not exists fix_requests_status_idx on fix_requests (status, mode, "createdAt");

alter table fix_requests enable row level security;
drop policy if exists correcciones_admin on fix_requests;
create policy correcciones_admin on fix_requests for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
