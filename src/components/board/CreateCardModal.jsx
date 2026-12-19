import { useState } from 'react';
import { CARD_TEMPLATES } from '../../data/cardTemplates';
import { useBoard } from '../../context/BoardContext';
import { useAuth } from '../../context/AuthContext';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import Avatar from '../ui/Avatar';
import MentionInput from './MentionInput';
import MentionTextarea from './MentionTextarea';
import { validateFile, ACCEPT_ATTR } from '../../utils/fileRules';
import { uploadFiles } from '../../utils/attachFiles';
import { mentionedUsers } from '../../utils/mentions';
import { queueMention } from '../../utils/mentionQueue';
import './CreateCardModal.css';

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Baja', color: 'var(--color-priority-low)' },
  { value: 'medium', label: 'Media', color: 'var(--color-priority-medium)' },
  { value: 'high', label: 'Alta', color: 'var(--color-priority-high)' },
  { value: 'urgent', label: 'Urgente', color: 'var(--color-priority-urgent)' },
];

/**
 * Modal for creating a new card.
 * Collects title, description, priority, due date, assignees, and labels.
 */
export default function CreateCardModal({ columnId, onClose }) {
  const { addCard, columns, labels, uploadFile } = useBoard();
  const { currentUser, allUsers } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [selectedAssignees, setSelectedAssignees] = useState([currentUser.id]);
  const [selectedLabels, setSelectedLabels] = useState([]);
  const [templateId, setTemplateId] = useState('');
  const [subtaskList, setSubtaskList] = useState([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [errors, setErrors] = useState([]);
  const [files, setFiles] = useState([]); // archivos de la descripción (se suben al crear)
  const [saving, setSaving] = useState(false);
  const addFiles = (list) => {
    const bad = [];
    const ok = Array.from(list || []).filter((f) => { const r = validateFile(f); if (r) bad.push(r); return !r; });
    if (bad.length) setErrors([`archivos no válidos: ${bad.join(' · ')}`]);
    if (ok.length) setFiles((prev) => [...prev, ...ok]);
  };

  const column = columns.find((c) => c.id === columnId);

  const template = CARD_TEMPLATES.find((t) => t.id === templateId);

  const applyTemplate = (id) => {
    const t = CARD_TEMPLATES.find((x) => x.id === id);
    setTemplateId(id);
    if (!t) { setDescription(''); setSubtaskList([]); return; }
    setSubtaskList([...t.subtasks]);
    setDescription(t.description);
    setPriority(t.priority);
    setSelectedLabels(
      labels.filter((l) => t.labelNames.some((n) => n.toLowerCase() === l.name.toLowerCase())).map((l) => l.id)
    );
  };

  const toggleAssignee = (userId) => {
    setSelectedAssignees((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const toggleLabel = (labelId) => {
    setSelectedLabels((prev) =>
      prev.includes(labelId) ? prev.filter((id) => id !== labelId) : [...prev, labelId]
    );
  };

  const addSubtaskToList = () => {
    const t = newSubtask.trim();
    if (!t) return;
    setSubtaskList((l) => [...l, t]);
    setNewSubtask('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Si dejaron una subtarea escrita sin presionar Enter, se incluye
    const pendingSub = newSubtask.trim();
    const subs = pendingSub ? [...subtaskList, pendingSub] : subtaskList;
    const missing = [];
    if (!title.trim()) missing.push('el título');
    if (!description.trim()) missing.push('la descripción');
    if (!priority) missing.push('la prioridad');
    if (!selectedAssignees.length) missing.push('al menos una persona asignada');
    if (!dueDate) missing.push('la fecha límite');
    if (missing.length) { setErrors(missing); return; }

    setSaving(true);
    const { uploaded, rejected } = await uploadFiles(files, uploadFile);
    if (rejected.length) alert('No se adjuntó:\n' + rejected.join('\n'));
    const created = await addCard(columnId, {
      title: title.trim(),
      description: description.trim(),
      priority,
      dueDate,
      createdBy: currentUser.id,
      assignees: selectedAssignees,
      labels: selectedLabels,
      subtasks: subs,
      attachments: uploaded,
    });
    // Menciones en la descripción: se avisan 2 minutos después de cerrar la tarjeta
    if (created?.id) {
      (created.createdSubtasks || []).forEach((st) => {
        mentionedUsers(st.title, allUsers).forEach((u) => {
          if (u.id !== currentUser.id) queueMention({ userId: u.id, cardId: created.id, area: 'subtask', refId: st.id });
        });
      });
      mentionedUsers(description, allUsers).forEach((u) => {
        if (u.id !== currentUser.id) queueMention({ userId: u.id, cardId: created.id, area: 'description', refId: '' });
      });
    }
    onClose();
  };

  return (
    <Modal isOpen={true} onClose={onClose} title={`Nueva tarjeta en "${column?.name}"`} size="md">
      <form className="create-card-form" onSubmit={handleSubmit}>
        {/* Plantillas */}
        <div className="create-card-form__field">
          <span className="create-card-form__label">Plantilla</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => applyTemplate('')}
              style={{ padding: '6px 12px', borderRadius: 999, border: `1px solid ${!templateId ? 'var(--color-primary-500)' : 'var(--color-border)'}`, background: !templateId ? 'var(--color-primary-50)' : 'var(--color-neutral-0)', cursor: 'pointer', fontSize: 13 }}>
              En blanco
            </button>
            {CARD_TEMPLATES.map((t) => (
              <button type="button" key={t.id} onClick={() => applyTemplate(t.id)}
                style={{ padding: '6px 12px', borderRadius: 999, border: `1px solid ${templateId === t.id ? 'var(--color-primary-500)' : 'var(--color-border)'}`, background: templateId === t.id ? 'var(--color-primary-50)' : 'var(--color-neutral-0)', cursor: 'pointer', fontSize: 13 }}>
                {t.icon} {t.name}
              </button>
            ))}
          </div>
          {template && <p className="create-card-form__hint" style={{ fontSize: 12, color: 'var(--color-text-secondary)', margin: '6px 0 0' }}>
            Incluye {template.subtasks.length} subtareas que puedes editar aquí abajo.
          </p>}
        </div>

        {/* Title */}
        <div className="create-card-form__field">
          <label className="create-card-form__label" htmlFor="card-title">
            Título *
          </label>
          <input
            id="card-title"
            type="text"
            className="create-card-form__input"
            placeholder="Título de la tarjeta"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />
        </div>

        {/* Description */}
        <div className="create-card-form__field">
          <label className="create-card-form__label" htmlFor="card-description">
            Descripción *
          </label>
          <MentionTextarea
            id="card-description"
            className="create-card-form__textarea"
            placeholder="Describe el contenido de la tarjeta..."
            value={description}
            onChange={setDescription}
            onDropFiles={addFiles}
            rows={7}
            style={{ minHeight: 150, resize: 'vertical' }}
          />
        </div>

        <div className="create-card-form__field" style={{ marginTop: -8 }}>
          <label style={{ fontSize: 12, cursor: 'pointer', color: 'var(--color-text-secondary)' }}>
            📎 Adjuntar archivos a la descripción (o arrástralos al texto)
            <input type="file" multiple accept={ACCEPT_ATTR} style={{ display: 'none' }} onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
          </label>
          {files.map((f, i) => (
            <span key={i} style={{ fontSize: 12, display: 'flex', gap: 6, alignItems: 'center' }}>
              {f.name}
              <button type="button" aria-label="Quitar archivo" onClick={() => setFiles((l) => l.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
            </span>
          ))}
        </div>

        {/* Priority & Due Date row */}
        <div className="create-card-form__row">
          <div className="create-card-form__field">
            <label className="create-card-form__label" htmlFor="card-priority">
              Prioridad *
            </label>
            <select
              id="card-priority"
              className="create-card-form__select"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="create-card-form__field">
            <label className="create-card-form__label" htmlFor="card-due-date">
              Fecha límite *
            </label>
            <input
              id="card-due-date"
              type="date"
              className="create-card-form__input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        </div>

        {/* Assignees */}
        <div className="create-card-form__field">
          <label className="create-card-form__label">Asignar a * <small style={{ fontWeight: 400 }}>(mínimo una persona)</small></label>
          <div className="create-card-form__chips">
            {allUsers.filter((u) => u.isActive).map((user) => (
              <button
                key={user.id}
                type="button"
                className={`create-card-form__chip ${selectedAssignees.includes(user.id) ? 'create-card-form__chip--selected' : ''}`}
                onClick={() => toggleAssignee(user.id)}
              >
                <Avatar user={user} size="xs" showAiBadge={user.isAiAgent} />
                <span>{user.fullName}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Subtareas */}
        <div className="create-card-form__field">
          <label className="create-card-form__label">Subtareas <small style={{ fontWeight: 400 }}>(opcional)</small></label>
          {subtaskList.map((t, i) => (
            <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
              <MentionInput type="text" className="create-card-form__input" value={t} maxLength={200}
                onChange={(v) => setSubtaskList((l) => l.map((x, j) => (j === i ? v : x)))} />
              <button type="button" aria-label="Quitar subtarea" onClick={() => setSubtaskList((l) => l.filter((_, j) => j !== i))}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-tertiary)', fontSize: 18 }}>×</button>
            </div>
          ))}
          <MentionInput type="text" className="create-card-form__input" placeholder="Añadir una subtarea (usa @ para mencionar) y presionar Enter" value={newSubtask}
            onChange={setNewSubtask}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSubtaskToList(); } }} />
        </div>

        {/* Labels */}
        <div className="create-card-form__field">
          <label className="create-card-form__label">Etiquetas</label>
          <div className="create-card-form__chips">
            {labels.map((label) => (
              <button
                key={label.id}
                type="button"
                className={`create-card-form__chip ${selectedLabels.includes(label.id) ? 'create-card-form__chip--selected' : ''}`}
                onClick={() => toggleLabel(label.id)}
              >
                <Badge color={label.color}>{label.name}</Badge>
              </button>
            ))}
          </div>
        </div>

        {errors.length > 0 && (
          <p role="alert" style={{ color: 'var(--color-danger)', fontSize: 13, margin: 0 }}>
            Falta completar: {errors.join(', ')}.
          </p>
        )}

        {/* Actions */}
        <div className="create-card-form__actions">
          <button
            type="button"
            className="create-card-form__cancel"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="create-card-form__submit"
            disabled={saving}
          >
            Crear tarjeta
          </button>
        </div>
      </form>
    </Modal>
  );
}
