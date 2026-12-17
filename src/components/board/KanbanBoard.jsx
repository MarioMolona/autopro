import { useState, useCallback, useRef, useEffect } from 'react';
import useIsMobile from '../../hooks/useIsMobile';
import {
  DndContext,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from '@dnd-kit/core';
import {
  SortableContext,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { useBoard } from '../../context/BoardContext';
import { useAuth } from '../../context/AuthContext';
import KanbanColumn from './KanbanColumn';
import KanbanCard from './KanbanCard';
import CardDetailModal from './CardDetailModal';
import CreateCardModal from './CreateCardModal';
import './KanbanBoard.css';

/**
 * Main Kanban board with DnD context, columns, and card modals.
 * Handles drag events to move cards between columns and reorder columns.
 */
/** Botón "+ Nueva columna" al final del tablero (solo administradores). */
function NewColumnTile({ onAdd }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (name.trim()) onAdd(name);
    setName('');
    setEditing(false);
  };

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} aria-label="Nueva columna"
        style={{ flex: '0 0 260px', alignSelf: 'flex-start', padding: '12px 14px', borderRadius: 12, border: '2px dashed var(--color-border)', background: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer', fontSize: 14, textAlign: 'left' }}>
        + Nueva columna
      </button>
    );
  }
  return (
    <form onSubmit={submit} style={{ flex: '0 0 260px', alignSelf: 'flex-start', display: 'flex', flexDirection: 'column', gap: 8, padding: 12, borderRadius: 12, background: 'var(--color-neutral-0)', border: '1px solid var(--color-border)' }}>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Nombre de la columna"
        onKeyDown={(e) => { if (e.key === 'Escape') { setEditing(false); setName(''); } }}
        style={{ padding: '8px 10px', border: '1px solid var(--color-border)', borderRadius: 6, font: 'inherit', fontSize: 14 }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: 'var(--color-primary-500)', color: '#fff', cursor: 'pointer', fontSize: 13 }}>Añadir</button>
        <button type="button" onClick={() => { setEditing(false); setName(''); }} style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 13, color: 'var(--color-text-secondary)' }}>Cancelar</button>
      </div>
    </form>
  );
}

