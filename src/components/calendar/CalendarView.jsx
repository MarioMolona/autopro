import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useBoard, isColumnDone } from '../../context/BoardContext';
import { useAuth } from '../../context/AuthContext';
import CardDetailModal from '../board/CardDetailModal';
import './CalendarView.css';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const pad = (n) => String(n).padStart(2, '0');
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Calendario editorial: muestra las tarjetas por fecha límite.
 * Arrastra una tarjeta a otro día para cambiar su fecha (admin y editor).
 */
export default function CalendarView() {
  const { cards, columns, updateCard, selectedCard, setSelectedCard } = useBoard();
  const { activeRole } = useAuth();
  const canEdit = activeRole === 'admin' || activeRole === 'user';

  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [dragOver, setDragOver] = useState('');

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // lunes = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const active = cards.filter((c) => !c.archived);
  const byDay = {};
  active.forEach((c) => {
    if (!c.dueDate) return;
    const key = String(c.dueDate).slice(0, 10);
    (byDay[key] ||= []).push(c);
  });
  const withoutDate = active.filter((c) => !c.dueDate);
  const colDone = (c) => isColumnDone(columns.find((col) => col.id === c.columnId), columns);

  const onDrop = (e, key) => {
    e.preventDefault();
    setDragOver('');
    const id = e.dataTransfer.getData('text/plain');
    const card = cards.find((c) => String(c.id) === id);
    if (card && canEdit && String(card.dueDate || '').slice(0, 10) !== key) updateCard(card.id, { dueDate: key });
  };

  const chip = (card) => (
    <button
      key={card.id}
      type="button"
      draggable={canEdit}
      onDragStart={(e) => e.dataTransfer.setData('text/plain', String(card.id))}
      className={`cal-chip cal-chip--${card.priority || 'medium'} ${colDone(card) ? 'cal-chip--done' : ''}`}
      title={card.title}
      onClick={() => setSelectedCard(card)}
    >
      {card.title}
    </button>
  );

  return (
    <div className="calendar">
      <header className="calendar__header">
        <h1 className="calendar__title">{MONTHS[month]} {year}</h1>
        <div className="calendar__nav">
          <button type="button" className="calendar__print" onClick={() => window.print()} title="Imprimir o guardar como PDF">🖨 Imprimir / PDF</button>
          <button type="button" onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Mes anterior"><ChevronLeft size={18} /></button>
          <button type="button" className="calendar__today" onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))}>Hoy</button>
          <button type="button" onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Mes siguiente"><ChevronRight size={18} /></button>
        </div>
      </header>

      <div className="calendar__legend">
        <span><i className="cal-dot cal-dot--urgent" /> Urgente</span>
        <span><i className="cal-dot cal-dot--high" /> Alta</span>
        <span><i className="cal-dot cal-dot--medium" /> Media</span>
        <span><i className="cal-dot cal-dot--low" /> Baja</span>
        <span className="calendar__legend-note">{canEdit ? 'Arrastra una tarjeta a otro día para cambiar su fecha.' : ''}</span>
      </div>

      <div className="calendar__grid">
        {WEEKDAYS.map((w) => <div key={w} className="calendar__weekday">{w}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} className="calendar__cell calendar__cell--empty" />;
          const key = toKey(d);
          const list = byDay[key] || [];
          const isToday = key === toKey(today);
          return (
            <div
              key={key}
              className={`calendar__cell ${isToday ? 'calendar__cell--today' : ''} ${dragOver === key ? 'calendar__cell--over' : ''}`}
              onDragOver={(e) => { if (canEdit) { e.preventDefault(); setDragOver(key); } }}
              onDragLeave={() => setDragOver('')}
              onDrop={(e) => onDrop(e, key)}
            >
              <span className="calendar__day">{d.getDate()}</span>
              <div className="calendar__cards">
                {list.slice(0, 3).map(chip)}
                {list.length > 3 && <span className="calendar__more">+{list.length - 3} más</span>}
              </div>
            </div>
          );
        })}
      </div>

      {withoutDate.length > 0 && (
        <section className="calendar__nodate">
          <h2>Sin fecha límite ({withoutDate.length})</h2>
          <div className="calendar__nodate-list">{withoutDate.map(chip)}</div>
        </section>
      )}

      {selectedCard && <CardDetailModal card={selectedCard} onClose={() => setSelectedCard(null)} />}
    </div>
  );
}
