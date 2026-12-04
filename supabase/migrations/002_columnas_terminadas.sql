-- Columnas "terminadas": las que cuentan como Completadas en el Dashboard.
-- Se pueden cambiar desde el menú de cada columna (solo admin).
alter table "columns" add column if not exists "isDone" boolean not null default false;
update "columns" set "isDone" = true where id in ('col-009', 'col-010');
