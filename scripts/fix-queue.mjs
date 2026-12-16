#!/usr/bin/env node
// Cola de correcciones de AutoPro (la escribe el admin desde "Reportar un problema").
//   node scripts/fix-queue.mjs list              → pendientes (ahora primero)
//   node scripts/fix-queue.mjs start <id>        → marca "en proceso"
//   node scripts/fix-queue.mjs done  <id> "nota" → marca "resuelta" con una nota
//   node scripts/fix-queue.mjs fail  <id> "nota" → marca "falló" con una nota
import { agentClient } from './_agent-client.mjs';

const [cmd, id, ...rest] = process.argv.slice(2);
const note = rest.join(' ').trim();
const supabase = await agentClient();

async function update(patch) {
  const { data, error } = await supabase.from('fix_requests').update(patch).eq('id', id).select('id,status').single();
  if (error) throw new Error(error.message);
  console.log(`OK ${data.id} → ${data.status}`);
}

if (cmd === 'list') {
  const { data, error } = await supabase.from('fix_requests').select('*')
    .eq('status', 'pending').eq('createdBy', 'usr-001') // solo órdenes del dueño (Mario)
    .order('mode', { ascending: false }).order('createdAt', { ascending: true });
  if (error) throw new Error(error.message);
  if (!data.length) console.log('Sin correcciones pendientes.');
  for (const f of data) {
    console.log(`\n=== ${f.id} · modo: ${f.mode} · ${f.createdAt}\nTÍTULO: ${f.title}\n${f.body}`);
  }
} else if (cmd === 'start' && id) {
  await update({ status: 'working', startedAt: new Date().toISOString() });
} else if (cmd === 'done' && id) {
  await update({ status: 'done', finishedAt: new Date().toISOString(), resultNote: note || 'Corregido.' });
} else if (cmd === 'fail' && id) {
  await update({ status: 'failed', finishedAt: new Date().toISOString(), resultNote: note || 'No se pudo corregir.' });
} else {
  console.error('Uso: fix-queue.mjs list | start <id> | done <id> "nota" | fail <id> "nota"');
  process.exit(1);
}
