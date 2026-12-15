-- ============================================================================
-- AutoPro · Migración 008 — almacenamiento de adjuntos más seguro
-- REQUIERE la 003 y la 005. Es seguro ejecutarla más de una vez.
-- ============================================================================
-- PROBLEMA: las políticas del bucket "attachments" dejaban a CUALQUIER usuario con
-- sesión (aunque no tuviera perfil o estuviera suspendido) subir, cambiar y borrar
-- archivos, y el bucket no tenía límite de tamaño ni de tipos de archivo.
--
-- ARREGLO:
--   · subir / reemplazar / borrar: solo admin y editor activos
--   · listar: solo miembros activos (los archivos se siguen viendo por su enlace)
--   · límite de 25 MB por archivo y solo los tipos permitidos por la app

do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (coalesce(qual, '') like '%attachments%' or coalesce(with_check, '') like '%attachments%')
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

create policy adjuntos_listar on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and public.is_member());
create policy adjuntos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and public.can_write());
create policy adjuntos_cambiar on storage.objects for update to authenticated
  using (bucket_id = 'attachments' and public.can_write())
  with check (bucket_id = 'attachments' and public.can_write());
create policy adjuntos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and public.can_write());

update storage.buckets set
  file_size_limit = 26214400,  -- 25 MB
  allowed_mime_types = array[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'audio/ogg',
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'video/mp4'
  ]
where id = 'attachments';
