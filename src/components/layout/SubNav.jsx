import { useState, useRef, useEffect } from 'react';
import { Search, SlidersHorizontal, ArrowDownUp, UserCheck, X } from 'lucide-react';
import { SORT_OPTIONS } from '../../utils/sortCards';
import { useBoard } from '../../context/BoardContext';
import { useAuth } from '../../context/AuthContext';
import './SubNav.css';

const PRIORITIES = [
  { id: 'urgent', label: 'Urgente' },
  { id: 'high', label: 'Alta' },
  { id: 'medium', label: 'Media' },
  { id: 'low', label: 'Baja' },
];

/**
 * Barra bajo el encabezado: búsqueda (título, descripción y etiquetas)
 * y filtros por responsable, prioridad, etiqueta y fecha límite.
 */
export default function SubNav() {
  const { setSearchQuery, filters, setFilters, labels, sortBy, setSortBy } = useBoard();
  const { allUsers, currentUser } = useAuth();
  const [inputValue, setInputValue] = useState('');
  const [open, setOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef(null);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
      if (sortRef.current && !sortRef.current.contains(e.target)) setSortOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const activeCount = Object.values(filters).filter(Boolean).length;
  const set = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const clear = () => setFilters({ assignee: '', priority: '', label: '', dueFrom: '', dueTo: '' });

  return (
    <div className="sub-nav">
      <div className="sub-nav__actions">
        <div className="sub-nav__search">
          <Search size={16} className="sub-nav__search-icon" />
          <input
            type="text"
            placeholder="Buscar..."
            className="sub-nav__search-input"
            value={inputValue}
            onChange={(e) => { setInputValue(e.target.value); setSearchQuery(e.target.value); }}
          />
        </div>

        <button
          type="button"
          className={`sub-nav__filter-btn ${filters.assignee === currentUser?.id ? 'sub-nav__filter-btn--active' : ''}`}
          onClick={() => set('assignee', filters.assignee === currentUser?.id ? '' : currentUser?.id)}
          aria-pressed={filters.assignee === currentUser?.id}
          title="Muestra u oculta las tarjetas de otras personas"
        >
          <UserCheck size={16} /> Solo mis asignaciones
        </button>

        <div className="sub-nav__filters" ref={sortRef}>
          <button type="button" className="sub-nav__filter-btn" onClick={() => setSortOpen(!sortOpen)} aria-label="Ordenar por">
            <ArrowDownUp size={16} />
            {SORT_OPTIONS.find((o) => o.id === sortBy)?.label || 'Ordenar'}
          </button>
          {sortOpen && (
            <div className="sub-nav__filter-panel sub-nav__sort-panel">
              {SORT_OPTIONS.map((o) => (
                <button key={o.id} type="button" className="sub-nav__mine" onClick={() => { setSortBy(o.id); setSortOpen(false); }}>
                  {sortBy === o.id ? '✓ ' : ''}{o.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sub-nav__filters" ref={ref}>
          <button
            type="button"
            className={`sub-nav__filter-btn ${activeCount ? 'sub-nav__filter-btn--active' : ''}`}
            onClick={() => setOpen(!open)}
            aria-label="Filtros"
          >
            <SlidersHorizontal size={16} />
            Filtros{activeCount > 0 && <span className="sub-nav__filter-count">{activeCount}</span>}
          </button>

          {open && (
            <div className="sub-nav__filter-panel">
              <button
                type="button"
                className="sub-nav__mine"
                onClick={() => set('assignee', filters.assignee === currentUser.id ? '' : currentUser.id)}
              >
                {filters.assignee === currentUser.id ? '✓ ' : ''}Solo mis tarjetas
              </button>

              <label>Responsable
                <select value={filters.assignee} onChange={(e) => set('assignee', e.target.value)}>
                  <option value="">Todos</option>
                  {allUsers.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                </select>
              </label>
              <label>Prioridad
                <select value={filters.priority} onChange={(e) => set('priority', e.target.value)}>
                  <option value="">Todas</option>
                  {PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </label>
              <label>Etiqueta
                <select value={filters.label} onChange={(e) => set('label', e.target.value)}>
                  <option value="">Todas</option>
                  {labels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
              <div className="sub-nav__dates">
                <label>Vence desde
                  <input type="date" value={filters.dueFrom} onChange={(e) => set('dueFrom', e.target.value)} />
                </label>
                <label>Hasta
                  <input type="date" value={filters.dueTo} onChange={(e) => set('dueTo', e.target.value)} />
                </label>
              </div>
              {activeCount > 0 && (
                <button type="button" className="sub-nav__clear" onClick={clear}>
                  <X size={14} /> Limpiar filtros
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
