-- ============================================================================
-- AutoPro · Migración 013 — actualización en tiempo real
-- ============================================================================
-- La app ya intentaba escuchar los cambios, pero ninguna tabla estaba publicada
-- a Realtime, así que lo que hacías en un dispositivo no llegaba a los demás
-- hasta recargar. Esto publica las tablas que la pantalla necesita.
-- Realtime respeta las reglas de seguridad (RLS): cada persona solo recibe lo
-- que ya tiene permiso de ver. Es seguro ejecutarla más de una vez.

do $$
declare t text;
begin
  foreach t in array array['cards', 'columns', 'comments', 'labels', 'card_assignees',
                           'card_labels', 'card_subtasks', 'notifications', 'users']
  loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
