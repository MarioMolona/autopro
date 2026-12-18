// Recordatorio para activar las notificaciones push. Se guarda por dispositivo (localStorage).
const ENABLED_KEY = 'autopro_push_reminders'; // 'off' = el usuario no quiere recordatorios
const LAST_KEY = 'autopro_push_reminder_last';
export const REMINDER_EVERY_MS = 3 * 24 * 60 * 60 * 1000; // cada 3 días

export function remindersEnabled() {
  try { return localStorage.getItem(ENABLED_KEY) !== 'off'; } catch { return true; }
}
export function setRemindersEnabled(on) {
  try { on ? localStorage.removeItem(ENABLED_KEY) : localStorage.setItem(ENABLED_KEY, 'off'); } catch { /* sin almacenamiento */ }
}
export function reminderDue() {
  try {
    const last = Number(localStorage.getItem(LAST_KEY) || 0);
    return Date.now() - last >= REMINDER_EVERY_MS;
  } catch { return true; }
}
export function markReminderShown() {
  try { localStorage.setItem(LAST_KEY, String(Date.now())); } catch { /* sin almacenamiento */ }
}
