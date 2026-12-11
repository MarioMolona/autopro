import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { supabase } from '../../utils/supabase';
import { useBoard } from '../../context/BoardContext';
import { useAuth } from '../../context/AuthContext';
import './CardExtras.css';

const PRIORITY = { urgent: 'Urgente', high: 'Alta', medium: 'Media', low: 'Baja' };

/** Historial de la tarjeta: quién hizo qué y cuándo. */
export default function CardActivity({ card }) {
  const { columns } = useBoard();
  const { allUsers } = useAuth();
  const [events, setEvents] = useState([]);
  const [open, setOpen] = useState(false);

  const refreshKey = [card.columnId, (card.assignees || []).join(','), card.priority, card.dueDate, card.title, card.archived].join('|');

  useEffect(() => {
    let cancelled = false;
    // Pequeña espera: el cambio se guarda un instante después de verse en pantalla.
    const timer = setTimeout(() => {
      supabase.from('activity_log').select('*').eq('cardId', card.id)
        .order('createdAt', { ascending: false }).limit(40)
        .then(({ data }) => { if (!cancelled && data) setEvents(data); });
    }, 600);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [card.id, refreshKey]);

  const userName = (id) => allUsers.find((u) => u.id === id)?.fullName || 'Alguien';
  const colName = (id) => columns.find((c) => c.id === id)?.name || 'otra columna';
  const date = (d) => (d ? new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'sin fecha');

  const describe = (e) => {
    switch (e.actionType) {
      case 'card_created': return 'creó la tarjeta';
      case 'card_moved': return `movió la tarjeta de "${colName(e.oldValue)}" a "${colName(e.newValue)}"`;
      case 'assignee_added': return `asignó a ${userName(e.newValue?.userId)}`;
      case 'assignee_removed': return `quitó a ${userName(e.oldValue?.userId)} de la tarjeta`;
      case 'priority_changed': return `cambió la prioridad de ${PRIORITY[e.oldValue] || '—'} a ${PRIORITY[e.newValue] || '—'}`;
      case 'due_date_changed': return `cambió la fecha límite de ${date(e.oldValue)} a ${date(e.newValue)}`;
      case 'title_changed': return `cambió el título a "${e.newValue}"`;
      case 'card_archived': return 'archivó la tarjeta';
      default: return e.actionType;
    }
  };

  return (
    <section className="card-detail__section">
      <h3 className="card-detail__section-title activity__toggle" onClick={() => setOpen(!open)} role="button" tabIndex={0}>
        <History size={16} />
        Historial ({events.length}) <span className="activity__chevron">{open ? '▲' : '▼'}</span>
      </h3>
      {open && (
        <ul className="activity__list">
          {events.length === 0 && <li className="card-detail__empty-text">Aún no hay actividad registrada.</li>}
          {events.map((e) => (
            <li key={e.id} className="activity__item">
              <span className="activity__text"><strong>{userName(e.actorId)}</strong> {describe(e)}</span>
              <span className="activity__time">
                {new Date(e.createdAt).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
