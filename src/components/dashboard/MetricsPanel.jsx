import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../utils/supabase';
import { useAuth } from '../../context/AuthContext';
import { useBoard, isColumnDone } from '../../context/BoardContext';
import './MetricsPanel.css';

const DAY = 86400000;
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

function Bars({ rows, unit = '', empty }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="metrics__empty">{empty}</p>;
  return (
    <ul className="metrics__bars">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="metrics__bar-label" title={r.label}>{r.label}</span>
          <span className="metrics__bar-track"><span className="metrics__bar-fill" style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="metrics__bar-value">{r.value}{unit}</span>
        </li>
      ))}
    </ul>
  );
}

/** Métricas: atrasadas, carga por persona, tiempo por columna y terminadas por mes. */
export default function MetricsPanel({ onOpenCard }) {
  const { cards, columns } = useBoard();
  const { activeUsers } = useAuth();
  const [events, setEvents] = useState([]);

  useEffect(() => {
    let cancelled = false;
    supabase.from('activity_log').select('cardId,actionType,oldValue,newValue,createdAt')
      .in('actionType', ['card_created', 'card_moved']).order('createdAt', { ascending: true }).limit(5000)
      .then(({ data }) => { if (!cancelled && data) setEvents(data); });
    return () => { cancelled = true; };
  }, []);

  const m = useMemo(() => {
    const active = cards.filter((c) => !c.archived);
    const doneIds = new Set(columns.filter((c) => isColumnDone(c, columns)).map((c) => c.id));
    const now = Date.now();
    const todayKey = new Date().toISOString().slice(0, 10);

    const overdue = active
      .filter((c) => c.dueDate && String(c.dueDate).slice(0, 10) < todayKey && !doneIds.has(c.columnId))
      .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));

    const workload = activeUsers
      .map((u) => ({ label: u.fullName, value: active.filter((c) => !doneIds.has(c.columnId) && (c.assignees || []).includes(u.id)).length }))
      .filter((r) => r.value > 0).sort((a, b) => b.value - a.value);

    // Tiempo por columna: segmentos entre movimientos de cada tarjeta
    const byCard = {};
    events.forEach((e) => { (byCard[e.cardId] ||= []).push(e); });
    const sums = {};
    const add = (col, ms) => { if (col && ms >= 0) { (sums[col] ||= []).push(ms); } };
    active.forEach((card) => {
      const ev = byCard[card.id] || [];
      const moves = ev.filter((e) => e.actionType === 'card_moved');
      const created = ev.find((e) => e.actionType === 'card_created');
      let t = new Date(created?.createdAt || card.createdAt || now).getTime();
      if (moves.length === 0) {
        if (!doneIds.has(card.columnId)) add(card.columnId, now - t);
        return;
      }
      moves.forEach((mv) => { const tm = new Date(mv.createdAt).getTime(); add(mv.oldValue, tm - t); t = tm; });
      if (!doneIds.has(card.columnId)) add(card.columnId, now - t);
    });
    const perColumn = columns
      .filter((c) => sums[c.id]?.length)
      .map((c) => ({ label: c.name, value: Math.round((sums[c.id].reduce((a, b) => a + b, 0) / sums[c.id].length / DAY) * 10) / 10 }));

    // Terminadas por mes (últimos 6)
    const months = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); months.push({ key: monthKey(d), label: `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, value: 0 }); }
    active.filter((c) => doneIds.has(c.columnId)).forEach((card) => {
      const lastIntoDone = (byCard[card.id] || []).filter((e) => e.actionType === 'card_moved' && doneIds.has(e.newValue)).pop();
      const when = new Date(lastIntoDone?.createdAt || card.updatedAt || card.createdAt || now);
      const bucket = months.find((x) => x.key === monthKey(when));
      if (bucket) bucket.value += 1;
    });

    return { overdue, workload, perColumn, months, doneThisMonth: months[months.length - 1].value };
  }, [cards, columns, events, activeUsers]);

  return (
    <section className="dashboard-section metrics">
      <div className="dashboard-section__header">
        <h2 className="dashboard-section__title">Métricas</h2>
      </div>

      <div className="metrics__tiles">
        <div className="metrics__tile metrics__tile--alert">
          <span className="metrics__tile-value">{m.overdue.length}</span>
          <span className="metrics__tile-label">Tarjetas atrasadas</span>
        </div>
        <div className="metrics__tile">
          <span className="metrics__tile-value">{m.doneThisMonth}</span>
          <span className="metrics__tile-label">Terminadas este mes</span>
        </div>
      </div>

      <div className="metrics__grid">
        <div>
          <h3 className="metrics__title">Carga por persona <small>(tarjetas abiertas)</small></h3>
          <Bars rows={m.workload} empty="Nadie tiene tarjetas abiertas asignadas." />
        </div>
        <div>
          <h3 className="metrics__title">Tiempo promedio por columna <small>(días)</small></h3>
          <Bars rows={m.perColumn} unit=" d" empty="Aún no hay movimientos suficientes." />
        </div>
        <div>
          <h3 className="metrics__title">Terminadas por mes</h3>
          <Bars rows={m.months} empty="" />
        </div>
        <div>
          <h3 className="metrics__title">Atrasadas <small>(las 5 más antiguas)</small></h3>
          {m.overdue.length === 0 ? <p className="metrics__empty">Nada atrasado. 🎉</p> : (
            <ul className="metrics__overdue">
              {m.overdue.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => onOpenCard?.(c.id)}>
                    <span>{c.title}</span>
                    <small>venció {new Date(c.dueDate).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
