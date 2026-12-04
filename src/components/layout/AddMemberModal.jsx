import { useState } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import './AddMemberModal.css';

/**
 * Invitar un miembro nuevo (solo admin): crea su cuenta y su perfil.
 * Le llega un correo de confirmación; al confirmarlo ya puede iniciar sesión.
 */
export default function AddMemberModal({ isOpen, onClose }) {
  const { inviteUser } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const reset = () => {
    setFullName(''); setEmail(''); setRole('user'); setPassword('');
    setError(''); setDone(false); setLoading(false);
  };
  const close = () => { reset(); onClose(); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) return setError('La contraseña temporal debe tener al menos 6 caracteres.');
    setLoading(true);
    const err = await inviteUser({ fullName, email, role, password });
    setLoading(false);
    if (err) setError(err);
    else setDone(true);
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title="Invitar Miembro" size="sm">
      {done ? (
        <div className="add-member-form">
          <p>
            Listo. Se creó la cuenta de <strong>{email}</strong>. Le llegó un correo de
            confirmación; cuando lo abra ya podrá iniciar sesión con la contraseña temporal
            que le des. Pídele que la cambie desde "Mi Perfil".
          </p>
          <div className="add-member-form__actions">
            <Button type="button" variant="primary" onClick={close}>Cerrar</Button>
          </div>
        </div>
      ) : (
        <form className="add-member-form" onSubmit={handleSubmit}>
          {error && <div role="alert" style={{ color: 'var(--color-danger)', fontSize: 13 }}>{error}</div>}
          <div className="add-member-form__field">
            <label className="add-member-form__label" htmlFor="member-name">Nombre completo</label>
            <input id="member-name" type="text" className="add-member-form__input" placeholder="Ana Pérez"
              value={fullName} onChange={(e) => setFullName(e.target.value)} required autoFocus />
          </div>
          <div className="add-member-form__field">
            <label className="add-member-form__label" htmlFor="member-email">Correo Electrónico</label>
            <input id="member-email" type="email" className="add-member-form__input" placeholder="ejemplo@correo.com"
              value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="add-member-form__field">
            <label className="add-member-form__label" htmlFor="member-password">Contraseña temporal</label>
            <input id="member-password" type="text" className="add-member-form__input" placeholder="Mínimo 6 caracteres"
              value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="off" />
          </div>
          <div className="add-member-form__field">
            <label className="add-member-form__label" htmlFor="member-role">Rol en el Proyecto</label>
            <select id="member-role" className="add-member-form__select" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="admin">Administrador</option>
              <option value="user">Editor</option>
              <option value="viewer">Lector</option>
            </select>
          </div>
          <div className="add-member-form__actions">
            <Button type="button" variant="ghost" onClick={close}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? 'Creando…' : 'Crear e invitar'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
