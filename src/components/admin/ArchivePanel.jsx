import { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useBoard } from '../../context/BoardContext';
import CardDetailModal from '../board/CardDetailModal';
import './ArchivePanel.css';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha');

/**
 * Archivo de finalizados: las tarjetas que llevan más de un mes en una columna terminada se guardan aquí
 * (no se borran). Todos pueden consultarlas; el administrador puede devolverlas al tablero.
 */
export default function ArchivePanel() {
  const { activeRole, allUsers } = useAuth();
  const { cards, columns, updateCard } = useBoard();
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);

  const archived = useMemo(() => {
    const term = q.trim().toLowerCase();
    return cards
      .filter((c) => c.archived)
      .filter((c) => !term || c.title.toLowerCase().includes(term) || (c.description || '').toLowerCase().includes(term))
      .sort((a, b) => String(b.dueDate || b.createdAt || '').localeCompare(String(a.dueDate || a.createdAt || '')));
  }, [cards, q]);

  const opened = cards.find((c) => c.id === openId);

  return (
    <div className="archive">
      <h1 className="archive__title">Archivo de finalizados</h1>
      <p className="archive__subtitle">
        Las tarjetas que llevan más de un mes terminadas se guardan aquí cada noche. No se borran.
      </p>
      <div className="archive__search">
        <Search size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en el archivo…" />
      </div>
      {archived.length === 0 && <p className="archive__empty">{q ? 'Sin resultados.' : 'Todavía no hay tarjetas archivadas.'}</p>}
      <ul className="archive__list">
        {archived.map((c) => (
          <li key={c.id} className="archive__item">
            <button type="button" className="archive__open" onClick={() => setOpenId(c.id)}>
              <strong>{c.title}</strong>
              <span>
                {columns.find((col) => col.id === c.columnId)?.name || '—'} · vencía {fmtDate(c.dueDate)}
                {(c.assignees || []).length > 0 && ` · ${(c.assignees || []).map((id) => allUsers.find((u) => u.id === id)?.fullName).filter(Boolean).join(', ')}`}
              </span>
            </button>
            {activeRole === 'admin' && (
              <button type="button" className="archive__restore" onClick={() => updateCard(c.id, { archived: false })} title="Devolver al tablero">
                <RotateCcw size={14} /> Devolver
              </button>
            )}
          </li>
        ))}
      </ul>
      {opened && <CardDetailModal card={opened} onClose={() => setOpenId(null)} />}
    </div>
  );
}
