#!/usr/bin/env node
// Mantenimiento nocturno: respaldo en Supabase (14 días) + vaciar la papelera (más de 30 días).
import { agentClient } from './_agent-client.mjs';
import { makeBackup } from './backup.mjs';
import { archiveDone } from './archive-done.mjs';

const supabase = await agentClient();
const b = await makeBackup(supabase, { upload: true });
const { data, error } = await supabase.rpc('purge_trash', { p_days: 30 });
console.log(error ? `AVISO papelera: ${error.message}` : `Papelera: ${data} elemento(s) con más de 30 días eliminados.`);
try {
  const a = await archiveDone(supabase, { days: 30 });
  console.log(`Archivo de finalizados: ${a.archived} tarjeta(s) movidas al archivo (de ${a.checked} terminadas).`);
} catch (e) {
  console.log(`AVISO archivo de finalizados: ${e.message}`);
}
console.log(`\nMANTENIMIENTO LISTO · respaldo ${b.name} (${b.rows} filas)`);
