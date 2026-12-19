import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../utils/supabase';
import { useAuth } from '../../context/AuthContext';
import { useBoard } from '../../context/BoardContext';
import { ACCEPT_ATTR } from '../../utils/fileRules';
import { uploadFiles, hasFiles } from '../../utils/attachFiles';
import './ReportsPopover.css';

/** Estado que se guarda en el navegador: el borrador no se pierde al replegar el panel ni al recargar. */
function useDraft(key, initial) {
  const [value, setValue] = useState(() => {
    try { const v = localStorage.getItem(key); return v === null ? initial : JSON.parse(v); } catch { return initial; }
  });
  useEffect(() => {
    try {
      const empty = value === initial || value === '' || (Array.isArray(value) && value.length === 0);
      if (empty) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value));
    } catch { /* sin almacenamiento */ }
  }, [key, value, initial]);
  return [value, setValue];
}

/** Adjuntar archivos: se suben y se agregan al texto como enlaces. Devuelve props para el cuadro y el botón. */
function useAttachInto(setText) {
  const { uploadFile } = useBoard();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const attach = async (files) => {
    if (!files?.length) return;
    setBusy(true); setNote('');
    try {
      const { uploaded, rejected } = await uploadFiles(files, uploadFile);
      if (rejected.length) setNote('No se adjuntó: ' + rejected.join(' · '));
      if (uploaded.length) setText((t) => `${t}${t && !t.endsWith('\n') ? '\n' : ''}${uploaded.map((u) => `📎 ${u.name}: ${u.url}`).join('\n')}\n`);
    } finally { setBusy(false); }
  };
  const dropProps = {
    onDragOver: (e) => { if (hasFiles(e)) e.preventDefault(); },
    onDrop: (e) => { if (hasFiles(e)) { e.preventDefault(); attach(e.dataTransfer.files); } },
  };
  const button = (
    <label className="rp__hint" style={{ cursor: 'pointer' }}>
      📎 {busy ? 'Subiendo…' : 'Adjuntar archivo (o arrástralo al texto)'}
      <input type="file" multiple accept={ACCEPT_ATTR} style={{ display: 'none' }} onChange={(e) => { attach(e.target.files); e.target.value = ''; }} />
    </label>
  );
  return { dropProps, button, note };
}

