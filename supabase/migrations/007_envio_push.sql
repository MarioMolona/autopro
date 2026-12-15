-- ============================================================================
-- AutoPro · Migración 007 — envío de notificaciones push
-- REQUIERE las migraciones 003-006 y la función "send-push" desplegada.
-- Es seguro ejecutarla más de una vez.
-- ============================================================================
-- Cada notificación nueva (mención, asignación, aviso de columna) dispara una
-- llamada a la función send-push, que la entrega a los dispositivos del usuario.

create extension if not exists pg_net with schema extensions;

-- Secreto compartido entre la base y la función. Se genera aquí, nunca sale a
-- ningún cliente (la tabla no tiene políticas: solo la leen funciones del sistema).
create table if not exists push_config (
  id             boolean primary key default true check (id),
  webhook_secret text not null
);
alter table push_config enable row level security;

insert into push_config (id, webhook_secret)
values (true, replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (id) do nothing;

create or replace function public.push_on_notification()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare v_secret text;
begin
  select webhook_secret into v_secret from push_config where id;
  perform net.http_post(
    url     := 'https://kfxnpnwpdgdswvywjnhu.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body    := jsonb_build_object('notificationId', new.id)
  );
  return new;
exception when others then
  -- Un fallo al enviar el push nunca debe impedir que se guarde la notificación.
  return new;
end $$;

drop trigger if exists trg_push_on_notification on notifications;
create trigger trg_push_on_notification after insert on notifications
  for each row execute function public.push_on_notification();
