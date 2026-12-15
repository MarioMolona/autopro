#!/usr/bin/env node
// Respaldo de los datos de AutoPro a un archivo JSON en tu computadora.
//   npm run backup        → crea backups/autopro-AAAA-MM-DD.json
// El archivo contiene datos del equipo: NO lo subas a GitHub (la carpeta backups/ está ignorada).
import fs from 'node:fs';
import { agentClient } from './_agent-client.mjs';

const TABLES = ['users', 'columns', 'labels', 'cards', 'card_assignees', 'card_labels', 'card_subtasks',
  'comments', 'notifications', 'activity_log', 'audit_log', 'problem_reports', 'fix_requests', 'notification_prefs'];

const supabase = await agentClient();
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
fs.mkdirSync('backups', { recursive: true });
const file = `backups/autopro-${new Date().toISOString().slice(0, 10)}.json`;
fs.writeFileSync(file, JSON.stringify(out, null, 1), { mode: 0o600 });
console.log(`\nRespaldo guardado en ${file}`);
