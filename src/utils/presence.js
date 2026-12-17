/** En línea = actividad en los últimos 7 minutos (la propia persona siempre cuenta). */
export const isOnline = (u, meId) =>
  (u.id === meId || (u.lastSeenAt && Date.now() - new Date(u.lastSeenAt).getTime() < 7 * 60 * 1000)) ? 1 : 0;
