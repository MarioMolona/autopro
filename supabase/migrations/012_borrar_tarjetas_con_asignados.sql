-- ============================================================================
-- AutoPro · Migración 012 — arreglo: borrar tarjetas (o columnas) con asignados
-- ============================================================================
-- Error corregido: al borrar una tarjeta que tenía personas asignadas, la base
-- fallaba con "activity_log violates foreign key constraint": el disparador de
-- asignaciones (migración 004) intentaba anotar "se quitó a X" en el historial
-- de una tarjeta que justo se estaba eliminando.
-- Ahora, si la tarjeta ya no existe, no se anota nada. Quitar a alguien de una
-- tarjeta que sigue existiendo se sigue registrando igual.
-- Es seguro ejecutarla más de una vez.

create or replace function public.on_assignee_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_actor text := public.app_user_id();
  v_card  text := coalesce(new."cardId", old."cardId");
  v_title text;
  v_actor_name text;
begin
  if tg_op = 'INSERT' then
    insert into activity_log("cardId","actorId","actionType","newValue")
    values (v_card, v_actor, 'assignee_added', jsonb_build_object('userId', new."userId"));

    if new."userId" is distinct from v_actor then
      select title into v_title from cards where id = v_card;
      select "fullName" into v_actor_name from users where id = v_actor;
      insert into notifications(id, "userId", type, payload, "isRead", "createdAt")
      values ('notif-' || gen_random_uuid()::text, new."userId", 'assignment',
              jsonb_build_object('cardId', v_card, 'cardTitle', v_title,
                                 'assignedBy', coalesce(v_actor_name, 'Sistema')),
              false, now());
    end if;
    return new;
  else
    -- Si la tarjeta se está borrando (en cascada), no hay historial que anotar.
    if exists (select 1 from cards where id = v_card) then
      insert into activity_log("cardId","actorId","actionType","oldValue")
      values (v_card, v_actor, 'assignee_removed', jsonb_build_object('userId', old."userId"));
    end if;
    return old;
  end if;
end $$;
