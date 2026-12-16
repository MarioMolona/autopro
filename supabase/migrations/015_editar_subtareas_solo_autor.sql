-- Solo el autor de una subtarea (o un administrador) puede cambiar su texto.
-- Marcar como hecha, reordenar o borrar sigue como antes (quien puede escribir).
create or replace function public.guard_subtask_title()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.title is distinct from old.title
     and not public.is_admin()
     and old."createdBy" is distinct from public.app_user_id() then
    raise exception 'Solo el autor de la subtarea o un administrador puede editar su texto';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_subtask_title on card_subtasks;
create trigger trg_guard_subtask_title before update on card_subtasks
  for each row execute function public.guard_subtask_title();
