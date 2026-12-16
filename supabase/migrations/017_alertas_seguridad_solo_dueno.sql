-- Alertas de seguridad: las generales (nuevos admins, cuentas creadas/borradas, etc.) las recibe SOLO el dueño (Mario),
-- nunca otros usuarios ni otros administradores. Cada persona recibe únicamente avisos sobre SU PROPIA cuenta.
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
    where u.id = 'usr-001' and coalesce(u."isActive", true) and u.id is distinct from v_actor;
  end if;
end $$;
revoke execute on function public.log_audit(text, text, text, jsonb, text) from public, anon, authenticated;

-- Aviso personal a quien cambia su propia cuenta (rol o reactivación), hecho por otra persona.
create or replace function public.notify_own_account_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_msg text;
begin
  if new.role is distinct from old.role then
    v_msg := 'Tu rol en AutoPro cambió de ' || old.role || ' a ' || new.role;
  elsif new."isActive" is distinct from old."isActive" and coalesce(new."isActive", true) then
    v_msg := 'Tu cuenta de AutoPro fue reactivada';
  end if;
  if v_msg is not null and new.id is distinct from public.app_user_id() then
    insert into notifications (id, "userId", type, payload, "isRead", "createdAt")
    values ('notif-' || gen_random_uuid()::text, new.id, 'security', jsonb_build_object('message', v_msg), false, now());
  end if;
  return new;
end $$;
drop trigger if exists trg_notify_own_account on users;
create trigger trg_notify_own_account after update on users
  for each row execute function public.notify_own_account_change();

-- Limpieza: avisos de seguridad generales que ya habían llegado a quien no es el dueño.
delete from notifications where type = 'security' and "userId" <> 'usr-001'
  and coalesce(payload->>'message','') not like 'Tu %';
