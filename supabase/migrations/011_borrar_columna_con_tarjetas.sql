-- ============================================================================
-- AutoPro · Migración 011 — al borrar una columna se borran también sus tarjetas
-- ============================================================================
-- Hasta ahora la base RECHAZABA borrar una columna con tarjetas (error
-- "violates foreign key constraint cards_columnId_fkey"), aunque la pantalla
-- avisa "se perderán todas las tarjetas". Con esto el borrado funciona en un
-- solo paso: las tarjetas y todo lo que cuelga de ellas (comentarios, subtareas,
-- asignados, etiquetas, historial) se eliminan junto con la columna.
-- Solo un administrador puede borrar columnas (política de la migración 003).
-- Es seguro ejecutarla más de una vez.

alter table cards drop constraint if exists "cards_columnId_fkey";
alter table cards add constraint "cards_columnId_fkey"
  foreign key ("columnId") references "columns"(id) on delete cascade;
