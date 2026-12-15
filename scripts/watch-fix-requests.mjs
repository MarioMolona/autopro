#!/usr/bin/env node
// Vigilante: imprime UNA línea cada vez que el admin envía una corrección con "Ahora".
// Se ejecuta con la herramienta Monitor de Claude, que se despierta con cada línea.
import { agentClient } from './_agent-client.mjs';

const EVERY_MS = 30_000;
const seen = new Set();
let warned = false;
const supabase = await agentClient();

for (;;) {
  const { data, error } = await supabase.from('fix_requests').select('id,title')
    .eq('status', 'pending').eq('mode', 'now');
  if (error) {
    if (!warned) console.log(`AVISO: no se pudo leer la cola (${error.message}). Reintentando…`);
    warned = true;
  } else {
    warned = false;
    for (const f of data) {
      if (seen.has(f.id)) continue;
      seen.add(f.id);
      console.log(`CORRECCION_AHORA ${f.id} — ${f.title}`);
    }
  }
  await new Promise((r) => setTimeout(r, EVERY_MS));
}
