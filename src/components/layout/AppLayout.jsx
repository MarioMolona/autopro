import { useView } from '../../context/ViewContext';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import Header from './Header';
import SubNav from './SubNav';
import KanbanBoard from '../board/KanbanBoard';
import CalendarView from '../calendar/CalendarView';
import TrashPanel from '../admin/TrashPanel';
import ArchivePanel from '../admin/ArchivePanel';
import UsersPanel from '../admin/UsersPanel';
import { useAuth } from '../../context/AuthContext';
import PushReminder from './PushReminder';
import MentionDispatcher from './MentionDispatcher';
import WhatsNewModal from './WhatsNewModal';
import DashboardOverview from '../dashboard/DashboardOverview';
import './AppLayout.css';
import '../../styles/mobile.css';

/**
 * Main application layout with navigation and content area.
 */
export default function AppLayout() {
  const { activeView } = useView();
  const { activeRole, mfaEnabled } = useAuth();

  return (
    <div className="app-layout">
      <WhatsNewModal />
      <MentionDispatcher />
      <PushReminder />
      <Sidebar />
      <BottomNav />
      <div className="app-layout__main">
        <Header />
        {activeRole === 'admin' && mfaEnabled === false && (
          <div role="status" className="app-layout__banner" style={{ background: '#fff4e0', color: '#8a5a00', fontSize: 13, padding: '6px 16px', borderBottom: '1px solid #f0d9a8' }}>
            🔒 Activa la verificación en dos pasos en <strong>tu foto → Mi Perfil</strong>.
          </div>
        )}
        {activeView === 'projects' && <SubNav />}
        <main className="app-layout__content">
          {activeView === 'dashboard' ? (
            <DashboardOverview />
          ) : activeView === 'calendar' ? (
            <CalendarView />
          ) : activeView === 'archive' ? (
            <ArchivePanel />
          ) : activeView === 'trash' && activeRole === 'admin' ? (
            <TrashPanel />
          ) : activeView === 'users' && activeRole === 'admin' ? (
            <UsersPanel />
          ) : (
            <KanbanBoard />
          )}
        </main>
      </div>
    </div>
  );
}
