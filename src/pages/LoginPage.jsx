import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import './LoginPage.css';

/**
 * Login page with email/password form and Google OAuth button.
 * Uses mock auth — any valid email from mock data logs in.
 */
export default function LoginPage() {
  const { login, resetPassword, authNotice } = useAuth();
  const [mode, setMode] = useState('login');
  const [info, setInfo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const success = await login(email, password);
    if (!success) {
      setError('Credenciales incorrectas o usuario no registrado');
    }
    setIsLoading(false);
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIsLoading(true);
    const err = await resetPassword(email);
    if (err) setError('No se pudo enviar el correo: ' + err);
    else setInfo('Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.');
    setIsLoading(false);
  };

  return (
    <div className="login-page">
      <div className="login-page__bg-shapes">
        <div className="login-page__shape login-page__shape--1" />
        <div className="login-page__shape login-page__shape--2" />
        <div className="login-page__shape login-page__shape--3" />
      </div>

      <div className="login-card">
        <div className="login-card__header">
          <div className="login-card__logo">
            <span className="login-card__logo-icon">CF</span>
          </div>
          <h1 className="login-card__title">ContentFlow Pro</h1>
          <p className="login-card__subtitle">
            Gestión Kanban para preproducción de contenido en video
          </p>
        </div>

        {mode === 'reset' ? (
          <form className="login-card__form" onSubmit={handleReset}>
            {error && <div className="login-card__error" role="alert">{error}</div>}
            {info && <div className="login-card__error" role="status" style={{ background: 'var(--color-success-bg, #e8f7ee)', color: '#1a7f45' }}>{info}</div>}
            <div className="login-card__field">
              <label className="login-card__label" htmlFor="reset-email">Correo electrónico</label>
              <div className="login-card__input-wrapper">
                <Mail size={18} className="login-card__input-icon" />
                <input id="reset-email" type="email" className="login-card__input" placeholder="tu@email.com"
                  value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
              </div>
            </div>
            <button type="submit" className="login-card__submit" disabled={isLoading}>
              {isLoading ? <span className="login-card__spinner" /> : 'Enviar enlace'}
            </button>
            <button type="button" className="login-card__google-btn"
              onClick={() => { setMode('login'); setError(''); setInfo(''); }}>
              Volver a iniciar sesión
            </button>
          </form>
        ) : (
        <form className="login-card__form" onSubmit={handleSubmit}>
          {(error || authNotice) && (
            <div className="login-card__error" role="alert">
              {error || authNotice}
            </div>
          )}

          <div className="login-card__field">
            <label className="login-card__label" htmlFor="login-email">
              Correo electrónico
            </label>
            <div className="login-card__input-wrapper">
              <Mail size={18} className="login-card__input-icon" />
              <input
                id="login-email"
                type="email"
                className="login-card__input"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div className="login-card__field">
            <label className="login-card__label" htmlFor="login-password">
              Contraseña
            </label>
            <div className="login-card__input-wrapper">
              <Lock size={18} className="login-card__input-icon" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="login-card__input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="login-card__toggle-password"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => { setMode('reset'); setError(''); setInfo(''); }}
            style={{ background: 'none', border: 'none', color: 'var(--color-primary-600, #2563eb)', cursor: 'pointer', fontSize: '13px', textAlign: 'right', padding: 0 }}
          >
            ¿Olvidaste tu contraseña?
          </button>

          <button
            type="submit"
            className="login-card__submit"
            disabled={isLoading}
          >
            {isLoading ? (
              <span className="login-card__spinner" />
            ) : (
              'Iniciar Sesión'
            )}
          </button>
        </form>
        )}

      </div>
    </div>
  );
}