const STATUS = { pending: 'En cola', working: 'En proceso', done: 'Resuelta', failed: 'Falló' };
const fmt = (d) => new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Formulario que ve cualquier usuario: asunto + reporte. Solo el administrador lo lee. */
function ReportForm({ onDone }) {
  const [subject, setSubject] = useDraft('autopro_draft_report_subject', '');
  const [body, setBody] = useDraft('autopro_draft_report_body', '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const attach = useAttachInto(setBody);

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

  if (sent) {
    return (
      <div className="rp__pad">
        <p className="rp__ok">¡Gracias! Tu reporte se envió al administrador.</p>
        <button type="button" className="rp__btn" onClick={() => { setSent(false); onDone(); }}>Cerrar</button>
      </div>
    );
  }
  return (
    <form className="rp__pad rp__form" onSubmit={submit}>
      {error && <div className="rp__msg rp__msg--err" role="alert">{error}</div>}
      <input id="rp-subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120}
        placeholder="Asunto (ej. No puedo mover una tarjeta)" autoFocus />
      <textarea id="rp-body" value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={4000}
        placeholder="¿Qué pasó? Cuéntanos qué estabas haciendo y qué esperabas." {...attach.dropProps} />
      {attach.button}
      {attach.note && <div className="rp__msg rp__msg--err">{attach.note}</div>}
      <button type="submit" className="rp__btn rp__btn--primary" disabled={loading}>{loading ? 'Enviando…' : 'Enviar reporte'}</button>
    </form>
  );
}

/** Panel del administrador: Bandeja · Redactar · Cola. */
function AdminTabs({ active }) {
  const { allUsers } = useAuth();
  const [tab, setTab] = useState('draft'); // pantalla inicial: Redactar
  const [reports, setReports] = useState([]);
  const [fixes, setFixes] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [title, setTitle] = useDraft('autopro_draft_fix_title', '');
  const [body, setBody] = useDraft('autopro_draft_fix_body', '');
  const [reportIds, setReportIds] = useDraft('autopro_draft_fix_reports', []);
  const [mode, setMode] = useState('night');
  const attachFix = useAttachInto(setBody);
  const [msg, setMsg] = useState(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const [r, f] = await Promise.all([
      supabase.from('problem_reports').select('*').order('createdAt', { ascending: false }).limit(200),
      supabase.from('fix_requests').select('*').order('createdAt', { ascending: false }).limit(30),
    ]);
    if (r.data) setReports(r.data);
    if (f.data) setFixes(f.data);
  }, []);

  // Solo consulta mientras el panel está a la vista (ahorra trabajo al servidor)
  useEffect(() => {
    if (!active) return undefined;
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load, active]);

  const author = (id) => allUsers.find((u) => u.id === id)?.fullName || 'Alguien';
  const visible = reports.filter((r) => showArchived || r.status !== 'archived');
  const unread = reports.filter((r) => r.status === 'new').length;
  const current = reports.find((r) => r.id === selected);

  const setStatus = async (report, status) => {
    setReports((prev) => prev.map((r) => (r.id === report.id ? { ...r, status } : r)));
    await supabase.from('problem_reports').update({ status }).eq('id', report.id);
  };
  const open = (r) => { setSelected(r.id); if (r.status === 'new') setStatus(r, 'read'); };

  const useInDraft = (r) => {
    setTitle((t) => t || r.subject);
    setBody((b) => `${b ? b + '\n\n' : ''}Reporte de ${author(r.authorId)} — ${r.subject}\n${r.body}`);
    setReportIds((ids) => (ids.includes(r.id) ? ids : [...ids, r.id]));
    setMsg(null);
    setTab('draft');
  };

  const send = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (title.trim().length < 3 || body.trim().length < 5) return setMsg({ error: 'Escribe un título y qué hay que corregir.' });
    setSending(true);
    const { error } = await supabase.from('fix_requests').insert({ title: title.trim(), body: body.trim(), mode, reportIds });
    setSending(false);
    if (error) return setMsg({ error: 'No se pudo enviar: ' + error.message });
    setMsg({ ok: mode === 'now'
      ? 'Enviado como URGENTE. Si Claude tiene el chat abierto lo atiende en minutos; si no, a las 2:00 am (hora centro de México).'
      : 'Enviado. Claude lo atenderá a las 2:00 am (hora centro de México).' });
    setTitle(''); setBody(''); setReportIds([]);
    load();
  };

  return (
    <>
      <div className="rp__tabs" role="tablist">
        <button type="button" role="tab" className={tab === 'inbox' ? 'is-active' : ''} onClick={() => setTab('inbox')}>
          Bandeja{unread > 0 && <span className="rp__badge">{unread}</span>}
        </button>
        <button type="button" role="tab" className={tab === 'draft' ? 'is-active' : ''} onClick={() => setTab('draft')}>Redactar</button>
        <button type="button" role="tab" className={tab === 'queue' ? 'is-active' : ''} onClick={() => setTab('queue')}>Cola</button>
      </div>

      {tab === 'inbox' && (
        <div className="rp__pad">
          <label className="rp__check"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Ver archivados</label>
          <ul className="rp__list">
            {visible.length === 0 && <li className="rp__empty">No hay reportes.</li>}
            {visible.map((r) => (
              <li key={r.id}>
                <button type="button" className={`rp__item ${selected === r.id ? 'is-active' : ''} ${r.status === 'new' ? 'is-new' : ''}`} onClick={() => open(r)}>
                  <strong>{r.subject}</strong>
                  <small>{author(r.authorId)} · {fmt(r.createdAt)}{r.status === 'archived' ? ' · archivado' : ''}</small>
                </button>
              </li>
            ))}
          </ul>
          {current && (
            <article className="rp__detail">
              <h4>{current.subject}</h4>
              <small>{author(current.authorId)} · {fmt(current.createdAt)}</small>
              <p>{current.body}</p>
              <div className="rp__actions">
                <button type="button" className="rp__btn rp__btn--primary" onClick={() => useInDraft(current)}>Usar en la redacción →</button>
                {current.status !== 'archived'
                  ? <button type="button" className="rp__btn" onClick={() => setStatus(current, 'archived')}>Archivar</button>
                  : <button type="button" className="rp__btn" onClick={() => setStatus(current, 'read')}>Desarchivar</button>}
              </div>
            </article>
          )}
        </div>
      )}

      {tab === 'draft' && (
        <form className="rp__pad rp__form" onSubmit={send}>
          <p className="rp__hint">Claude solo recibe el texto que escribes aquí.</p>
          {msg?.error && <div className="rp__msg rp__msg--err" role="alert">{msg.error}</div>}
          {msg?.ok && <div className="rp__msg rp__msg--ok" role="status">{msg.ok}</div>}
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Título (ej. El filtro de fechas no funciona)" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={7} maxLength={8000} {...attachFix.dropProps}
            placeholder="Describe qué falla y qué debería pasar. También puedes traer un reporte con “Usar en la redacción”." />
          {attachFix.button}
          {attachFix.note && <small style={{ color: 'var(--color-danger)' }}>{attachFix.note}</small>}
          {reportIds.length > 0 && <small>Basado en {reportIds.length} reporte(s).</small>}
          <label className="rp__radio"><input type="radio" name="rp-mode" checked={mode === 'night'} onChange={() => setMode('night')} /> Esta noche a las 2:00 am (hora centro de México)</label>
          <label className="rp__radio"><input type="radio" name="rp-mode" checked={mode === 'now'} onChange={() => setMode('now')} /> Ahora</label>
          <button type="submit" className="rp__btn rp__btn--primary" disabled={sending}>{sending ? 'Enviando…' : 'Enviar a Claude'}</button>
        </form>
      )}

      {tab === 'queue' && (
        <div className="rp__pad">
          <ul className="rp__list">
            {fixes.length === 0 && <li className="rp__empty">Aún no has enviado nada.</li>}
            {fixes.map((f) => (
              <li key={f.id} className="rp__fix">
                <div><strong>{f.title}</strong> <span className={`rp__chip rp__chip--${f.status}`}>{STATUS[f.status]}</span></div>
                <small>{f.mode === 'now' ? 'Ahora' : 'Noche 2:00 am'} · enviada {fmt(f.createdAt)}{f.finishedAt ? ` · terminada ${fmt(f.finishedAt)}` : ''}</small>
                {f.resultNote && <p className="rp__note">{f.resultNote}</p>}
              </li>
            ))}
          </ul>
          <button type="button" className="rp__btn" onClick={load}>Actualizar</button>
        </div>
      )}
    </>
  );
}

