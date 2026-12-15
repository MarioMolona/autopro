import { useState } from 'react';
import { Mail, Lock, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './LoginPage.css';

/** Registro con enlace de invitación (?invite=CÓDIGO). */
export default function InvitePage({ token }) {
  const { registerWithInvitation } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 10) return setError('La contraseña debe tener al menos 10 caracteres.');
    if (password !== confirm) return setError('Las contraseñas no coinciden.');
    setLoading(true);
    const err = await registerWithInvitation({ token, fullName, email, password });
    setLoading(false);
    if (err) return setError(err);
    // Entramos a la app limpia (sin el código en la dirección).
    window.location.replace('/');
  };

  const field = (id, label, Icon, props) => (
    <div className="login-card__field">
      <label className="login-card__label" htmlFor={id}>{label}</label>
      <div className="login-card__input-wrapper">
        <Icon size={18} className="login-card__input-icon" />
        <input id={id} className="login-card__input" required {...props} />
      </div>
    </div>
  );

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-card__header">
          <h1 className="login-card__title">Crea tu cuenta</h1>
          <p className="login-card__subtitle">Fuiste invitado a AutoPro</p>
        </div>
        <form className="login-card__form" onSubmit={handleSubmit}>
          {error && <div className="login-card__error" role="alert">{error}</div>}
          {field('inv-name', 'Nombre completo', User, { type: 'text', value: fullName, onChange: (e) => setFullName(e.target.value), autoComplete: 'name' })}
          {field('inv-email', 'Correo electrónico', Mail, { type: 'email', value: email, onChange: (e) => setEmail(e.target.value), autoComplete: 'email' })}
          {field('inv-pass', 'Contraseña (mínimo 10 caracteres)', Lock, { type: 'password', value: password, onChange: (e) => setPassword(e.target.value), autoComplete: 'new-password' })}
          {field('inv-confirm', 'Repite la contraseña', Lock, { type: 'password', value: confirm, onChange: (e) => setConfirm(e.target.value), autoComplete: 'new-password' })}
          <button type="submit" className="login-card__submit" disabled={loading}>
            {loading ? <span className="login-card__spinner" /> : 'Crear cuenta'}
          </button>
          <button type="button" className="login-card__google-btn" onClick={() => window.location.replace('/')}>
            Ya tengo cuenta
          </button>
        </form>
      </div>
    </div>
  );
}