export default function KanbanBoard() {
  const { getColumnsWithCards, moveCard, moveColumn, selectedCard, setSelectedCard, addColumn } = useBoard();
  const { activeRole } = useAuth();
  const [activeCard, setActiveCard] = useState(null);
  const [activeColumn, setActiveColumn] = useState(null);
  const [createModalColumnId, setCreateModalColumnId] = useState(null);

  const isViewer = activeRole === 'viewer';
  const isMobile = useIsMobile();
  const boardRef = useRef(null);
  const jumpTo = (id) => {
    const el = boardRef.current?.querySelector(`[data-column-id="${id}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  };

  const columnsWithCards = getColumnsWithCards();

  // PC: mouse (arrastrar al mover 8 px) + teclado.
  // Celular: SOLO táctil con mantener presionado ~0.35 s (como mover una app en la pantalla de inicio);
  // así deslizar con el dedo sobre una tarjeta desplaza el tablero y no la mueve.
  const desktopSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const touchSensors = useSensors(
    useSensor(TouchSensor, { activationConstraint: { delay: 350, tolerance: 10 } }),
  );
  const activeSensors = isViewer ? [] : (isMobile ? touchSensors : desktopSensors);

  // Celular: al arrastrar una tarjeta cerca del borde izquierdo/derecho, salta a la columna anterior/siguiente
  useEffect(() => {
    if (!isMobile || !activeCard) return undefined;
    let x = null;
    const onMove = (e) => { x = e.touches?.[0]?.clientX ?? null; };
    window.addEventListener('touchmove', onMove, { passive: true });
    const EDGE = 56;
    const timer = setInterval(() => {
      const board = boardRef.current;
      if (!board || x === null) return;
      const col = board.querySelector('.kanban-column');
      const step = col ? col.offsetWidth + 24 : board.clientWidth;
      if (x < EDGE) board.scrollBy({ left: -step, behavior: 'smooth' });
      else if (x > window.innerWidth - EDGE) board.scrollBy({ left: step, behavior: 'smooth' });
    }, 900);
    return () => { window.removeEventListener('touchmove', onMove); clearInterval(timer); };
  }, [isMobile, activeCard]);

  const handleDragStart = useCallback((event) => {
    if (isViewer) return;
    const { active } = event;
    if (active.data?.current?.type === 'card') {
      setActiveCard(active.data.current.card);
    } else if (active.data?.current?.type === 'column') {
      setActiveColumn(active.data.current.column);
    }
  }, [isViewer]);

  const handleDragOver = useCallback(() => {
    // Visual feedback is handled by the droppable highlight
  }, []);

  const handleDragEnd = useCallback(
    (event) => {
      const { active, over } = event;
      setActiveCard(null);
      setActiveColumn(null);

      if (!over) return;

      const activeId = active.id;
      const overId = over.id;

      if (active.data?.current?.type === 'column') {
        if (activeId !== overId) {
          const oldIndex = columnsWithCards.findIndex((c) => c.id === activeId);
          const newIndex = columnsWithCards.findIndex((c) => c.id === overId);
          moveColumn(activeId, newIndex);
        }
        return;
      }

      if (active.data?.current?.type === 'card') {
        const activeData = active.data.current;
        let targetColumnId;
        let targetPosition = 0;

        if (over.data?.current?.type === 'column' || over.id.startsWith('col-')) {
          targetColumnId = over.id;
          const colCards = columnsWithCards.find((c) => c.id === targetColumnId)?.cards || [];
          targetPosition = colCards.length;
        } else if (over.data?.current?.type === 'card') {
          const overCard = over.data.current.card;
          targetColumnId = overCard.columnId;
          targetPosition = overCard.position;
        }

        if (activeData.card.columnId === targetColumnId && activeData.card.position === targetPosition) {
          return;
        }

        moveCard(activeId, targetColumnId, targetPosition);
      }
    },
    [moveCard, moveColumn, columnsWithCards]
  );

  const handleAddCard = useCallback((columnId) => {
    setCreateModalColumnId(columnId);
  }, []);

  return (
    <>
      <DndContext
        sensors={activeSensors}
        autoScroll={!isMobile}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        {isMobile && (
          <div className="kanban-chips" role="tablist" aria-label="Columnas">
            {columnsWithCards.map((c) => (
              <button key={c.id} type="button" className="kanban-chips__chip" onClick={() => jumpTo(c.id)}>
                {c.name} <span>{c.cards.length}</span>
              </button>
            ))}
          </div>
        )}
        <div 
          ref={boardRef}
          className={`kanban-board ${activeCard ? 'kanban-board--dragging' : ''}`} 
          onWheel={(e) => {
            // Con el mouse sobre una columna solo se desplaza esa columna (arriba/abajo);
            // fuera de las columnas, la rueda mueve el tablero de lado.
            if (e.deltaY !== 0 && !e.target.closest('.kanban-column')) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
        >
          <SortableContext 
            items={columnsWithCards.map(c => c.id)} 
            strategy={horizontalListSortingStrategy}
          >
            {columnsWithCards.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                cards={column.cards}
                onAddCard={handleAddCard}
              />
            ))}
          </SortableContext>
          {activeRole === 'admin' && <NewColumnTile onAdd={addColumn} />}
        </div>

        <DragOverlay>
          {activeCard ? (
            <div className="kanban-card-overlay">
              <KanbanCard card={activeCard} index={0} />
            </div>
          ) : activeColumn ? (
            <div className="kanban-column-overlay" style={{ opacity: 0.8 }}>
               <KanbanColumn column={activeColumn} cards={activeColumn.cards} onAddCard={() => {}} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
        />
      )}

      {createModalColumnId && (
        <CreateCardModal
          columnId={createModalColumnId}
          onClose={() => setCreateModalColumnId(null)}
        />
      )}
    </>
  );
}
