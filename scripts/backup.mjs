#!/usr/bin/env node
// Respaldo de los datos de AutoPro.
//   npm run backup              → guarda backups/autopro-AAAA-MM-DD.json en tu computadora
//   node scripts/backup.mjs --upload  → además lo sube al bucket privado "backups" de Supabase
//                                       (solo administradores) y borra los de más de 14 días
// El archivo contiene datos del equipo: NO lo subas a GitHub (la carpeta backups/ está ignorada).
import fs from 'node:fs';
import { agentClient } from './_agent-client.mjs';

export const TABLES = ['users', 'columns', 'labels', 'cards', 'card_assignees', 'card_labels', 'card_subtasks',
  'comments', 'notifications', 'activity_log', 'audit_log', 'problem_reports', 'fix_requests', 'notification_prefs'];
const KEEP_DAYS = 14;

export async function makeBackup(supabase, { upload = false } = {}) {
  const out = { app: 'autopro', createdAt: new Date().toISOString(), tables: {} };
  for (const t of TABLES) {
    let rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from(t).select('*').range(from, from + 999);
      if (error) { console.log(`AVISO ${t}: ${error.message}`); break; }
      rows = rows.concat(data);
      if (data.length < 1000) break;
    }
    out.tables[t] = rows;
    console.log(`${t}: ${rows.length} filas`);
  }
  const name = `autopro-${new Date().toISOString().slice(0, 10)}.json`;
  const text = JSON.stringify(out, null, 1);
  if (!upload) {
    fs.mkdirSync('backups', { recursive: true });
    fs.writeFileSync(`backups/${name}`, text, { mode: 0o600 });
    console.log(`\nRespaldo guardado en backups/${name}`);
    return { name, rows: Object.values(out.tables).reduce((n, r) => n + r.length, 0) };
  }
  await supabase.storage.from('backups').remove([name]); // si ya había uno de hoy, se reemplaza
  const { error } = await supabase.storage.from('backups').upload(name, new Blob([text], { type: 'application/json' }));
  if (error) throw new Error('No se pudo subir el respaldo: ' + error.message);
  console.log(`\nRespaldo subido a Supabase (bucket privado "backups"): ${name}`);
  // Conserva solo los últimos KEEP_DAYS días
  const { data: files } = await supabase.storage.from('backups').list('', { limit: 200 });
  const old = (files || []).filter((f) => /^autopro-\d{4}-\d{2}-\d{2}\.json$/.test(f.name)
    && Date.now() - new Date(f.name.slice(8, 18)).getTime() > KEEP_DAYS * 86400000).map((f) => f.name);
  if (old.length) { await supabase.storage.from('backups').remove(old); console.log(`Respaldos antiguos eliminados: ${old.length}`); }
  return { name, rows: Object.values(out.tables).reduce((n, r) => n + r.length, 0) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const supabase = await agentClient();
  await makeBackup(supabase, { upload: process.argv.includes('--upload') });
}
