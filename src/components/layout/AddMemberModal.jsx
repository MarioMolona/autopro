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
  const { inviteUser, createInvitation } = useAuth();
  const [mode, setMode] = useState('link');
  const [hours, setHours] = useState(72);
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const reset = () => {
    setFullName(''); setEmail(''); setRole('user'); setPassword('');
    setError(''); setDone(false); setLoading(false); setLink(''); setCopied(false); setMode('link');
  };
  const close = () => { reset(); onClose(); };

  const handleLink = async () => {
    setError(''); setCopied(false); setLoading(true);
    const res = await createInvitation(role, Number(hours));
    setLoading(false);
    if (res.error) setError(res.error); else setLink(res.link);
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 10) return setError('La contraseña temporal debe tener al menos 10 caracteres.');
    setLoading(true);
    const err = await inviteUser({ fullName, email, role, password });
    setLoading(false);
    if (err) setError(err);
    else setDone(true);
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title="Invitar Miembro" size="sm">
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {[['link', 'Enlace de registro'], ['direct', 'Con contraseña temporal']].map(([id, label]) => (
          <button key={id} type="button" onClick={() => { setMode(id); setError(''); }}
            style={{ flex: 1, padding: '8px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 13,
              border: `1px solid ${mode === id ? 'var(--color-primary-500)' : 'var(--color-border)'}`,
              background: mode === id ? 'var(--color-primary-50)' : 'var(--color-neutral-0)' }}>
            {label}
          </button>
        ))}
      </div>

      {mode === 'link' ? (
        <div className="add-member-form">
          {error && <div role="alert" style={{ color: 'var(--color-danger)', fontSize: 13 }}>{error}</div>}
          <p style={{ fontSize: 13, margin: 0 }}>
            Genera un enlace de un solo uso y mándaselo por WhatsApp o Telegram. La persona
            crea su propia cuenta y contraseña. No usa correo.
          </p>
          <div className="add-member-form__field">
            <label className="add-member-form__label" htmlFor="link-role">Rol</label>
            <select id="link-role" className="add-member-form__select" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="admin">Administrador</option>
              <option value="user">Editor</option>
              <option value="viewer">Lector</option>
            </select>
          </div>
          <div className="add-member-form__field">
            <label className="add-member-form__label" htmlFor="link-hours">Vigencia</label>
            <select id="link-hours" className="add-member-form__select" value={hours} onChange={(e) => setHours(e.target.value)}>
              <option value={24}>24 horas</option>
              <option value={72}>3 días</option>
              <option value={168}>7 días</option>
            </select>
          </div>
          {link && (
            <div>
              <input readOnly value={link} onFocus={(e) => e.target.select()} className="add-member-form__input" />
              <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', margin: '6px 0 0' }}>
                Guárdalo ahora: no se vuelve a mostrar. Sirve una sola vez.
              </p>
              <Button type="button" variant="ghost" onClick={copyLink}>{copied ? '¡Copiado!' : 'Copiar enlace'}</Button>
            </div>
          )}
          <div className="add-member-form__actions">
            <Button type="button" variant="ghost" onClick={close}>Cerrar</Button>
            <Button type="button" variant="primary" disabled={loading} onClick={handleLink}>
              {loading ? 'Generando…' : link ? 'Generar otro' : 'Generar enlace'}
            </Button>
          </div>
        </div>
      ) : done ? (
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
            <input id="member-password" type="text" className="add-member-form__input" placeholder="Mínimo 10 caracteres"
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
