-- ============================================================================
-- AutoPro · Migración 004 — subtareas, historial, avisos de asignación y regla
-- por columna. REQUIERE haber corrido antes la 003 (usa sus funciones).
-- Es seguro ejecutarla más de una vez.
-- ============================================================================

-- 1) SUBTAREAS (lista de tareas dentro de la tarjeta) ----------------------
create table if not exists card_subtasks (
  id          uuid primary key default gen_random_uuid(),
  "cardId"    text not null references cards(id) on delete cascade,
  title       text not null,
  "isDone"    boolean not null default false,
  position    int not null default 0,
  "createdAt" timestamptz not null default now()
);
create index if not exists card_subtasks_card_idx on card_subtasks ("cardId", position);

alter table card_subtasks enable row level security;
drop policy if exists subtareas_leer on card_subtasks;
drop policy if exists subtareas_escribir on card_subtasks;
create policy subtareas_leer on card_subtasks for select to authenticated using (true);
create policy subtareas_escribir on card_subtasks for all to authenticated
  using (public.can_write()) with check (public.can_write());

-- Mantiene los contadores de la tarjeta (2/5) siempre correctos.
create or replace function public.sync_subtask_counts()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_card text := coalesce(new."cardId", old."cardId");
begin
  update cards set
    "subtasksTotal" = (select count(*) from card_subtasks where "cardId" = v_card),
    "subtasksDone"  = (select count(*) from card_subtasks where "cardId" = v_card and "isDone")
  where id = v_card;
  return null;
end $$;

drop trigger if exists trg_subtask_counts on card_subtasks;
create trigger trg_subtask_counts after insert or update or delete on card_subtasks
  for each row execute function public.sync_subtask_counts();

-- 2) HISTORIAL DE ACTIVIDAD (más eventos y con el autor correcto) -----------
create or replace function public.log_card_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_actor text := coalesce(public.app_user_id(), new."createdBy");
begin
  if tg_op = 'INSERT' then
    insert into activity_log("cardId","actorId","actionType","newValue")
    values (new.id, v_actor, 'card_created', jsonb_build_object('title', new.title));
  elsif tg_op = 'UPDATE' then
    if new."columnId" is distinct from old."columnId" then
      insert into activity_log("cardId","actorId","actionType","oldValue","newValue")
      values (new.id, v_actor, 'card_moved', to_jsonb(old."columnId"), to_jsonb(new."columnId"));
    end if;
    if new.priority is distinct from old.priority then
      insert into activity_log("cardId","actorId","actionType","oldValue","newValue")
      values (new.id, v_actor, 'priority_changed', to_jsonb(old.priority), to_jsonb(new.priority));
    end if;
    if new."dueDate" is distinct from old."dueDate" then
      insert into activity_log("cardId","actorId","actionType","oldValue","newValue")
      values (new.id, v_actor, 'due_date_changed', to_jsonb(old."dueDate"::text), to_jsonb(new."dueDate"::text));
    end if;
    if new.title is distinct from old.title then
      insert into activity_log("cardId","actorId","actionType","oldValue","newValue")
      values (new.id, v_actor, 'title_changed', to_jsonb(old.title), to_jsonb(new.title));
    end if;
    if new.archived is distinct from old.archived and new.archived then
      insert into activity_log("cardId","actorId","actionType")
      values (new.id, v_actor, 'card_archived');
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_cards_activity on cards;
create trigger trg_cards_activity after insert or update on cards
  for each row execute function public.log_card_activity();

-- Asignaciones: historial + aviso a la persona asignada.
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
    insert into activity_log("cardId","actorId","actionType","oldValue")
    values (v_card, v_actor, 'assignee_removed', jsonb_build_object('userId', old."userId"));
    return old;
  end if;
end $$;

drop trigger if exists trg_assignee_change on card_assignees;
create trigger trg_assignee_change after insert or delete on card_assignees
  for each row execute function public.on_assignee_change();

-- 3) REGLA AUTOMÁTICA: "avisar a los asignados cuando una tarjeta entra a esta
--    columna" (se activa por columna con columns."notifyOnEnter") ------------
create or replace function public.notify_on_enter()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_actor text := public.app_user_id();
  v_col record;
  v_actor_name text;
  a record;
begin
  if new."columnId" is not distinct from old."columnId" then return new; end if;
  select name, "notifyOnEnter" into v_col from "columns" where id = new."columnId";
  if not coalesce(v_col."notifyOnEnter", false) then return new; end if;
  select "fullName" into v_actor_name from users where id = v_actor;

  for a in
    select ca."userId" from card_assignees ca
    where ca."cardId" = new.id
      and ca."userId" is distinct from v_actor
      and not exists (select 1 from notification_prefs np
                      where np."userId" = ca."userId" and np."columnId" = new."columnId" and np.active = false)
  loop
    insert into notifications(id, "userId", type, payload, "isRead", "createdAt")
    values ('notif-' || gen_random_uuid()::text, a."userId", 'card_moved',
            jsonb_build_object('cardId', new.id, 'cardTitle', new.title,
                               'columnName', v_col.name,
                               'movedBy', coalesce(v_actor_name, 'Sistema')),
            false, now());
  end loop;
  return new;
end $$;

drop trigger if exists trg_notify_on_enter on cards;
create trigger trg_notify_on_enter after update on cards
  for each row execute function public.notify_on_enter();
