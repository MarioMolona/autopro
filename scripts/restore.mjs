#!/usr/bin/env node
// Recupera datos desde un respaldo SIN pisar lo que ya existe: solo agrega lo que falta.
//   node scripts/restore.mjs backups/autopro-2026-12-16.json            → muestra qué faltaría (no cambia nada)
//   node scripts/restore.mjs storage:autopro-2026-12-16.json            → igual, leyendo del bucket "backups"
//   node scripts/restore.mjs <archivo> --tables cards,comments --apply  → agrega lo que falta de esas tablas
// Nota: al restaurar asignaciones, la base avisa a las personas asignadas (como si se acabaran de asignar).
import fs from 'node:fs';
import { agentClient } from './_agent-client.mjs';

// Orden seguro (primero lo que otras tablas necesitan) y cómo identificar cada fila.
const ORDER = [
  ['columns', ['id']], ['labels', ['id']], ['cards', ['id']],
  ['card_assignees', ['cardId', 'userId']], ['card_labels', ['cardId', 'labelId']],
  ['card_subtasks', ['id']], ['comments', ['id']],
];
const [src, ...flags] = process.argv.slice(2);
if (!src) { console.error('Uso: restore.mjs <archivo.json | storage:nombre.json> [--tables a,b] [--apply]'); process.exit(1); }
const apply = flags.includes('--apply');
const tablesArg = flags.find((f) => f.startsWith('--tables'))?.split('=')[1] ?? flags[flags.indexOf('--tables') + 1];
const only = tablesArg && !tablesArg.startsWith('--') ? tablesArg.split(',') : null;

const supabase = await agentClient();
let backup;
if (src.startsWith('storage:')) {
  const { data, error } = await supabase.storage.from('backups').download(src.slice(8));
  if (error) throw new Error(error.message);
  backup = JSON.parse(await data.text());
} else {
  backup = JSON.parse(fs.readFileSync(src, 'utf8'));
}

const keyOf = (row, keys) => keys.map((k) => row[k]).join('|');
let total = 0;
for (const [table, keys] of ORDER) {
  if (only && !only.includes(table)) continue;
  const rows = backup.tables?.[table] || [];
  const have = new Set();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(keys.join(',')).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    data.forEach((r) => have.add(keyOf(r, keys)));
    if (data.length < 1000) break;
  }
  const missing = rows.filter((r) => !have.has(keyOf(r, keys)));
  console.log(`${table.padEnd(16)} en el respaldo: ${rows.length} · faltan en la base: ${missing.length}`);
  total += missing.length;
  if (apply && missing.length) {
    for (let i = 0; i < missing.length; i += 200) {
      const { error } = await supabase.from(table).insert(missing.slice(i, i + 200));
      if (error) throw new Error(`${table}: ${error.message}`);
    }
    console.log(`  → restauradas ${missing.length}`);
  }
}
console.log(apply ? `\nListo: se agregaron ${total} filas.` : `\nSimulación: faltarían ${total} filas. Agrega --apply para restaurarlas.`);
