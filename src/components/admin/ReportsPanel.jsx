import { useCallback, useEffect, useState } from 'react';
import { Inbox, Send, RefreshCw, Archive, MailOpen } from 'lucide-react';
import { supabase } from '../../utils/supabase';
import { useAuth } from '../../context/AuthContext';
import './ReportsPanel.css';

const STATUS = { pending: 'En cola', working: 'En proceso', done: 'Resuelta', failed: 'Falló' };
const fmt = (d) => new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * Panel del administrador (solo él lo ve):
 *  1) Bandeja de entrada con los reportes de los usuarios.
 *  2) Redacción de la corrección que se envía a Claude (esta noche a las 2:00 am, o ahora)
 *     y la cola de correcciones enviadas con su estado.
 */
export default function ReportsPanel() {
  const { allUsers, activeRole } = useAuth();
  const [reports, setReports] = useState([]);
  const [fixes, setFixes] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [reportIds, setReportIds] = useState([]);
  const [mode, setMode] = useState('night');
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

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  if (activeRole !== 'admin') return null; // doble seguro: la base de datos también lo impide

  const author = (id) => allUsers.find((u) => u.id === id)?.fullName || 'Alguien';
  const visible = reports.filter((r) => (showArchived ? true : r.status !== 'archived'));
  const unread = reports.filter((r) => r.status === 'new').length;

  const setStatus = async (report, status) => {
    setReports((prev) => prev.map((r) => (r.id === report.id ? { ...r, status } : r)));
    await supabase.from('problem_reports').update({ status }).eq('id', report.id);
  };

  const open = (report) => {
    setSelected(report.id);
    if (report.status === 'new') setStatus(report, 'read');
  };

  const useInDraft = (report) => {
    setTitle((t) => t || report.subject);
    setBody((b) => `${b ? b + '\n\n' : ''}Reporte de ${author(report.authorId)} — ${report.subject}\n${report.body}`);
    setReportIds((ids) => (ids.includes(report.id) ? ids : [...ids, report.id]));
    setMsg(null);
  };

  const send = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (title.trim().length < 3 || body.trim().length < 5) {
      return setMsg({ error: 'Escribe un título y la descripción de lo que hay que corregir.' });
    }
    setSending(true);
    const { error } = await supabase.from('fix_requests').insert({ title: title.trim(), body: body.trim(), mode, reportIds });
    setSending(false);
    if (error) return setMsg({ error: 'No se pudo enviar: ' + error.message });
    setMsg({
      ok: mode === 'now'
        ? 'Enviado como URGENTE. Si Claude tiene el chat abierto lo atiende en minutos; si no, se ejecuta a las 2:00 am (hora centro de México).'
        : 'Enviado. Claude lo atenderá a las 2:00 am (hora centro de México).',
    });
    setTitle(''); setBody(''); setReportIds([]);
    load();
  };

  const current = reports.find((r) => r.id === selected);

  return (
    <div className="reports">
      <header className="reports__header">
        <h1>Reportes y correcciones</h1>
        <p>Solo tú ves esta pantalla. Claude solo recibe el texto que tú redactas y envías.</p>
      </header>

      <div className="reports__grid">
        {/* 1. Bandeja de entrada */}
        <section className="reports__col">
          <div className="reports__col-head">
            <h2><Inbox size={16} /> Bandeja de entrada {unread > 0 && <span className="reports__badge">{unread}</span>}</h2>
            <label className="reports__check">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Ver archivados
            </label>
          </div>

          <ul className="reports__list">
            {visible.length === 0 && <li className="reports__empty">No hay reportes.</li>}
            {visible.map((r) => (
              <li key={r.id}>
                <button type="button" className={`reports__item ${selected === r.id ? 'reports__item--active' : ''} ${r.status === 'new' ? 'reports__item--new' : ''}`} onClick={() => open(r)}>
                  <strong>{r.subject}</strong>
                  <small>{author(r.authorId)} · {fmt(r.createdAt)}{r.status === 'archived' ? ' · archivado' : ''}</small>
                </button>
              </li>
            ))}
          </ul>

          {current && (
            <article className="reports__detail">
              <h3>{current.subject}</h3>
              <small>{author(current.authorId)} · {fmt(current.createdAt)}</small>
              <p>{current.body}</p>
              <div className="reports__actions">
                <button type="button" className="reports__btn reports__btn--primary" onClick={() => useInDraft(current)}>Usar en la redacción →</button>
                {current.status !== 'archived'
                  ? <button type="button" className="reports__btn" onClick={() => setStatus(current, 'archived')}><Archive size={14} /> Archivar</button>
                  : <button type="button" className="reports__btn" onClick={() => setStatus(current, 'read')}><MailOpen size={14} /> Desarchivar</button>}
              </div>
            </article>
          )}
        </section>

        {/* 2. Redacción + cola */}
        <section className="reports__col">
          <div className="reports__col-head"><h2><Send size={16} /> Redactar corrección para Claude</h2></div>
          <form className="reports__form" onSubmit={send}>
            {msg?.error && <div className="reports__msg reports__msg--err" role="alert">{msg.error}</div>}
            {msg?.ok && <div className="reports__msg reports__msg--ok" role="status">{msg.ok}</div>}
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título (ej. El filtro de fechas no funciona)" maxLength={120} />
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} maxLength={8000}
              placeholder="Describe qué falla y qué debería pasar. También puedes traer un reporte con “Usar en la redacción” y editarlo." />
            {reportIds.length > 0 && <small>Basado en {reportIds.length} reporte(s) de la bandeja.</small>}
            <div className="reports__radios">
              <label><input type="radio" name="mode" checked={mode === 'night'} onChange={() => setMode('night')} /> Esta noche a las 2:00 am (hora centro de México)</label>
              <label><input type="radio" name="mode" checked={mode === 'now'} onChange={() => setMode('now')} /> Ahora</label>
            </div>
            <button type="submit" className="reports__btn reports__btn--primary" disabled={sending}>{sending ? 'Enviando…' : 'Enviar a Claude'}</button>
          </form>

          <div className="reports__col-head" style={{ marginTop: 18 }}>
            <h2>Cola de correcciones</h2>
            <button type="button" className="reports__btn" onClick={load} aria-label="Actualizar"><RefreshCw size={14} /></button>
          </div>
          <ul className="reports__list">
            {fixes.length === 0 && <li className="reports__empty">Aún no has enviado nada.</li>}
            {fixes.map((f) => (
              <li key={f.id} className="reports__fix">
                <div><strong>{f.title}</strong> <span className={`reports__chip reports__chip--${f.status}`}>{STATUS[f.status]}</span></div>
                <small>{f.mode === 'now' ? 'Ahora' : 'Noche 2:00 am'} · enviada {fmt(f.createdAt)}{f.finishedAt ? ` · terminada ${fmt(f.finishedAt)}` : ''}</small>
                {f.resultNote && <p className="reports__note">{f.resultNote}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
