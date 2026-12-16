import { useState } from 'react';
import { linkify } from '../../utils/linkify';
import MentionsList from './MentionsList';
import { DndContext, PointerSensor, TouchSensor, useSensor, useSensors, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ListChecks, Trash2, Pencil } from 'lucide-react';
import { useBoard } from '../../context/BoardContext';
import { useAuth } from '../../context/AuthContext';
import './CardExtras.css';

function SortableSubtask({ id, disabled, done, children }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id, disabled });
  return (
    <li ref={setNodeRef} {...attributes} {...listeners}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1, position: 'relative', zIndex: isDragging ? 5 : 'auto', touchAction: disabled ? 'auto' : 'manipulation' }}
      className={`subtasks__item ${done ? 'subtasks__item--done' : ''} ${isDragging ? 'subtasks__item--drag' : ''}`}>
      {children}
    </li>
  );
}

/** Lista de tareas dentro de la tarjeta, con barra de progreso. */
export default function CardSubtasks({ cardId }) {
  const { subtasks, addSubtask, toggleSubtask, deleteSubtask, updateSubtaskTitle, reorderSubtasks } = useBoard();
  const { activeRole, allUsers, activeUsers, currentUser, insertNotification } = useAuth();
  const { cards } = useBoard();
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [mention, setMention] = useState(null); // filtro actual cuando escribes @
  const [text, setText] = useState('');
  const canEdit = activeRole === 'admin' || activeRole === 'user';

  const items = subtasks.filter((t) => t.cardId === cardId).sort((a, b) => a.position - b.position);
  const canEditTitle = (t) => activeRole === 'admin' || (canEdit && t.createdBy && t.createdBy === currentUser?.id);
  // Mantener presionado ~0.25 s y arrastrar (celular y mouse)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
  );
  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const ids = items.map((t) => t.id);
    reorderSubtasks(cardId, arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)));
  };
  const saveEdit = (id) => { updateSubtaskTitle(id, editText); setEditingId(null); };
  const done = items.filter((t) => t.isDone).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  const handleAdd = async (e) => {
    e.preventDefault();
    const title = text.trim();
    if (!title) return;
    setText('');
    setMention(null);
    await addSubtask(cardId, title);
    const card = cards.find((c) => c.id === cardId);
    const low = title.toLowerCase();
    allUsers.forEach((u) => {
      if (u.id !== currentUser?.id && low.includes(`@${u.fullName.toLowerCase()}`)) {
        insertNotification(u.id, 'mention', { cardTitle: card?.title || '', mentionedBy: currentUser.fullName, cardId });
      }
    });
  };

  const onChangeText = (e) => {
    const v = e.target.value;
    setText(v);
    const m = v.match(/@([^@\s]*)$/);
    setMention(m ? m[1] : null);
  };

  const pickMention = (user) => {
    setText((t) => t.replace(/@[^@\s]*$/, `@${user.fullName} `));
    setMention(null);
  };

  const renderTitle = (title) => {
    const names = allUsers.map((u) => u.fullName).filter(Boolean).sort((a, b) => b.length - a.length);
    const re = new RegExp(`(@(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}))`, 'gi');
    if (!names.length) return linkify(title);
    return linkify(title, (chunk) => chunk.split(re).map((part, i) => (part.startsWith('@') && i % 2 === 1 ? <span key={i} className="comment-mention">{part}</span> : part)));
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
      <DndContext sensors={canEdit ? sensors : []} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          <ul className="subtasks__list">
            {items.map((t) => (
              <SortableSubtask key={t.id} id={t.id} disabled={!canEdit || editingId === t.id} done={!!t.isDone}>
                {editingId === t.id ? (
                  <input className="subtasks__edit" autoFocus value={editText} maxLength={200}
                    onChange={(e) => setEditText(e.target.value)}
                    onBlur={() => saveEdit(t.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveEdit(t.id); } if (e.key === 'Escape') setEditingId(null); }} />
                ) : (
                  <label>
                    <input type="checkbox" checked={!!t.isDone} disabled={!canEdit} onChange={() => toggleSubtask(t.id)} />
                    <span>{renderTitle(t.title)}</span>
                    {t.createdBy && (
                      <small className="subtasks__author">
                        · añadida por {allUsers.find((u) => u.id === t.createdBy)?.fullName || 'alguien'}
                      </small>
                    )}
                  </label>
                )}
                {canEdit && editingId !== t.id && (
                  <span className="subtasks__tools">
                    {canEditTitle(t) && (
                      <button type="button" title="Editar texto" onClick={() => { setEditingId(t.id); setEditText(t.title); }}><Pencil size={14} /></button>
                    )}
                    <button type="button" className="subtasks__delete" title="Quitar subtarea" onClick={() => deleteSubtask(t.id)}>
                      <Trash2 size={14} />
                    </button>
                  </span>
                )}
              </SortableSubtask>
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {items.length === 0 && !canEdit && <p className="card-detail__empty-text">Sin subtareas.</p>}
      {canEdit && (
        <form className="subtasks__add" onSubmit={handleAdd} style={{ position: 'relative' }}>
          <input
            type="text"
            placeholder="Añadir una subtarea (usa @ para mencionar)"
            value={text}
            onChange={onChangeText}
          />
          {mention !== null && (
            <MentionsList users={activeUsers} filter={mention} onSelect={pickMention} position={{ left: 0, top: 0, up: true }} />
          )}
        </form>
      )}
    </section>
  );
}
