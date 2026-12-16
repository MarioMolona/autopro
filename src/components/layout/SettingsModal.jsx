import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useState, useEffect } from 'react';
import { checkPushSubscription, subscribeToPush, testPushNotification, pushUnavailableReason, localTestNotification, notificationPermission } from '../../utils/push';
import './SettingsModal.css';

/**
 * Settings modal for application configuration.
 * Includes "Ver interfaz como" option for administrators.
 */
export default function SettingsModal({ isOpen, onClose }) {
  const { currentUser, activeRole, setActiveRole } = useAuth();
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loadingPush, setLoadingPush] = useState(false);

  useEffect(() => {
    if (isOpen) {
      checkPushSubscription().then(setIsSubscribed).catch(console.error);
    }
  }, [isOpen]);

  const handleSubscribe = async () => {
    setLoadingPush(true);
    try {
      await subscribeToPush(currentUser.id);
      setIsSubscribed(true);
    } catch (err) {
      alert(err.message || 'Error al suscribirse a notificaciones.');
    } finally {
      setLoadingPush(false);
    }
  };

  const handleLocalTest = async () => {
    try {
      await localTestNotification();
      alert('Se envió una notificación de prueba desde este mismo navegador.\n\nSi la ves aparecer en la pantalla: tu equipo SÍ muestra notificaciones y el problema está en el envío desde el servidor.\nSi NO la ves: tu sistema o el navegador la está ocultando. Revisa Windows → Configuración → Sistema → Notificaciones (que estén activadas y sin "No molestar" / Asistente de concentración) y que el navegador aparezca permitido en esa lista.');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleTestPush = async () => {
    setLoadingPush(true);
    try {
      const res = await testPushNotification(currentUser.id);
      const names = { 'fcm.googleapis.com': 'Computadora/Android (Chrome, Edge, Opera)', 'web.push.apple.com': 'iPhone/iPad', 'updates.push.services.mozilla.com': 'Firefox' };
      const lines = (res?.results || []).map((r) => `• ${names[r.service] || r.service}: ${r.ok ? 'enviada ✓' : 'falló (' + (r.status || 'sin respuesta') + ')'}`);
      alert(`Notificación enviada a ${res?.sent || 0} de ${res?.devices || 0} dispositivo(s).\n${lines.join('\n')}\n\nSi un dispositivo dice "enviada" y no la ves, revisa los avisos del sistema (Windows: Asistente de concentración / No molestar) y los permisos del sitio en el navegador.`);
    } catch (err) {
      alert('Error al enviar notificación de prueba: ' + err.message);
    } finally {
      setLoadingPush(false);
    }
  };

  if (!isOpen) return null;

  const isAdmin = currentUser.role === 'admin';

  const roles = [
    { id: 'admin', label: 'Administrador' },
    { id: 'user', label: 'Usuario' },
    { id: 'viewer', label: 'Lector' },
  ];

  const handleRoleChange = (e) => {
    setActiveRole(e.target.value);
  };

  return (
    <div className="settings-modal-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <header className="settings-modal__header">
          <h2 className="settings-modal__title">Configuración</h2>
          <button className="settings-modal__close" onClick={onClose}>
            <X size={20} />
          </button>
        </header>

        <div className="settings-modal__content">
          <section className="settings-modal__section">
            <h3 className="settings-modal__section-title">Previsualización de Interfaz</h3>
            <p className="settings-modal__section-desc">
              Cambia cómo ves la aplicación para probar diferentes permisos de usuario. 
              Esta opción solo está disponible para administradores.
            </p>
            
            <div className="settings-modal__field">
              <label htmlFor="role-select">Ver la interfaz como:</label>
              {isAdmin ? (
                <select 
                  id="role-select" 
                  className="settings-modal__select"
                  value={activeRole}
                  onChange={handleRoleChange}
                >
                  {roles.map(role => (
                    <option key={role.id} value={role.id}>{role.label}</option>
                  ))}
                </select>
              ) : (
                <div className="settings-modal__readonly">
                  Acceso restringido a administradores.
                </div>
              )}
            </div>
          </section>

          <section className="settings-modal__section">
            <h3 className="settings-modal__section-title">Notificaciones Push</h3>
            <p className="settings-modal__section-desc" style={{marginBottom: '1rem'}}>
              Recibe notificaciones en este dispositivo, incluso con la app cerrada.
            </p>
            {pushUnavailableReason() && (
              <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 12px' }}>{pushUnavailableReason()}</p>
            )}
            <div className="settings-modal__field settings-modal__field--row">
              <label>Notificaciones Push nativas</label>
              {isSubscribed ? (
                <span style={{ color: 'var(--color-primary-dark)', fontWeight: 'bold' }}>Activadas ✓</span>
              ) : (
                <button 
                  className="settings-modal__btn settings-modal__btn--primary" 
                  onClick={handleSubscribe} 
                  disabled={loadingPush}
                >
                  {loadingPush ? 'Activando...' : 'Activar'}
                </button>
              )}
            </div>
            
            <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', margin: '8px 0 0' }}>
              Permiso de este navegador: <strong>{{ granted: 'Permitido', denied: 'Bloqueado', default: 'Sin decidir', unsupported: 'No disponible' }[notificationPermission()]}</strong>
            </p>
            <div className="settings-modal__field" style={{marginTop: '0.75rem'}}>
              <button className="settings-modal__btn" onClick={handleLocalTest}>Probar en este equipo (sin servidor)</button>
            </div>

            {isSubscribed && (
              <div className="settings-modal__field" style={{marginTop: '1rem'}}>
                <button 
                  className="settings-modal__btn" 
                  onClick={handleTestPush}
                  disabled={loadingPush}
                >
                  Probar notificación
                </button>
              </div>
            )}
          </section>
        </div>

        <footer className="settings-modal__footer">
          <button className="settings-modal__btn settings-modal__btn--primary" onClick={onClose}>
            Listo
          </button>
        </footer>
      </div>
    </div>
  );
}
