import { useState, useRef } from 'react';
import {
  LayoutDashboard,
  FolderKanban,
  Users,
  CalendarDays,
  Trash2,
  Archive,
  Bug,
  ChevronLeft,
} from 'lucide-react';
import { useView } from '../../context/ViewContext';
import { useAuth } from '../../context/AuthContext';
import ReportsPopover from './ReportsPopover';
import './Sidebar.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Proyectos', icon: FolderKanban },
  { id: 'calendar', label: 'Calendario', icon: CalendarDays },
  { id: 'archive', label: 'Archivo', icon: Archive },
];
const ADMIN_ITEMS = [
  { id: 'users', label: 'Usuarios', icon: Users },
  { id: 'trash', label: 'Papelera', icon: Trash2 },
];

/**
 * Sidebar navigation component matching the UX design.
 * Includes logo, nav items, active state, and help button.
 */
export default function Sidebar() {
  const { activeView, setActiveView } = useView();
  const { activeRole } = useAuth();
  const navItems = activeRole === 'admin' ? [...NAV_ITEMS, ...ADMIN_ITEMS] : NAV_ITEMS;
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const reportBtnRef = useRef(null);

  return (
    <aside className={`sidebar ${isCollapsed ? 'sidebar--collapsed' : ''}`}>
      <div className="sidebar__header">
        <div className="sidebar__logo">
          <div className="sidebar__logo-icon">
            <FolderKanban size={20} />
          </div>
          {!isCollapsed && (
            <span className="sidebar__logo-text">
              <span className="sidebar__logo-highlight">Dashboard</span>
            </span>
          )}
        </div>
        <button
          className="sidebar__collapse-btn"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? 'Expandir sidebar' : 'Colapsar sidebar'}
          title={isCollapsed ? "Expandir" : "Colapsar"}
        >
          <ChevronLeft
            size={16}
            className={`sidebar__collapse-icon ${isCollapsed ? 'sidebar__collapse-icon--rotated' : ''}`}
          />
        </button>
      </div>

      <nav className="sidebar__nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeView;

          return (
            <button
              key={item.id}
              className={`sidebar__nav-item ${isActive ? 'sidebar__nav-item--active' : ''}`}
              onClick={() => setActiveView(item.id)}
              title={isCollapsed ? item.label : undefined}
            >
              <Icon
                size={20}
                className="sidebar__nav-icon"
              />
              {!isCollapsed && (
                <span className="sidebar__nav-label">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar__footer">
        <button
          ref={reportBtnRef}
          className={`sidebar__nav-item sidebar__help-btn ${isReportOpen ? 'sidebar__nav-item--active' : ''}`}
          title="Reportar un problema"
          onClick={() => setIsReportOpen((o) => !o)}
        >
          <Bug size={20} className="sidebar__nav-icon" />
          {!isCollapsed && (
            <span className="sidebar__nav-label">Reportar un problema</span>
          )}
        </button>
        <ReportsPopover isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} />
      </div>
    </aside>
  );
}
