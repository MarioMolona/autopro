import { useState } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { supabase } from '../../utils/supabase';

/** Formulario para que cualquier usuario reporte un problema. Solo el administrador lo lee. */
export default function ReportProblemModal({ isOpen, onClose }) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const close = () => { setSubject(''); setBody(''); setError(''); setSent(false); setLoading(false); onClose(); };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (subject.trim().length < 3) return setError('Escribe un asunto (mínimo 3 letras).');
    if (body.trim().length < 5) return setError('Cuéntanos qué pasó (mínimo 5 letras).');
    setLoading(true);
    // El autor lo pone la base de datos con tu sesión: no se puede enviar a nombre de otra persona.
    const { error: err } = await supabase.from('problem_reports').insert({ subject: subject.trim(), body: body.trim() });
    setLoading(false);
    if (err) return setError('No se pudo enviar: ' + err.message);
    setSent(true);
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title="Reportar un problema" size="md">
      {sent ? (
        <div className="add-member-form">
          <p>¡Gracias! Tu reporte se envió al administrador.</p>
          <div className="add-member-form__actions">
            <Button type="button" variant="primary" onClick={close}>Cerrar</Button>
          </div>
        </div>
      ) : (
        <form className="add-member-form" onSubmit={submit}>
          {error && <div role="alert" style={{ color: 'var(--color-danger)', fontSize: 13 }}>{error}</div>}
          <div className="add-member-form__field">
            <label className="add-member-form__label" htmlFor="rp-subject">Asunto</label>
            <input id="rp-subject" className="add-member-form__input" maxLength={120} value={subject}
              onChange={(e) => setSubject(e.target.value)} placeholder="Ej. No puedo mover una tarjeta" autoFocus required />
          </div>
          <div className="add-member-form__field">
            <label className="add-member-form__label" htmlFor="rp-body">¿Qué pasó?</label>
            <textarea id="rp-body" className="add-member-form__input" rows={6} maxLength={4000} value={body}
              onChange={(e) => setBody(e.target.value)} placeholder="Cuéntanos qué estabas haciendo y qué esperabas que pasara." required />
          </div>
          <div className="add-member-form__actions">
            <Button type="button" variant="ghost" onClick={close}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={loading}>{loading ? 'Enviando…' : 'Enviar reporte'}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
