export const SORT_OPTIONS = [
  { id: 'due', label: 'Fecha de entrega' },
  { id: 'priority', label: 'Prioridad' },
  { id: 'recent', label: 'Más recientes' },
  { id: 'manual', label: 'Orden manual' },
];

const PRIORITY_RANK = { urgent: 0, high: 1, medium: 2, low: 3 };
const day = (c) => (c.dueDate ? String(c.dueDate).slice(0, 10) : '9999-12-31');

/** Ordena tarjetas. due = la que vence más pronto primero (sin fecha al final). */
export function sortCards(list, mode = 'due') {
  const byPos = (a, b) => (a.position ?? 0) - (b.position ?? 0);
  const arr = [...list];
  switch (mode) {
    case 'manual': return arr.sort(byPos);
    case 'priority': return arr.sort((a, b) => (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) || day(a).localeCompare(day(b)) || byPos(a, b));
    case 'recent': return arr.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || byPos(a, b));
    case 'due':
    default: return arr.sort((a, b) => day(a).localeCompare(day(b)) || byPos(a, b));
  }
}
