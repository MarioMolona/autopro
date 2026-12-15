import { useState } from 'react';
import { ListChecks, Trash2 } from 'lucide-react';
import { useBoard } from '../../context/BoardContext';
import { useAuth } from '../../context/AuthContext';
import './CardExtras.css';

/** Lista de tareas dentro de la tarjeta, con barra de progreso. */
export default function CardSubtasks({ cardId }) {
  const { subtasks, addSubtask, toggleSubtask, deleteSubtask } = useBoard();
  const { activeRole, allUsers } = useAuth();
  const [text, setText] = useState('');
  const canEdit = activeRole === 'admin' || activeRole === 'user';

  const items = subtasks.filter((t) => t.cardId === cardId).sort((a, b) => a.position - b.position);
  const done = items.filter((t) => t.isDone).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  const handleAdd = async (e) => {
    e.preventDefault();
    const title = text.trim();
    if (!title) return;
    setText('');
    await addSubtask(cardId, title);
  };

  return (
    <section className="card-detail__section">
      <h3 className="card-detail__section-title">
        <ListChecks size={16} />
        Subtareas {items.length > 0 && `(${done}/${items.length})`}
      </h3>
      {items.length > 0 && (
        <div className="subtasks__bar" aria-label={`Progreso ${pct}%`}>
          <div className="subtasks__bar-fill" style={{ width: `${pct}%` }} />
        </div>
      )}
      <ul className="subtasks__list">
        {items.map((t) => (
          <li key={t.id} className={`subtasks__item ${t.isDone ? 'subtasks__item--done' : ''}`}>
            <label>
              <input
                type="checkbox"
                checked={!!t.isDone}
                disabled={!canEdit}
                onChange={() => toggleSubtask(t.id)}
              />
              <span>{t.title}</span>
              {t.createdBy && (
                <small className="subtasks__author">
                  · añadida por {allUsers.find((u) => u.id === t.createdBy)?.fullName || 'alguien'}
                </small>
              )}
            </label>
            {canEdit && (
              <button type="button" className="subtasks__delete" title="Quitar subtarea" onClick={() => deleteSubtask(t.id)}>
                <Trash2 size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {items.length === 0 && !canEdit && <p className="card-detail__empty-text">Sin subtareas.</p>}
      {canEdit && (
        <form className="subtasks__add" onSubmit={handleAdd}>
          <input
            type="text"
            placeholder="Añadir una subtarea y presionar Enter"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </form>
      )}
    </section>
  );
}