/** Panel desplegable "Reportar un problema" (junto al botón del menú). */
// Cosas que "tapan" el panel mientras están abiertas (el panel se oculta y vuelve al cerrarlas)
const COVERS = '.modal-overlay, .settings-modal-overlay, .profile-modal-overlay, .header__dropdown, .bnav__sheet';

/**
 * Panel "Reportar un problema". Nunca se destruye y permanece al cambiar de pantalla. Con ventanas, menús o
 * tarjetas abiertas se oculta un momento y vuelve solo al cerrarlas, con lo que se estaba escribiendo.
 */
export default function ReportsPopover({ isOpen, onClose }) {
  const { activeRole } = useAuth();
  const ref = useRef(null);
  const [covered, setCovered] = useState(false);
  const coveredRef = useRef(false);
  coveredRef.current = covered;

  useEffect(() => {
    if (!isOpen) return undefined;
    const check = () => setCovered(!!document.querySelector(COVERS));
    check();
    const t = setInterval(check, 250);
    return () => clearInterval(t);
  }, [isOpen]);

  // El panel NO se cierra al cambiar de pantalla ni al tocar fuera: se queda a la vista para poder analizar
  // las funciones. Solo se cierra con la × / el botón del menú / Esc (y no pierde lo escrito).
  useEffect(() => {
    if (!isOpen) return undefined;
    const esc = (e) => { if (e.key === 'Escape' && !coveredRef.current) onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [isOpen, onClose]);

  return (
    <div className="rp" ref={ref} role="dialog" aria-label="Reportar un problema" style={!isOpen || covered ? { display: 'none' } : undefined}>
      <div className="rp__head">
        <strong>Reportar un problema</strong>
        <button type="button" className="rp__x" onClick={onClose} aria-label="Cerrar">×</button>
      </div>
      {activeRole === 'admin' ? <AdminTabs active={isOpen && !covered} /> : <ReportForm onDone={onClose} />}
    </div>
  );
}
