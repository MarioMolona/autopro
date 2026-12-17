import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  checkPushSubscription, subscribeToPush, unsubscribeFromPush, testPushNotification,
  pushUnavailableReason, localTestNotification, notificationPermission,
} from '../../utils/push';
import { remindersEnabled, setRemindersEnabled } from '../../utils/pushReminder';

const SERVICE_NAMES = {
  'fcm.googleapis.com': 'Computadora o Android',
  'web.push.apple.com': 'iPhone, iPad o Safari',
  'updates.push.services.mozilla.com': 'Firefox',
};
const PERMISSION_LABEL = { granted: 'Permitido', denied: 'Bloqueado', default: 'Sin decidir', unsupported: 'No disponible' };
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

/** Sección "Notificaciones push" de Configuración. Sin cuadros emergentes: los resultados salen aquí mismo. */
export default function PushSettings() {
  const { currentUser } = useAuth();
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok } | { error }
  const [canInstall, setCanInstall] = useState(!!window.__installPrompt);
  const [showHelp, setShowHelp] = useState(false);
  const [reminders, setReminders] = useState(remindersEnabled());

  useEffect(() => {
    checkPushSubscription().then(setIsSubscribed).catch(() => {});
    const onInstall = () => setCanInstall(!!window.__installPrompt);
    window.addEventListener('autopro-install-available', onInstall);
    return () => window.removeEventListener('autopro-install-available', onInstall);
  }, []);

  const run = async (fn) => {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (err) { setMsg({ error: err.message || 'Algo salió mal.' }); } finally { setBusy(false); }
  };

  const activate = () => run(async () => {
    await subscribeToPush(currentUser.id);
    setIsSubscribed(true);
    setMsg({ ok: 'Notificaciones activadas en este dispositivo.' });
  });

  const deactivate = () => run(async () => {
    await unsubscribeFromPush();
    setIsSubscribed(false);
    setMsg({ ok: 'Notificaciones desactivadas en este dispositivo.' });
  });

  const test = () => run(async () => {
    const res = await testPushNotification(currentUser.id);
    const detail = (res?.results || []).map((r) => `${SERVICE_NAMES[r.service] || r.service}: ${r.ok ? 'enviada ✓' : 'falló'}`).join(' · ');
    setMsg({ ok: `Enviada a ${res?.sent || 0} de ${res?.devices || 0} dispositivo(s). ${detail}` });
  });

  const localTest = () => run(async () => {
    await localTestNotification();
    setMsg({ ok: 'Se mostró una notificación desde este navegador. Si no la ves, el sistema la está ocultando (revisa Notificaciones en los ajustes del sistema).' });
  });

  const install = () => run(async () => {
    const prompt = window.__installPrompt;
    if (!prompt) return;
    prompt.prompt();
    await prompt.userChoice;
    window.__installPrompt = null;
    setCanInstall(false);
  });

  const unavailable = pushUnavailableReason();
  const installed = isStandalone();

  return (
    <section className="settings-modal__section">
      <h3 className="settings-modal__section-title">Notificaciones Push</h3>
      <p className="settings-modal__section-desc" style={{ marginBottom: '1rem' }}>
        Recibe avisos en este dispositivo, incluso con la app cerrada.
      </p>
      {unavailable && <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 12px' }}>{unavailable}</p>}

      <div className="settings-modal__field settings-modal__field--row">
        <label>Notificaciones en este dispositivo</label>
        {isSubscribed ? (
          <span style={{ color: 'var(--color-primary-dark)', fontWeight: 'bold' }}>Activadas ✓</span>
        ) : (
          <button className="settings-modal__btn settings-modal__btn--primary" onClick={activate} disabled={busy || !!unavailable}>
            {busy ? 'Activando...' : 'Activar'}
          </button>
        )}
      </div>

      {isSubscribed && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <button className="settings-modal__btn" onClick={test} disabled={busy}>Probar notificación</button>
          <button className="settings-modal__btn" onClick={deactivate} disabled={busy}>Desactivar aquí</button>
        </div>
      )}

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, fontSize: 13, cursor: 'pointer' }}>
        <input type="checkbox" checked={reminders} onChange={(e) => { setReminders(e.target.checked); setRemindersEnabled(e.target.checked); }} />
        Recordarme de vez en cuando activar las notificaciones (si no las tengo activas)
      </label>

      {msg?.ok && <p role="status" style={{ fontSize: 13, color: 'var(--color-success)', margin: '12px 0 0' }}>{msg.ok}</p>}
      {msg?.error && <p role="alert" style={{ fontSize: 13, color: 'var(--color-danger)', margin: '12px 0 0' }}>{msg.error}</p>}

      {!installed && (
        <div style={{ marginTop: 16, padding: 12, borderRadius: 8, background: 'var(--color-neutral-50, #f6f7f9)', fontSize: 13 }}>
          <strong>Para que la notificación salga con el icono de AutoPro</strong>
          <p style={{ margin: '6px 0 8px', color: 'var(--color-text-secondary)' }}>
            En el navegador, las notificaciones salen con el icono del navegador. Si instalas AutoPro como app, salen con su propio icono.
            Después de instalarla, ábrela desde su icono, activa las notificaciones ahí y desactívalas en el navegador con "Desactivar aquí" para no recibirlas dos veces.
          </p>
          {canInstall ? (
            <button className="settings-modal__btn settings-modal__btn--primary" onClick={install} disabled={busy}>Instalar AutoPro como app</button>
          ) : (
            <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
              <strong>Safari (Mac):</strong> menú Archivo → Añadir al Dock. <strong>Chrome o Edge:</strong> icono de instalar en la barra de direcciones.
              <strong> iPhone:</strong> Compartir → Añadir a pantalla de inicio. Opera no instala apps web; usa uno de los anteriores.
            </p>
          )}
        </div>
      )}

      <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', margin: '14px 0 0' }}>
        Permiso del navegador: <strong>{PERMISSION_LABEL[notificationPermission()]}</strong>{' · '}
        <button type="button" onClick={() => setShowHelp((v) => !v)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--color-primary-600, #2563eb)', fontSize: 12, textDecoration: 'underline' }}>
          ¿No te llegan?
        </button>
      </p>
      {showHelp && (
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 8 }}>
          <p style={{ margin: '0 0 8px' }}>
            Revisa que las notificaciones del navegador estén activadas en los ajustes de tu sistema (Mac: Ajustes → Notificaciones; Windows: Configuración → Sistema → Notificaciones) y sin "No molestar".
          </p>
          <button className="settings-modal__btn" onClick={localTest} disabled={busy}>Probar en este equipo (sin servidor)</button>
        </div>
      )}
    </section>
  );
}
