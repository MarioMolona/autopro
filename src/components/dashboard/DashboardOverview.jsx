import { useState } from 'react';
import { SORT_OPTIONS, sortCards } from '../../utils/sortCards';
import { isOnline as isOnlineBase } from '../../utils/presence';
import { mentionText } from '../../utils/mentionQueue';
import { useAuth } from '../../context/AuthContext';
import { useBoard, isColumnDone } from '../../context/BoardContext';
import { useView } from '../../context/ViewContext';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import MetricsPanel from './MetricsPanel';
import './DashboardOverview.css';

const PRIORITY_LABEL = { urgent: 'Urgente', high: 'Alta', medium: 'Media', low: 'Baja' };

/** Fragmento del comentario alrededor de la mención (@nombre). */
function mentionSnippet(text = '', name = '') {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const idx = name ? clean.toLowerCase().indexOf(`@${name.toLowerCase()}`) : clean.indexOf('@');
  const start = Math.max(0, (idx < 0 ? 0 : idx) - 40);
  const snippet = clean.slice(start, start + 120);
  return `${start > 0 ? '…' : ''}${snippet}${start + 120 < clean.length ? '…' : ''}`;
}

/**
 * Dashboard: estadísticas, mis asignaciones, equipo y últimas menciones.
 */
export default function DashboardOverview() {
  const { currentUser, allUsers, activeUsers, notifications, markNotificationAsRead } = useAuth();
  const { columns, cards, comments, subtasks, setSelectedCard, setHighlightedCommentId, setHighlightedArea } = useBoard();
  const { setActiveView } = useView();
  const [assignSort, setAssignSort] = useState('due');
  const isOnline = (u) => isOnlineBase(u, currentUser?.id);

  const activeCards = cards.filter(c => !c.archived);
  const doneIds = new Set(columns.filter(col => isColumnDone(col, columns)).map(col => col.id));
  const firstColumnId = [...columns].sort((a, b) => a.position - b.position)[0]?.id;

  const totalTasks = activeCards.length;
  const completedTasks = activeCards.filter(c => doneIds.has(c.columnId)).length;
  const inProgressTasks = activeCards.filter(c => !doneIds.has(c.columnId) && c.columnId !== firstColumnId).length;
  const urgentTasks = activeCards.filter(c => !doneIds.has(c.columnId) && (c.priority === 'urgent' || c.priority === 'high')).length;

  const stats = [
    { label: 'Tareas Totales', value: totalTasks, icon: CheckCircle2, color: 'var(--color-primary-500)' },
    { label: 'En Progreso', value: inProgressTasks, icon: Clock, color: 'var(--color-warning)' },
    { label: 'Completadas', value: completedTasks, icon: TrendingUp, color: 'var(--color-success)' },
    { label: 'Urgentes', value: urgentTasks, icon: AlertCircle, color: 'var(--color-danger)' },
  ];

  // Mis asignaciones: TODAS las tarjetas asignadas al usuario; las pendientes primero y las ya terminadas después
  const mine = activeCards.filter(c => (c.assignees || []).includes(currentUser?.id));
  const myPending = sortCards(mine.filter(c => !doneIds.has(c.columnId)), assignSort);
  const myDone = sortCards(mine.filter(c => doneIds.has(c.columnId)), assignSort);
  const myAssignments = [...myPending, ...myDone];

  // Menciones (más recientes primero)
  const mentions = notifications
    .filter(n => n.type === 'mention')
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const openCard = (cardId, commentId) => {
    const card = cards.find(c => String(c.id) === String(cardId));
    if (!card) return;
    setActiveView('projects');
    if (commentId) setHighlightedCommentId(commentId);
    setSelectedCard(card);
  };

  const openMention = (notif) => {
    if (!notif.isRead) markNotificationAsRead(notif.id);
    if (notif.payload?.area === 'description' || notif.payload?.area === 'subtask') {
      setHighlightedArea({ area: notif.payload.area, id: notif.payload.refId || '' });
    }
    openCard(notif.payload?.cardId, notif.payload?.commentId);
  };

  return (
    <div className="dashboard-overview">
      <header className="dashboard-overview__header">
        <h1 className="dashboard-overview__title">Resumen del Proyecto</h1>
        <p className="dashboard-overview__subtitle">Aquí tienes un vistazo rápido de lo que está sucediendo hoy.</p>
      </header>

      <div className="dashboard-overview__stats">
        {stats.map((stat, i) => (
          <div key={i} className="stat-card">
            <div className="stat-card__icon" style={{ backgroundColor: `${stat.color}15`, color: stat.color }}>
              <stat.icon size={24} />
            </div>
            <div className="stat-card__info">
              <span className="stat-card__value">{stat.value}</span>
              <span className="stat-card__label">{stat.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-overview__content">
        <section className="dashboard-section dashboard-section--activity">
          <div className="dashboard-section__header">
            <h2 className="dashboard-section__title">Mis asignaciones</h2>
            <span className="dashboard-section__count" title="Pendientes / total">{myPending.length}/{myAssignments.length}</span>
          </div>
          <div className="assignment-sort">
            <label>Ordenar por&nbsp;
              <select value={assignSort} onChange={(e) => setAssignSort(e.target.value)}>
                {SORT_OPTIONS.filter((o) => o.id !== 'manual').map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
          </div>
          <div className="assignment-list">
            {myAssignments.length === 0 && <p className="dashboard-empty">No tienes tarjetas asignadas.</p>}
            {myAssignments.map((card) => (
              <button key={card.id} className={`assignment-item ${doneIds.has(card.columnId) ? 'assignment-item--done' : ''}`} onClick={() => openCard(card.id)}>
                <span className="assignment-item__title">{card.title}</span>
                <span className="assignment-item__meta">
                  {doneIds.has(card.columnId) ? '✓ ' : ''}{columns.find(c => c.id === card.columnId)?.name || '—'}
                  {card.priority ? ` · ${PRIORITY_LABEL[card.priority] || card.priority}` : ''}
                  {card.dueDate ? ` · vence ${new Date(card.dueDate).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}` : ''}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="dashboard-section dashboard-section--team">
          <div className="dashboard-section__header">
            <h2 className="dashboard-section__title">Equipo en Línea</h2>
          </div>
          <div className="team-status-list">
            {[...activeUsers].sort((a, b) => (isOnline(b) - isOnline(a))).slice(0, 8).map((user) => (
              <div key={user.id} className="team-status-item">
                <div className="team-status-item__info">
                  <span className="team-status-item__name">{user.fullName}</span>
                  <span className="team-status-item__role">{user.isAiAgent ? 'AI Agent' : user.role}</span>
                  <span className="team-status-item__seen">
                    {isOnline(user) ? 'En línea ahora' : user.lastSeenAt
                      ? `Último acceso: ${new Date(user.lastSeenAt).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
                      : 'Sin accesos registrados'}
                  </span>
                </div>
                <div title={isOnline(user) ? 'En línea' : 'Desconectado'} className={`status-indicator status-indicator--${isOnline(user) ? 'online' : 'offline'}`} />
              </div>
            ))}
          </div>
        </section>
      </div>

      <MetricsPanel onOpenCard={(id) => openCard(id)} />

      <section className="dashboard-section dashboard-section--mentions">
        <div className="dashboard-section__header">
          <h2 className="dashboard-section__title">Últimas menciones</h2>
          <span className="dashboard-section__count">{mentions.length}</span>
        </div>
        <div className="mention-list">
          {mentions.length === 0 && <p className="dashboard-empty">Nadie te ha mencionado todavía.</p>}
          {mentions.map((notif) => {
            const comment = comments.find(c => String(c.id) === String(notif.payload?.commentId));
            const area = notif.payload?.area;
            const srcText = area === 'subtask' ? subtasks.find((t) => String(t.id) === String(notif.payload?.refId))?.title
              : area === 'description' ? cards.find((c) => String(c.id) === String(notif.payload?.cardId))?.description
              : comment?.content;
            const snippet = mentionSnippet(srcText, currentUser?.fullName);
            return (
              <button
                key={notif.id}
                className={`mention-item ${notif.isRead ? 'mention-item--seen' : ''}`}
                onClick={() => openMention(notif)}
              >
                <span className="mention-item__title">
                  {mentionText(notif.payload)}
                </span>
                {snippet && <span className="mention-item__snippet">{snippet}</span>}
                <span className="mention-item__date">
                  {new Date(notif.createdAt).toLocaleString('es-ES', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
