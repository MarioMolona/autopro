// Cola de avisos de mención pendientes. Se envían 2 minutos DESPUÉS de cerrar la tarjeta
// (si la tarjeta se vuelve a abrir, se cancela y se reprograma al cerrarla; si la mención ya no está, no se envía).
// Se guarda en el navegador de quien menciona, así sobrevive a recargas.
const KEY = 'autopro_mention_queue';
export const MENTION_DELAY_MS = (() => {
  try { const t = Number(localStorage.getItem('autopro_mention_delay')); return t > 0 ? t : 120000; } catch { return 120000; }
})();

export function loadQueue() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function save(q) {
  try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* sin almacenamiento */ }
  window.dispatchEvent(new Event('autopro:mention-queue'));
}
const keyOf = (i) => `${i.userId}|${i.cardId}|${i.area}|${i.refId || ''}`;

export function queueMention(item) {
  const q = loadQueue();
  const key = keyOf(item);
  if (!q.some((x) => x.key === key)) save([...q, { ...item, key }]);
}
export function removeFromQueue(key) {
  save(loadQueue().filter((x) => x.key !== key));
}

const AREA_LABEL = { description: 'una descripción', subtask: 'una subtarea', comment: 'un comentario' };
/** Texto de la notificación: "Mario te mencionó en una subtarea de «Tarjeta»". */
export function mentionText(payload = {}) {
  const where = AREA_LABEL[payload.area];
  return `${payload.mentionedBy} te mencionó en ${where ? `${where} de ` : ''}"${payload.cardTitle}"`;
}
