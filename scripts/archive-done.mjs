// Archivo de finalizados: las tarjetas que llevan 30 días o más en una columna "terminada" pasan al archivo
// (cards.archived = true). NO se borran; el administrador puede devolverlas desde la pestaña Archivo.
// La fecha de entrada a la columna terminada es el último movimiento a esa columna (activity_log); si no hay, la última edición.
const DAY = 86400000;

export async function archiveDone(supabase, { days = 30, dryRun = false } = {}) {
  const { data: cols, error: e1 } = await supabase.from('columns').select('id,name').eq('isDone', true).is('deletedAt', null);
  if (e1) throw new Error('columnas: ' + e1.message);
  if (!cols.length) return { archived: 0, checked: 0, titles: [] };
  const colIds = cols.map((c) => c.id);

  const { data: cards, error: e2 } = await supabase.from('cards')
    .select('id,title,columnId,createdAt,updatedAt').in('columnId', colIds).eq('archived', false).is('deletedAt', null);
  if (e2) throw new Error('tarjetas: ' + e2.message);
  if (!cards.length) return { archived: 0, checked: 0, titles: [] };

  const { data: moves } = await supabase.from('activity_log')
    .select('cardId,newValue,createdAt').eq('actionType', 'card_moved').in('cardId', cards.map((c) => c.id)).order('createdAt', { ascending: false });

  const old = [];
  for (const c of cards) {
    const entered = (moves || []).find((m) => m.cardId === c.id && m.newValue === c.columnId)?.createdAt || c.updatedAt || c.createdAt;
    if (entered && Date.now() - new Date(entered).getTime() >= days * DAY) old.push(c);
  }
  if (!dryRun && old.length) {
    const { error } = await supabase.from('cards').update({ archived: true }).in('id', old.map((c) => c.id));
    if (error) throw new Error('archivar: ' + error.message);
  }
  return { archived: old.length, checked: cards.length, titles: old.map((c) => c.title) };
}

if (process.argv[1] && process.argv[1].endsWith('archive-done.mjs')) {
  const { agentClient } = await import('./_agent-client.mjs');
  const dry = process.argv.includes('--dry');
  const r = await archiveDone(await agentClient(), { dryRun: dry });
  console.log(`${dry ? '[simulación] ' : ''}Archivo: ${r.archived} de ${r.checked} tarjeta(s) terminadas con 30+ días.`, r.titles.slice(0, 10));
}
