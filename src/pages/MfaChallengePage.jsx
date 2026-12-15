import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './LoginPage.css';

/** Segundo paso del inicio de sesión (verificación en dos pasos). */
export default function MfaChallengePage() {
  const { verifyMfaChallenge, logout } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code.trim())) return setError('Escribe los 6 dígitos de tu app autenticadora.');
    setLoading(true);
    const err = await verifyMfaChallenge(code);
    setLoading(false);
    if (err) { setError(err); setCode(''); }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-card__header">
          <h1 className="login-card__title">Verificación en dos pasos</h1>
          <p className="login-card__subtitle">Escribe el código de 6 dígitos de tu app autenticadora</p>
        </div>
        <form className="login-card__form" onSubmit={submit}>
          {error && <div className="login-card__error" role="alert">{error}</div>}
          <div className="login-card__field">
            <label className="login-card__label" htmlFor="mfa-code">Código</label>
            <div className="login-card__input-wrapper">
              <ShieldCheck size={18} className="login-card__input-icon" />
              <input id="mfa-code" className="login-card__input" inputMode="numeric" autoComplete="one-time-code"
                maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus placeholder="123456" />
            </div>
          </div>
          <button type="submit" className="login-card__submit" disabled={loading}>
            {loading ? <span className="login-card__spinner" /> : 'Verificar'}
          </button>
          <button type="button" className="login-card__google-btn" onClick={logout}>Cancelar y salir</button>
        </form>
      </div>
    </div>
  );
}
