import { useRef, useState } from 'react';
import { LayoutDashboard, FolderKanban, CalendarDays, MoreHorizontal, Users, Trash2, Bug, Archive } from 'lucide-react';
import { useView } from '../../context/ViewContext';
import { useAuth } from '../../context/AuthContext';
import ReportsPopover from './ReportsPopover';
import './BottomNav.css';

const MAIN = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Tablero', icon: FolderKanban },
  { id: 'calendar', label: 'Calendario', icon: CalendarDays },
];

/** Barra de navegación inferior (solo celular). */
export default function BottomNav() {
  const { activeView, setActiveView } = useView();
  const { activeRole } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const moreRef = useRef(null);
  const isAdmin = activeRole === 'admin';
  const moreActive = ['users', 'trash', 'archive'].includes(activeView);

  const go = (id) => { setActiveView(id); setMoreOpen(false); };

  return (
    <>
      {moreOpen && (
        <>
          <div className="bnav__backdrop" onClick={() => setMoreOpen(false)} />
          <div className="bnav__sheet" role="menu">
            <button type="button" className="bnav__sheet-item" onClick={() => go('archive')}><Archive size={20} /> Archivo</button>
            {isAdmin && (
              <>
                <button type="button" className="bnav__sheet-item" onClick={() => go('users')}><Users size={20} /> Usuarios</button>
                <button type="button" className="bnav__sheet-item" onClick={() => go('trash')}><Trash2 size={20} /> Papelera</button>
              </>
            )}
            <button type="button" className="bnav__sheet-item" onClick={() => { setMoreOpen(false); setReportOpen(true); }}>
              <Bug size={20} /> Reportar un problema
            </button>
            <p className="bnav__hint">Tu perfil, configuración y cerrar sesión están en tu foto (arriba).</p>
          </div>
        </>
      )}
      <ReportsPopover isOpen={reportOpen} onClose={() => setReportOpen(false)} />
      <nav className="bnav" aria-label="Navegación principal">
        {MAIN.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`bnav__item ${activeView === id ? 'is-active' : ''}`} onClick={() => go(id)}>
            <Icon size={22} /><span>{label}</span>
          </button>
        ))}
        <button ref={moreRef} type="button" className={`bnav__item ${moreActive || moreOpen ? 'is-active' : ''}`}
          onClick={() => { setReportOpen(false); setMoreOpen((o) => !o); }}>
          <MoreHorizontal size={22} /><span>Más</span>
        </button>
      </nav>
    </>
  );
}
