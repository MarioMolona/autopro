import { useEffect, useState } from 'react';
import { supabase } from '../../utils/supabase';
import { Mail, ShieldCheck, Ban, RotateCcw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../ui/Avatar';
import './UsersPanel.css';

/**
 * Panel de usuarios (solo administradores).
 * Las contraseñas no se pueden ver: Supabase solo guarda una versión cifrada.
 * Para ayudar a un usuario se le envía un correo de restablecimiento.
 */
export default function UsersPanel() {
  const { allUsers, activeRole, resetPassword, setUserActive, currentUser } = useAuth();
  const [status, setStatus] = useState({});
  const [audit, setAudit] = useState([]);
  const [auditOpen, setAuditOpen] = useState(false);

  useEffect(() => {
    if (!auditOpen) return;
    supabase.from('audit_log').select('*').order('createdAt', { ascending: false }).limit(40)
      .then(({ data }) => { if (data) setAudit(data); });
  }, [auditOpen]);

  if (activeRole !== 'admin') return null;

  const handleReset = async (user) => {
    setStatus((s) => ({ ...s, [user.id]: { loading: true } }));
    const err = await resetPassword(user.email);
    setStatus((s) => ({
      ...s,
      [user.id]: err ? { error: err } : { ok: true },
    }));
  };

  const handleActive = async (user) => {
    const next = user.isActive === false; // si está suspendido, se reactiva
    if (!next && !window.confirm(`¿Suspender a ${user.fullName}? No podrá entrar hasta que lo reactives.`)) return;
    setStatus((s) => ({ ...s, [user.id]: { loading: true } }));
    const err = await setUserActive(user.id, next);
    setStatus((s) => ({ ...s, [user.id]: err ? { error: err } : {} }));
  };

  const lastSeen = (d) => d
    ? new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : 'Nunca';

  return (
    <div className="users-panel">
      <header className="users-panel__header">
        <h1 className="users-panel__title">Usuarios</h1>
        <p className="users-panel__subtitle">
          Por seguridad las contraseñas no se pueden ver (se guardan cifradas).
          Si alguien tiene un problema, envíale un correo para restablecerla.
          Una cuenta suspendida no puede entrar ni ver nada, y conserva su historial.
        </p>
      </header>

      <div className="users-panel__table-wrapper">
        <table className="users-panel__table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Estado</th>
              <th>Última sesión</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {allUsers.map((user) => {
              const st = status[user.id] || {};
              return (
                <tr key={user.id}>
                  <td>
                    <div className="users-panel__name">
                      <Avatar user={user} size="sm" />
                      <span>{user.fullName}</span>
                    </div>
                  </td>
                  <td>{user.email}</td>
                  <td>
                    <span className={`users-panel__role users-panel__role--${user.role}`}>
                      {user.role === 'admin' && <ShieldCheck size={12} />}
                      {user.role === 'admin' ? 'Administrador' : user.role === 'viewer' ? 'Lector' : 'Colaborador'}
                    </span>
                  </td>
                  <td>
                    <span className={`users-panel__state users-panel__state--${user.isActive === false ? 'off' : 'on'}`}>
                      {user.isActive === false ? 'Suspendido' : 'Activo'}
                    </span>
                  </td>
                  <td className="users-panel__seen">{lastSeen(user.lastSeenAt)}</td>
                  <td>
                    <button
                      className="users-panel__btn"
                      disabled={st.loading}
                      onClick={() => handleReset(user)}
                    >
                      <Mail size={14} />
                      {st.loading ? 'Enviando…' : 'Enviar restablecimiento'}
                    </button>
                    {user.id !== currentUser?.id && (
                      <button className="users-panel__btn" style={{ marginLeft: 6 }} disabled={st.loading} onClick={() => handleActive(user)}>
                        {user.isActive === false ? <><RotateCcw size={14} /> Reactivar</> : <><Ban size={14} /> Suspender</>}
                      </button>
                    )}
                    {st.ok && <span className="users-panel__ok">Correo enviado</span>}
                    {st.error && <span className="users-panel__err">{st.error}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="users-panel__audit">
        <button type="button" className="users-panel__btn" onClick={() => setAuditOpen((o) => !o)}>
          {auditOpen ? '▲' : '▼'} Registro de actividad administrativa
        </button>
        {auditOpen && (
          <ul>
            {audit.length === 0 && <li>Aún no hay eventos registrados.</li>}
            {audit.map((e) => {
              const who = allUsers.find((u) => u.id === e.actorId)?.fullName || 'Sistema';
              const m = e.metadataJson || {};
              const text = {
                user_created: `alta de ${m.name} (${m.role})`,
                role_changed: `cambió el rol de ${m.name}: ${m.from} → ${m.to}`,
                user_suspended: `suspendió a ${m.name}`,
                user_reactivated: `reactivó a ${m.name}`,
                user_deleted: `eliminó la cuenta de ${m.name}`,
                invitation_created: `generó una invitación (${m.role})`,
                invitation_used: `se usó una invitación (${m.role})`,
                card_trashed: `mandó a la papelera la tarjeta "${m.title}"`,
                card_restored: `restauró la tarjeta "${m.title}"`,
                column_trashed: `mandó a la papelera la columna "${m.name}"`,
                column_restored: `restauró la columna "${m.name}"`,
              }[e.action] || e.action;
              return (
                <li key={e.id}>
                  <span><strong>{who}</strong> · {text}</span>
                  <small>{new Date(e.createdAt).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
