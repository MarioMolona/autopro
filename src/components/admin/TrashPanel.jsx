import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { supabase } from '../../utils/supabase';
import { useAuth } from '../../context/AuthContext';
import { useBoard } from '../../context/BoardContext';
import './TrashPanel.css';

const DAY = 86400000;
const KEEP_DAYS = 30;
const daysLeft = (deletedAt) => Math.max(0, KEEP_DAYS - Math.floor((Date.now() - new Date(deletedAt).getTime()) / DAY));
const fmt = (d) => new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Papelera (solo administradores): restaurar tarjetas y columnas borradas durante 30 días. */
export default function TrashPanel() {
  const { activeRole } = useAuth();
  const { refreshBoard } = useBoard();
  const [cards, setCards] = useState([]);
  const [columns, setColumns] = useState([]);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);

  const load = useCallback(async () => {
    const [c, k] = await Promise.all([
      supabase.from('cards').select('id,title,columnId,deletedAt,deletedWithColumn').not('deletedAt', 'is', null).order('deletedAt', { ascending: false }),
      supabase.from('columns').select('id,name,deletedAt').not('deletedAt', 'is', null).order('deletedAt', { ascending: false }),
    ]);
    if (c.data) setCards(c.data);
    if (k.data) setColumns(k.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (activeRole !== 'admin') return null;

  const fail = (error) => setMsg({ error: error.message });
  const done = async (text) => { setMsg({ ok: text }); await load(); refreshBoard(); setBusy(''); };

  const restoreCard = async (card) => {
    if (columns.some((c) => c.id === card.columnId)) {
      return setMsg({ error: 'Su columna también está en la papelera. Restaura primero la columna.' });
    }
    setBusy(card.id);
    const { error } = await supabase.from('cards').update({ deletedAt: null, deletedWithColumn: false }).eq('id', card.id);
    if (error) { setBusy(''); return fail(error); }
    done(`Tarjeta "${card.title}" restaurada.`);
  };

  const restoreColumn = async (col) => {
    setBusy(col.id);
    const r1 = await supabase.from('columns').update({ deletedAt: null }).eq('id', col.id);
    if (r1.error) { setBusy(''); return fail(r1.error); }
    const r2 = await supabase.from('cards').update({ deletedAt: null, deletedWithColumn: false }).eq('columnId', col.id).eq('deletedWithColumn', true);
    if (r2.error) { setBusy(''); return fail(r2.error); }
    done(`Columna "${col.name}" restaurada con sus tarjetas.`);
  };

  const purgeOne = async (table, id, label) => {
    if (!window.confirm(`¿Borrar "${label}" para siempre? Ya no se podrá recuperar.`)) return;
    setBusy(id);
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) { setBusy(''); return fail(error); }
    done('Borrado definitivamente.');
  };

  const emptyAll = async () => {
    if (!window.confirm('¿Vaciar la papelera? Todo lo que contiene se borrará para siempre.')) return;
    setBusy('all');
    const { error } = await supabase.rpc('purge_trash', { p_days: 0 });
    if (error) { setBusy(''); return fail(error); }
    done('Papelera vaciada.');
  };

  const single = cards.filter((c) => !c.deletedWithColumn);
  const withColumn = (colId) => cards.filter((c) => c.deletedWithColumn && c.columnId === colId);
  const empty = single.length === 0 && columns.length === 0;

  return (
    <div className="trash">
      <header className="trash__header">
        <div>
          <h1>Papelera</h1>
          <p>Lo que borras aquí se conserva {KEEP_DAYS} días y se puede restaurar. Después se elimina para siempre.</p>
        </div>
        {!empty && <button type="button" className="trash__btn trash__btn--danger" disabled={!!busy} onClick={emptyAll}>Vaciar papelera</button>}
      </header>

      {msg?.ok && <div className="trash__msg trash__msg--ok" role="status">{msg.ok}</div>}
      {msg?.error && <div className="trash__msg trash__msg--err" role="alert">{msg.error}</div>}
      {empty && <p className="trash__empty">La papelera está vacía.</p>}

      {columns.length > 0 && (
        <section>
          <h2>Columnas</h2>
          <ul className="trash__list">
            {columns.map((col) => (
              <li key={col.id}>
                <div className="trash__info">
                  <strong>{col.name}</strong>
                  <small>Borrada {fmt(col.deletedAt)} · con {withColumn(col.id).length} tarjeta(s) · se elimina en {daysLeft(col.deletedAt)} día(s)</small>
                </div>
                <button type="button" className="trash__btn" disabled={!!busy} onClick={() => restoreColumn(col)}><RotateCcw size={14} /> Restaurar</button>
                <button type="button" className="trash__btn trash__btn--danger" disabled={!!busy} onClick={() => purgeOne('columns', col.id, col.name)}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {single.length > 0 && (
        <section>
          <h2>Tarjetas</h2>
          <ul className="trash__list">
            {single.map((card) => (
              <li key={card.id}>
                <div className="trash__info">
                  <strong>{card.title}</strong>
                  <small>Borrada {fmt(card.deletedAt)} · se elimina en {daysLeft(card.deletedAt)} día(s)</small>
                </div>
                <button type="button" className="trash__btn" disabled={!!busy} onClick={() => restoreCard(card)}><RotateCcw size={14} /> Restaurar</button>
                <button type="button" className="trash__btn trash__btn--danger" disabled={!!busy} onClick={() => purgeOne('cards', card.id, card.title)}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
