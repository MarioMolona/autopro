-- ============================================================================
-- AutoPro · Migración 014 — papelera (30 días), registro de borrados y bucket
-- de respaldos. REQUIERE las migraciones 003 a 006 y 010.
-- Es seguro ejecutarla más de una vez.
-- ============================================================================
-- 1) PAPELERA: borrar una tarjeta o una columna ya no la elimina: la oculta y se
--    puede restaurar durante 30 días. Pasado ese tiempo se borra de verdad.
alter table cards     add column if not exists "deletedAt" timestamptz;
alter table cards     add column if not exists "deletedWithColumn" boolean not null default false;
alter table "columns" add column if not exists "deletedAt" timestamptz;
create index if not exists cards_deleted_idx     on cards ("deletedAt")     where "deletedAt" is not null;
create index if not exists columns_deleted_idx   on "columns" ("deletedAt") where "deletedAt" is not null;

-- Solo un administrador puede mandar a la papelera o restaurar.
-- (Los editores seguían pudiendo "mover" tarjetas, pero no borrarlas.)
create or replace function public.guard_soft_delete()
returns trigger language plpgsql as $$
begin
  if auth.jwt() is null or (auth.jwt() ->> 'role') is distinct from 'authenticated' then
    return new;  -- SQL Editor / sistema
  end if;
  if (new."deletedAt" is distinct from old."deletedAt") and not public.is_admin() then
    raise exception 'Solo un administrador puede borrar o restaurar';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_soft_delete_cards on cards;
create trigger trg_guard_soft_delete_cards before update on cards
  for each row execute function public.guard_soft_delete();
drop trigger if exists trg_guard_soft_delete_columns on "columns";
create trigger trg_guard_soft_delete_columns before update on "columns"
  for each row execute function public.guard_soft_delete();

-- 2) REGISTRO: quién borró o restauró qué (queda en la auditoría de la pestaña Usuarios)
create or replace function public.audit_trash()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new."deletedAt" is distinct from old."deletedAt" then
    if tg_table_name = 'cards' then
      -- Las tarjetas que se van junto con su columna no se anotan una por una.
      if not new."deletedWithColumn" or new."deletedAt" is null then
        perform public.log_audit(case when new."deletedAt" is null then 'card_restored' else 'card_trashed' end,
          'card', new.id, jsonb_build_object('title', new.title));
      end if;
    else
      perform public.log_audit(case when new."deletedAt" is null then 'column_restored' else 'column_trashed' end,
        'column', new.id, jsonb_build_object('name', new.name));
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_audit_trash_cards on cards;
create trigger trg_audit_trash_cards after update on cards
  for each row execute function public.audit_trash();
drop trigger if exists trg_audit_trash_columns on "columns";
create trigger trg_audit_trash_columns after update on "columns"
  for each row execute function public.audit_trash();

-- 3) VACIAR LA PAPELERA: borra de verdad lo que lleva más de N días. Solo admin.
create or replace function public.purge_trash(p_days int default 30)
returns int language plpgsql security definer set search_path = public as $$
declare n int := 0; m int;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede vaciar la papelera';
  end if;
  delete from cards where "deletedAt" is not null and "deletedAt" < now() - make_interval(days => p_days);
  get diagnostics m = row_count; n := n + m;
  delete from "columns" where "deletedAt" is not null and "deletedAt" < now() - make_interval(days => p_days);
  get diagnostics m = row_count; n := n + m;
  return n;
end $$;
revoke execute on function public.purge_trash(int) from public, anon;
grant  execute on function public.purge_trash(int) to authenticated;

-- 4) BUCKET PRIVADO DE RESPALDOS (solo administradores)
insert into storage.buckets (id, name, public)
values ('backups', 'backups', false)
on conflict (id) do update set public = false;

drop policy if exists respaldos_admin_leer  on storage.objects;
drop policy if exists respaldos_admin_subir on storage.objects;
drop policy if exists respaldos_admin_borrar on storage.objects;
create policy respaldos_admin_leer   on storage.objects for select to authenticated
  using (bucket_id = 'backups' and public.is_admin());
create policy respaldos_admin_subir  on storage.objects for insert to authenticated
  with check (bucket_id = 'backups' and public.is_admin());
create policy respaldos_admin_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'backups' and public.is_admin());
