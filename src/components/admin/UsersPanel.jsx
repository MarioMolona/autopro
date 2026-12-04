import { useState } from 'react';
import { Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../ui/Avatar';
import './UsersPanel.css';

/**
 * Panel de usuarios (solo administradores).
 * Las contraseñas no se pueden ver: Supabase solo guarda una versión cifrada.
 * Para ayudar a un usuario se le envía un correo de restablecimiento.
 */
export default function UsersPanel() {
  const { allUsers, activeRole, resetPassword } = useAuth();
  const [status, setStatus] = useState({});

  if (activeRole !== 'admin') return null;

  const handleReset = async (user) => {
    setStatus((s) => ({ ...s, [user.id]: { loading: true } }));
    const err = await resetPassword(user.email);
    setStatus((s) => ({
      ...s,
      [user.id]: err ? { error: err } : { ok: true },
    }));
  };

  return (
    <div className="users-panel">
      <header className="users-panel__header">
        <h1 className="users-panel__title">Usuarios</h1>
        <p className="users-panel__subtitle">
          Por seguridad las contraseñas no se pueden ver (se guardan cifradas).
          Si alguien tiene un problema, envíale un correo para restablecerla.
        </p>
      </header>

      <div className="users-panel__table-wrapper">
        <table className="users-panel__table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Contraseña</th>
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
                  <td className="users-panel__password">••••••••</td>
                  <td>
                    <button
                      className="users-panel__btn"
                      disabled={st.loading}
                      onClick={() => handleReset(user)}
                    >
                      <Mail size={14} />
                      {st.loading ? 'Enviando…' : 'Enviar restablecimiento'}
                    </button>
                    {st.ok && <span className="users-panel__ok">Correo enviado</span>}
                    {st.error && <span className="users-panel__err">{st.error}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
