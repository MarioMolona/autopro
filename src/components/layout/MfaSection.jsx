import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/** Perfil: activar o desactivar la verificación en dos pasos (app autenticadora). */
export default function MfaSection() {
  const { mfaEnabled, startMfaEnroll, confirmMfaEnroll, disableMfa, activeRole } = useAuth();
  const [step, setStep] = useState('idle'); // idle | enroll
  const [enroll, setEnroll] = useState(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const begin = async () => {
    setBusy(true); setMsg(null);
    const res = await startMfaEnroll();
    setBusy(false);
    if (res.error) return setMsg({ error: res.error });
    setEnroll(res); setStep('enroll'); setCode('');
  };

  const confirm = async () => {
    setBusy(true); setMsg(null);
    const err = await confirmMfaEnroll(enroll.factorId, code);
    setBusy(false);
    if (err) return setMsg({ error: err });
    setStep('idle'); setEnroll(null); setCode('');
    setMsg({ ok: 'Verificación en dos pasos activada. Desde ahora el inicio de sesión te pedirá el código.' });
  };

  const disable = async () => {
    if (!window.confirm('¿Desactivar la verificación en dos pasos? Tu cuenta quedará protegida solo con la contraseña.')) return;
    setBusy(true); setMsg(null);
    const err = await disableMfa();
    setBusy(false);
    setMsg(err ? { error: err } : { ok: 'Verificación en dos pasos desactivada.' });
  };

  return (
    <div className="profile-modal__field">
      <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <ShieldCheck size={16} /> Verificación en dos pasos {mfaEnabled && <span style={{ color: 'var(--color-success)' }}>· Activada ✓</span>}
      </label>

      {step === 'idle' && !mfaEnabled && (
        <>
          <p className="profile-modal__field-hint">
            Protege tu cuenta con un código que cambia cada 30 segundos (Google Authenticator, Microsoft Authenticator, Authy…).
            {activeRole === 'admin' && ' Como administrador, es muy recomendable.'}
          </p>
          <button type="button" className="profile-modal__btn-cancel" disabled={busy} onClick={begin}>
            {busy ? 'Preparando…' : 'Activar'}
          </button>
        </>
      )}

      {step === 'enroll' && enroll && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p className="profile-modal__field-hint">1. Escanea este código con tu app autenticadora:</p>
          {enroll.qr && <img src={enroll.qr} alt="Código QR para la app autenticadora" width={168} height={168} style={{ background: '#fff' }} />}
          <p className="profile-modal__field-hint">
            ¿No puedes escanear? Escribe esta clave en la app: <code style={{ wordBreak: 'break-all' }}>{enroll.secret}</code>
            <br />Guárdala en un lugar seguro: sirve para recuperar el acceso si pierdes el teléfono.
          </p>
          <p className="profile-modal__field-hint">2. Escribe el código de 6 dígitos que muestra la app:</p>
          <div className="profile-modal__input-wrapper">
            <input inputMode="numeric" maxLength={6} value={code} placeholder="123456" aria-label="Código de 6 dígitos"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="profile-modal__btn-cancel" disabled={busy || code.length !== 6} onClick={confirm}>
              {busy ? 'Verificando…' : 'Confirmar y activar'}
            </button>
            <button type="button" className="profile-modal__btn-cancel" onClick={() => { setStep('idle'); setEnroll(null); }}>Cancelar</button>
          </div>
        </div>
      )}

      {step === 'idle' && mfaEnabled && (
        <button type="button" className="profile-modal__btn-cancel" disabled={busy} onClick={disable}>Desactivar</button>
      )}

      {msg?.error && <p className="profile-modal__field-hint" style={{ color: 'var(--color-danger)' }}>{msg.error}</p>}
      {msg?.ok && <p className="profile-modal__field-hint" style={{ color: 'var(--color-success)' }}>{msg.ok}</p>}
    </div>
  );
}
