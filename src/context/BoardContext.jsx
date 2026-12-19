import { sortCards } from '../utils/sortCards';
import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { supabase } from '../utils/supabase';
import { safeFileName } from '../utils/fileRules';

const BoardContext = createContext(null);

export function useBoard() {
  const context = useContext(BoardContext);
  if (!context) {
    throw new Error('useBoard must be used within a BoardProvider');
  }
  return context;
}

const DEFAULT_DONE_COLUMNS = ['col-009', 'col-010'];

/** ¿La columna cuenta como "terminada"? Usa el campo isDone; si la migración 002 aún no existe, usa las columnas por defecto. */
export function isColumnDone(column, columns) {
  if (!column) return false;
  const hasFlag = columns.some((c) => typeof c.isDone === 'boolean');
  return hasFlag ? column.isDone === true : DEFAULT_DONE_COLUMNS.includes(column.id);
}

export function BoardProvider({ children }) {
  const [columns, setColumns] = useState([]);
  const [cards, setCards] = useState([]);
  const [labels, setLabels] = useState([]);
  const [comments, setComments] = useState([]);
  const [selectedCard, setSelectedCard] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [subtasks, setSubtasks] = useState([]);
  const [sortBy, setSortByState] = useState(() => { try { return localStorage.getItem('autopro_sort') || 'due'; } catch { return 'due'; } });
  const setSortBy = (v) => { setSortByState(v); try { localStorage.setItem('autopro_sort', v); } catch { /* sin almacenamiento */ } };
  const [filters, setFilters] = useState({ assignee: '', priority: '', label: '', dueFrom: '', dueTo: '' });
  const [loading, setLoading] = useState(true);
  const [highlightedCommentId, setHighlightedCommentId] = useState(null);
  const [highlightedArea, setHighlightedArea] = useState(null); // { area: 'description'|'subtask', id }

  const fetchBoardData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const [colsRes, cardsRes, labelsRes, commentsRes, asgnRes, lblRes] = await Promise.all([
      supabase.from('columns').select('*').is('deletedAt', null).order('position', { ascending: true }),
      supabase.from('cards').select('*').is('deletedAt', null).order('position', { ascending: true }),
      supabase.from('labels').select('*'),
      supabase.from('comments').select('*'),
      supabase.from('card_assignees').select('*'),
      supabase.from('card_labels').select('*'),
    ]);

    supabase.from('card_subtasks').select('*').order('position', { ascending: true }).then(({ data }) => { if (data) setSubtasks(data); });
    if (colsRes.data) setColumns(colsRes.data);
    if (labelsRes.data) setLabels(labelsRes.data);
    if (commentsRes.data) setComments(commentsRes.data);

    if (cardsRes.data) {
      // reconstruct arrays
      const formattedCards = cardsRes.data.map(c => {
        const cAssignees = asgnRes.data?.filter(a => a.cardId === c.id).map(a => a.userId) || [];
        const cLabels = lblRes.data?.filter(l => l.cardId === c.id).map(l => l.labelId) || [];
        return { ...c, assignees: cAssignees, labels: cLabels };
      });
      setCards(formattedCards);
    }
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    fetchBoardData();

    // Tiempo real: lo que cambia otra persona (o tu otro dispositivo) aparece solo.
    const upsertById = (setter, row) => setter((prev) => (
      prev.some((x) => x.id === row.id) ? prev.map((x) => (x.id === row.id ? { ...x, ...row } : x)) : [...prev, row]
    ));
    const removeById = (setter, id) => setter((prev) => prev.filter((x) => x.id !== id));
    const patchCard = (cardId, fn) => setCards((prev) => prev.map((c) => (c.id === cardId ? fn(c) : c)));

    let subscribedBefore = false;
    const channel = supabase.channel('board-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cards' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setCards((prev) => (prev.some((c) => c.id === payload.new.id) ? prev : [...prev, { ...payload.new, assignees: [], labels: [] }]));
        } else if (payload.eventType === 'UPDATE') {
          const n = payload.new;
          if (n.deletedAt) {
            // Mandada a la papelera desde otro dispositivo.
            removeById(setCards, n.id);
            setSelectedCard((cur) => (cur && cur.id === n.id ? null : cur));
          } else {
            setCards((prev) => {
              if (prev.some((c) => c.id === n.id)) return prev.map((c) => (c.id === n.id ? { ...c, ...n } : c));
              fetchBoardData(true); // restaurada: se vuelve a cargar con sus asignados y etiquetas
              return prev;
            });
          }
        } else if (payload.eventType === 'DELETE') {
          const id = payload.old.id;
          removeById(setCards, id);
          setSubtasks((prev) => prev.filter((t) => t.cardId !== id));
          setSelectedCard((cur) => (cur && cur.id === id ? null : cur));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'columns' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          setColumns((prev) => prev.filter((c) => c.id !== payload.old.id));
          setCards((prev) => prev.filter((c) => c.columnId !== payload.old.id));
        } else if (payload.new.deletedAt) {
          setColumns((prev) => prev.filter((c) => c.id !== payload.new.id));
          setCards((prev) => prev.filter((c) => c.columnId !== payload.new.id));
        } else {
          setColumns((prev) => {
            const exists = prev.some((c) => c.id === payload.new.id);
            if (!exists && payload.eventType === 'UPDATE') fetchBoardData(true); // restaurada
            const next = exists ? prev.map((c) => (c.id === payload.new.id ? { ...c, ...payload.new } : c)) : [...prev, payload.new];
            return next.sort((a, b) => a.position - b.position);
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, (payload) => {
        if (payload.eventType === 'DELETE') removeById(setComments, payload.old.id);
        else upsertById(setComments, payload.new);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'labels' }, (payload) => {
        if (payload.eventType === 'DELETE') removeById(setLabels, payload.old.id);
        else upsertById(setLabels, payload.new);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'card_subtasks' }, (payload) => {
        if (payload.eventType === 'DELETE') removeById(setSubtasks, payload.old.id);
        else upsertById(setSubtasks, payload.new);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'card_assignees' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const { cardId, userId } = payload.new;
          patchCard(cardId, (c) => (c.assignees.includes(userId) ? c : { ...c, assignees: [...c.assignees, userId] }));
        } else if (payload.eventType === 'DELETE') {
          const { cardId, userId } = payload.old;
          patchCard(cardId, (c) => ({ ...c, assignees: c.assignees.filter((id) => id !== userId) }));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'card_labels' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const { cardId, labelId } = payload.new;
          patchCard(cardId, (c) => (c.labels.includes(labelId) ? c : { ...c, labels: [...c.labels, labelId] }));
        } else if (payload.eventType === 'DELETE') {
          const { cardId, labelId } = payload.old;
          patchCard(cardId, (c) => ({ ...c, labels: c.labels.filter((id) => id !== labelId) }));
        }
      })
      .subscribe((status) => {
        // Si la conexión se cayó y volvió, se recarga en silencio para no perder nada.
        if (status === 'SUBSCRIBED') {
          if (subscribedBefore) fetchBoardData(true);
          subscribedBefore = true;
        }
      });

    // Al volver a la app (celular que estaba en segundo plano, pestaña dormida, sin internet) se pone al día.
    const refresh = () => { if (document.visibilityState === 'visible') fetchBoardData(true); };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);

    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      supabase.removeChannel(channel);
    };
  }, [fetchBoardData]);

  const addCard = useCallback(async (columnId, cardData) => {
    const tempId = crypto.randomUUID();
    const newCard = {
      columnId,
      position: cards.filter(c => c.columnId === columnId).length,
      createdAt: new Date().toISOString(),
      commentsCount: 0,
      attachmentsCount: 0,
      subtasksTotal: 0,
      subtasksDone: 0,
      archived: false,
      ...cardData,
    };

    const { assignees, labels, subtasks: templateSubtasks, ...dbCard } = newCard;
    
    // Optimistic UI
    setCards((prev) => [...prev, { ...dbCard, id: tempId, assignees: assignees || [], labels: labels || [] }]);

    const { data, error } = await supabase.from('cards').insert(dbCard).select().single();
    if (error) {
      setCards(prev => prev.filter(c => c.id !== tempId)); // Rollback
      alert('Error al crear la tarjeta: ' + error.message);
      return null;
    }
    
    // Guardar asignados y etiquetas (viven en tablas aparte)
    if (assignees?.length) {
      const { error: aErr } = await supabase.from('card_assignees').insert(assignees.map((userId) => ({ cardId: data.id, userId })));
      if (aErr) console.error('Error al guardar asignados:', aErr.message);
    }
    if (labels?.length) {
      const { error: lErr } = await supabase.from('card_labels').insert(labels.map((labelId) => ({ cardId: data.id, labelId })));
      if (lErr) console.error('Error al guardar etiquetas:', lErr.message);
    }
    let created = [];
    if (templateSubtasks?.length) {
      const { data: st, error: sErr } = await supabase.from('card_subtasks')
        .insert(templateSubtasks.map((title, i) => ({ cardId: data.id, title, position: i }))).select();
      if (sErr) console.error('Error al crear subtareas:', sErr.message);
      else created = st || [];
      if (created.length) setSubtasks((prev) => [...prev, ...created]);
    }

    // Replace temp ID with real ID
    setCards(prev => {
      const mine = { id: data.id, assignees: assignees || [], labels: labels || [], subtasksTotal: created.length, subtasksDone: 0 };
      const withoutTemp = prev.filter(c => c.id !== tempId);
      // Si el aviso en tiempo real ya la agregó con su id real, solo se completa; si no, se reemplaza la temporal.
      return withoutTemp.some(c => c.id === data.id)
        ? withoutTemp.map(c => (c.id === data.id ? { ...c, ...mine } : c))
        : prev.map(c => (c.id === tempId ? { ...c, ...mine } : c));
    });
    return { ...data, createdSubtasks: created };
  }, [cards]);

  /** Duplica una tarjeta con TODO su contenido: descripción, prioridad, fecha, etiquetas, asignados,
   *  archivos y subtareas (las subtareas se copian sin marcar). No copia comentarios ni historial. */
  const duplicateCard = useCallback(async (cardId) => {
    const src = cards.find((c) => c.id === cardId);
    if (!src) return null;
    const subs = subtasks.filter((t) => t.cardId === cardId).sort((a, b) => a.position - b.position);
    return addCard(src.columnId, {
      title: `${src.title} (Copia)`,
      description: src.description || '',
      priority: src.priority,
      dueDate: src.dueDate || null,
      attachments: src.attachments || [],
      assignees: src.assignees || [],
      labels: src.labels || [],
      subtasks: subs.map((t) => t.title),
    });
  }, [cards, subtasks, addCard]);

  const updateCard = useCallback(async (cardId, updates) => {
    const prevCards = [...cards];
    
    // Optimistic update
    setCards((prev) =>
      prev.map((card) => (card.id === cardId ? { ...card, ...updates } : card))
    );
    
    const dbUpdates = { ...updates };
    delete dbUpdates.assignees;
    delete dbUpdates.labels;
    
    if (Object.keys(dbUpdates).length > 0) {
      const { error } = await supabase.from('cards').update(dbUpdates).eq('id', cardId);
      if (error) {
        setCards(prevCards); // Rollback
        alert('Error al actualizar la tarjeta: ' + error.message);
        return;
      }
    }

    // Asignados y etiquetas se guardan en tablas aparte
    const prevCard = prevCards.find((c) => c.id === cardId);
    const syncJoin = async (table, field, before, after) => {
      const added = after.filter((id) => !before.includes(id));
      const removed = before.filter((id) => !after.includes(id));
      if (added.length) {
        const { error } = await supabase.from(table).insert(added.map((id) => ({ cardId, [field]: id })));
        if (error) { setCards(prevCards); alert('Error al guardar: ' + error.message); return; }
      }
      if (removed.length) {
        const { error } = await supabase.from(table).delete().eq('cardId', cardId).in(field, removed);
        if (error) { setCards(prevCards); alert('Error al guardar: ' + error.message); }
      }
    };
    if (updates.assignees && prevCard) await syncJoin('card_assignees', 'userId', prevCard.assignees || [], updates.assignees);
    if (updates.labels && prevCard) await syncJoin('card_labels', 'labelId', prevCard.labels || [], updates.labels);
  }, [cards]);

  const moveCard = useCallback(async (cardId, targetColumnId, targetPosition) => {
    const prevCards = [...cards];
    
    // Optimistic update
    setCards((prev) => {
      return prev.map((card) => {
        if (card.id !== cardId) return card;
        return { ...card, columnId: targetColumnId, position: targetPosition };
      });
    });
    
    const { error } = await supabase.from('cards').update({ columnId: targetColumnId, position: targetPosition }).eq('id', cardId);
    if (error) {
      setCards(prevCards); // Rollback
      alert('Error al mover la tarjeta: ' + error.message);
    }
  }, [cards]);

  // Borrar = mandar a la papelera (se puede restaurar 30 días). Solo el administrador puede.
  const deleteCard = useCallback(async (cardId) => {
    const prevCards = [...cards];
    setCards((prev) => prev.filter((card) => card.id !== cardId));

    const { error } = await supabase.from('cards').update({ deletedAt: new Date().toISOString() }).eq('id', cardId);
    if (error) {
      setCards(prevCards); // Rollback
      alert('Error al eliminar la tarjeta: ' + error.message);
    }
  }, [cards]);

  const archiveCard = useCallback(async (cardId) => {
    const prevCards = [...cards];
    setCards((prev) =>
      prev.map((card) =>
        card.id === cardId ? { ...card, archived: true } : card
      )
    );
    
    const { error } = await supabase.from('cards').update({ archived: true }).eq('id', cardId);
    if (error) {
      setCards(prevCards); // Rollback
      alert('Error al archivar la tarjeta: ' + error.message);
    }
  }, [cards]);

  const uploadFile = async (file) => {
    const fileName = safeFileName(file.name);
    const { error } = await supabase.storage
      .from('attachments')
      .upload(fileName, file);
    
    if (error) {
      console.error('Upload error:', error);
      return null;
    }
    
    const { data: { publicUrl } } = supabase.storage
      .from('attachments')
      .getPublicUrl(fileName);
      
    return publicUrl;
  };

  const addComment = useCallback(async (cardId, userId, content, attachments = []) => {
    const tempId = crypto.randomUUID();
    const newComment = {
      cardId,
      userId,
      content,
      attachments, 
      createdAt: new Date().toISOString()
    };
    
    setComments((prev) => [...prev, { ...newComment, id: tempId }]);
    
    const { data, error } = await supabase.from('comments').insert(newComment).select().single();
    if (error) {
      setComments(prev => prev.filter(c => c.id !== tempId)); // Rollback
      alert('Error al añadir el comentario: ' + error.message);
      throw error;
    }
    
    setComments((prev) => {
      const withoutTemp = prev.filter(c => c.id !== tempId);
      return withoutTemp.some(c => c.id === data.id) ? withoutTemp : prev.map(c => (c.id === tempId ? data : c));
    });
    // Counters are automatically updated via Postgres triggers, and reflected via Realtime
    return data;
  }, []);

  const updateComment = useCallback(async (commentId, content) => {
    const prevComments = [...comments];
    setComments((prev) => prev.map((c) => c.id === commentId ? { ...c, content } : c));
    
    const { error } = await supabase.from('comments').update({ content }).eq('id', commentId);
    if (error) {
      setComments(prevComments); // Rollback
      alert('Error al actualizar el comentario: ' + error.message);
    }
  }, [comments]);

  const deleteComment = useCallback(async (commentId) => {
    const prevComments = [...comments];
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    
    const { error } = await supabase.from('comments').delete().eq('id', commentId);
    if (error) {
      setComments(prevComments); // Rollback
      alert('Error al eliminar el comentario: ' + error.message);
    }
  }, [comments]);

  const addLabel = useCallback(async (name, color) => {
    const clean = String(name || '').trim().toUpperCase();
    if (!clean) return null;
    const row = { id: `lbl-${Date.now()}`, name: clean, color: color || '#3498DB' };
    setLabels((prev) => [...prev, row]);
    const { error } = await supabase.from('labels').insert(row);
    if (error) {
      setLabels((prev) => prev.filter((l) => l.id !== row.id));
      alert('No se pudo crear la etiqueta: ' + error.message);
      return null;
    }
    return row;
  }, []);

  const updateLabel = useCallback(async (labelId, updates) => {
    setLabels((prev) => prev.map((l) => l.id === labelId ? { ...l, ...updates } : l));
    await supabase.from('labels').update(updates).eq('id', labelId);
  }, []);

  const clearColumn = useCallback(async (columnId) => {
    const prevCards = [...cards];
    setCards((prev) => prev.filter((card) => card.columnId !== columnId));
    
    const { error } = await supabase.from('cards').update({ deletedAt: new Date().toISOString() }).eq('columnId', columnId).is('deletedAt', null);
    if (error) {
      setCards(prevCards); // Rollback
      alert('Error al limpiar la columna: ' + error.message);
    }
  }, [cards]);

  const deleteColumn = useCallback(async (columnId) => {
    const prevCols = [...columns];
    const prevCards = [...cards];
    setColumns((prev) => prev.filter((col) => col.id !== columnId));
    setCards((prev) => prev.filter((card) => card.columnId !== columnId));

    // Primero sus tarjetas y luego la columna, a la papelera (restaurables 30 días).
    const now = new Date().toISOString();
    const r1 = await supabase.from('cards').update({ deletedAt: now, deletedWithColumn: true }).eq('columnId', columnId).is('deletedAt', null);
    const r2 = r1.error ? r1 : await supabase.from('columns').update({ deletedAt: now }).eq('id', columnId);
    if (r2.error) {
      setColumns(prevCols); // Rollback
      setCards(prevCards);
      alert('Error al eliminar la columna: ' + r2.error.message);
    }
  }, [columns, cards]);

  const updateColumn = useCallback(async (columnId, name) => {
    const prevCols = [...columns];
    setColumns((prev) => prev.map((col) => col.id === columnId ? { ...col, name } : col));
    
    const { error } = await supabase.from('columns').update({ name }).eq('id', columnId);
    if (error) {
      setColumns(prevCols); // Rollback
      alert('Error al actualizar la columna: ' + error.message);
    }
  }, [columns]);

  const setColumnDone = useCallback(async (columnId, isDone) => {
    const prevCols = [...columns];
    setColumns((prev) => prev.map((col) => col.id === columnId ? { ...col, isDone } : col));
    const { error } = await supabase.from('columns').update({ isDone }).eq('id', columnId);
    if (error) {
      setColumns(prevCols); // Rollback
      alert('No se pudo marcar la columna. ¿Ya ejecutaste la migración 002 en Supabase? ' + error.message);
    }
  }, [columns]);

  const setColumnNotify = useCallback(async (columnId, notifyOnEnter) => {
    const prevCols = [...columns];
    setColumns((prev) => prev.map((col) => col.id === columnId ? { ...col, notifyOnEnter } : col));
    const { error } = await supabase.from('columns').update({ notifyOnEnter }).eq('id', columnId);
    if (error) {
      setColumns(prevCols);
      alert('Error al cambiar el aviso de la columna: ' + error.message);
    }
  }, [columns]);

  const syncCardCounts = (cardId, list) => {
    const mine = list.filter((t) => t.cardId === cardId);
    setCards((prev) => prev.map((c) => c.id === cardId
      ? { ...c, subtasksTotal: mine.length, subtasksDone: mine.filter((t) => t.isDone).length } : c));
  };

  const addSubtask = useCallback(async (cardId, title) => {
    const position = subtasks.filter((t) => t.cardId === cardId).length;
    const { data, error } = await supabase.from('card_subtasks').insert({ cardId, title, position }).select().single();
    if (error) {
      alert('No se pudo crear la subtarea. ¿Ya ejecutaste la migración 004 en Supabase? ' + error.message);
      return;
    }
    const next = [...subtasks, data];
    setSubtasks(next);
    syncCardCounts(cardId, next);
    return data;
  }, [subtasks]);

  const toggleSubtask = useCallback(async (subtaskId) => {
    const current = subtasks.find((t) => t.id === subtaskId);
    if (!current) return;
    const next = subtasks.map((t) => t.id === subtaskId ? { ...t, isDone: !t.isDone } : t);
    setSubtasks(next);
    syncCardCounts(current.cardId, next);
    const { error } = await supabase.from('card_subtasks').update({ isDone: !current.isDone }).eq('id', subtaskId);
    if (error) {
      setSubtasks(subtasks);
      syncCardCounts(current.cardId, subtasks);
      alert('Error al actualizar la subtarea: ' + error.message);
    }
  }, [subtasks]);

  const updateSubtaskTitle = useCallback(async (subtaskId, title) => {
    const clean = title.trim();
    const current = subtasks.find((t) => t.id === subtaskId);
    if (!current || !clean || clean === current.title) return;
    setSubtasks(subtasks.map((t) => t.id === subtaskId ? { ...t, title: clean } : t));
    const { error } = await supabase.from('card_subtasks').update({ title: clean }).eq('id', subtaskId);
    if (error) {
      setSubtasks(subtasks);
      alert('No se pudo editar la subtarea: ' + error.message);
    }
  }, [subtasks]);

  /** Reordena las subtareas de una tarjeta; orderedIds = ids en el nuevo orden. */
  const reorderSubtasks = useCallback(async (cardId, orderedIds) => {
    const pos = new Map(orderedIds.map((id, i) => [id, i]));
    const next = subtasks.map((t) => pos.has(t.id) ? { ...t, position: pos.get(t.id) } : t);
    setSubtasks(next);
    const changed = subtasks.filter((t) => pos.has(t.id) && t.position !== pos.get(t.id));
    const results = await Promise.all(changed.map((t) => supabase.from('card_subtasks').update({ position: pos.get(t.id) }).eq('id', t.id)));
    if (results.some((r) => r.error)) {
      setSubtasks(subtasks);
      alert('No se pudo reordenar las subtareas.');
    }
  }, [subtasks]);

  const deleteSubtask = useCallback(async (subtaskId) => {
    const current = subtasks.find((t) => t.id === subtaskId);
    if (!current) return;
    const next = subtasks.filter((t) => t.id !== subtaskId);
    setSubtasks(next);
    syncCardCounts(current.cardId, next);
    const { error } = await supabase.from('card_subtasks').delete().eq('id', subtaskId);
    if (error) {
      setSubtasks(subtasks);
      syncCardCounts(current.cardId, subtasks);
      alert('Error al borrar la subtarea: ' + error.message);
    }
  }, [subtasks]);

  const addColumn = useCallback(async (name) => {
    const clean = name.trim();
    if (!clean) return;
    const palette = ['#4A90D9', '#38C97A', '#F5A623', '#E74C3C', '#9B59B6', '#1ABC9C', '#3498DB', '#E67E22'];
    const position = columns.length ? Math.max(...columns.map((c) => c.position)) + 1 : 0;
    const newCol = { id: `col-${Date.now()}`, name: clean, position, accentColor: palette[columns.length % palette.length] };
    const prevCols = [...columns];
    setColumns((prev) => [...prev, newCol]);
    const { data, error } = await supabase.from('columns').insert(newCol).select().single();
    if (error) {
      setColumns(prevCols); // Rollback
      alert('Error al crear la columna: ' + error.message);
      return;
    }
    setColumns((prev) => prev.map((c) => (c.id === newCol.id ? data : c)));
  }, [columns]);

  const duplicateColumn = useCallback(async (columnId) => {
    const colToDuplicate = columns.find(c => c.id === columnId);
    if (!colToDuplicate) return;
    
    const prevCols = [...columns];
    const newPosition = colToDuplicate.position + 1;
    
    const updatedColumns = columns.map(col => {
      if (col.position >= newPosition) {
        return { ...col, position: col.position + 1 };
      }
      return col;
    });
    
    const tempId = `col-${Date.now()}`;
    const newCol = { ...colToDuplicate, id: tempId, name: `${colToDuplicate.name} (Copia)`, position: newPosition };
    
    const finalColumns = [...updatedColumns, newCol].sort((a,b) => a.position - b.position);
    setColumns(finalColumns);
    
    const dbCol = newCol; // con id propio, para no depender de un valor por defecto de la base
    
    const promises = [
      supabase.from('columns').insert(dbCol).select().single(),
      ...updatedColumns.filter(c => c.position > colToDuplicate.position).map(c => 
        supabase.from('columns').update({ position: c.position }).eq('id', c.id)
      )
    ];

    const results = await Promise.all(promises);
    const insertResult = results[0];
    const errors = results.filter(r => r.error);
    
    if (errors.length > 0) {
      setColumns(prevCols); // Rollback
      alert('Error al duplicar la columna: ' + errors[0].error.message);
    } else {
      setColumns(prev => prev.map(c => c.id === tempId ? insertResult.data : c));
    }
  }, [columns]);

  const moveColumn = useCallback(async (columnId, newPosition) => {
    const prevColumns = [...columns];
    
    const sorted = [...columns].sort((a,b) => a.position - b.position);
    const oldIndex = sorted.findIndex(c => c.id === columnId);
    if (oldIndex === -1) return;
    
    const [movedCol] = sorted.splice(oldIndex, 1);
    sorted.splice(newPosition, 0, movedCol);
    
    const updated = sorted.map((c, i) => ({ ...c, position: i }));
    setColumns(updated); // Optimistic UI
    
    try {
      const promises = updated.map(c => 
        supabase.from('columns').update({ position: c.position }).eq('id', c.id)
      );
      const results = await Promise.all(promises);
      const error = results.find(r => r.error)?.error;
      if (error) throw error;
    } catch (err) {
      setColumns(prevColumns); // Rollback
      alert('Error al mover la columna: ' + err.message);
    }
  }, [columns]);

  const getColumnsWithCards = useCallback(() => {
    return columns.map((column) => {
      let columnCards = sortCards(cards.filter((card) => card.columnId === column.id && !card.archived), sortBy);

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        columnCards = columnCards.filter(card =>
          card.title.toLowerCase().includes(q) ||
          (card.description || '').toLowerCase().includes(q) ||
          (card.labels || []).some(id => (labels.find(l => l.id === id)?.name || '').toLowerCase().includes(q))
        );
      }
      if (filters.assignee) columnCards = columnCards.filter(c => (c.assignees || []).includes(filters.assignee));
      if (filters.priority) columnCards = columnCards.filter(c => c.priority === filters.priority);
      if (filters.label) columnCards = columnCards.filter(c => (c.labels || []).includes(filters.label));
      if (filters.dueFrom) columnCards = columnCards.filter(c => c.dueDate && String(c.dueDate).slice(0, 10) >= filters.dueFrom);
      if (filters.dueTo) columnCards = columnCards.filter(c => c.dueDate && String(c.dueDate).slice(0, 10) <= filters.dueTo);
        
      return {
        ...column,
        cards: columnCards,
      };
    });
  }, [columns, cards, labels, searchQuery, filters, sortBy]);

  const value = useMemo(
    () => ({
      columns,
      cards,
      labels,
      selectedCard,
      setSelectedCard,
      searchQuery,
      setSearchQuery,
      addCard,
      updateCard,
      moveCard,
      deleteCard,
      archiveCard,
      addComment,
      updateComment,
      deleteComment,
      updateLabel,
      addLabel,
      clearColumn,
      deleteColumn,
      addColumn,
      refreshBoard: () => fetchBoardData(true),
      updateColumn,
      setColumnDone,
      setColumnNotify,
      subtasks,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      updateSubtaskTitle,
      reorderSubtasks,
      filters,
      setFilters,
      sortBy,
      setSortBy,
      isColumnDone,
      duplicateColumn,
      duplicateCard,
      moveColumn,
      getColumnsWithCards,
      highlightedCommentId,
      highlightedArea,
      setHighlightedArea,
      setHighlightedCommentId,
      comments,
      loading,
      uploadFile
    }),
    [
      columns,
      cards,
      labels,
      selectedCard,
      setSelectedCard,
      searchQuery,
      setSearchQuery,
      addCard,
      updateCard,
      moveCard,
      deleteCard,
      archiveCard,
      addComment,
      updateComment,
      deleteComment,
      addLabel,
      updateLabel,
      clearColumn,
      deleteColumn,
      addColumn,
      updateColumn,
      setColumnDone,
      setColumnNotify,
      subtasks,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      sortBy,
      filters,
      duplicateColumn,
      moveColumn,
      getColumnsWithCards,
      highlightedArea,
      highlightedCommentId,
      setHighlightedCommentId,
      comments,
      loading
    ]
  );

  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>;
}
