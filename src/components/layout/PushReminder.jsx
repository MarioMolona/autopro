import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import Modal from '../ui/Modal';
import {
  checkPushSubscription, subscribeToPush, pushUnavailableReason, notificationPermission,
} from '../../utils/push';
import { remindersEnabled, setRemindersEnabled, reminderDue, markReminderShown } from '../../utils/pushReminder';

/**
 * Si el dispositivo NO tiene las notificaciones push activadas, de vez en cuando (cada 3 días) muestra una
 * invitación para activarlas y no perderse las asignaciones. Se puede apagar aquí o en Configuración.
 */
export default function PushReminder() {
  const { currentUser, isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.id) return undefined;
    let cancelled = false;
    const t = setTimeout(async () => {
      if (cancelled || !remindersEnabled() || !reminderDue()) return;
      let subscribed = false;
      try { subscribed = await checkPushSubscription(); } catch { /* sin soporte */ }
      if (cancelled || (subscribed && notificationPermission() === 'granted')) return;
      markReminderShown();
      setOpen(true);
    }, 20000); // unos segundos después de entrar, para no estorbar
    return () => { cancelled = true; clearTimeout(t); };
  }, [isAuthenticated, currentUser?.id]);

  if (!open) return null;

  const unavailable = pushUnavailableReason();
  const blocked = notificationPermission() === 'denied';
  const close = () => setOpen(false);

  const activate = async () => {
    setBusy(true); setError('');
    try { await subscribeToPush(currentUser.id); setDone(true); } catch (e) { setError(e.message || 'No se pudo activar.'); } finally { setBusy(false); }
  };

  return (
    <Modal isOpen onClose={close} title="¿Activamos las notificaciones?" size="sm">
      {done ? (
        <>
          <p>¡Listo! Ya recibirás avisos de tus asignaciones y menciones en este dispositivo. 🎉</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <button type="button" className="settings-modal__btn settings-modal__btn--primary" onClick={close}>Entendido</button>
          </div>
        </>
      ) : (
        <>
          <p style={{ marginTop: 0 }}>
            Activa las notificaciones para enterarte al momento de tus <strong>asignaciones</strong> y menciones, aunque AutoPro esté cerrada.
          </p>
          {unavailable && <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{unavailable}</p>}
          {!unavailable && blocked && (
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
              Las notificaciones están bloqueadas en este navegador. Permítelas en los ajustes del sitio (el candado junto a la dirección) y vuelve a intentarlo desde Configuración.
            </p>
          )}
          {error && <p role="alert" style={{ fontSize: 13, color: 'var(--color-danger)' }}>{error}</p>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end', marginTop: 16 }}>
            <button type="button" className="settings-modal__btn" onClick={() => { setRemindersEnabled(false); close(); }}>No volver a preguntar</button>
            <button type="button" className="settings-modal__btn" onClick={close}>Más tarde</button>
            {!unavailable && !blocked && (
              <button type="button" className="settings-modal__btn settings-modal__btn--primary" onClick={activate} disabled={busy}>
                {busy ? 'Activando...' : 'Activar ahora'}
              </button>
            )}
          </div>
          <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)', margin: '12px 0 0' }}>
            Puedes apagar estos recordatorios en tu foto → Configuración.
          </p>
        </>
      )}
    </Modal>
  );
}
