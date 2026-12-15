import { useView } from '../../context/ViewContext';
import Sidebar from './Sidebar';
import Header from './Header';
import SubNav from './SubNav';
import KanbanBoard from '../board/KanbanBoard';
import CalendarView from '../calendar/CalendarView';
import ReportsPanel from '../admin/ReportsPanel';
import UsersPanel from '../admin/UsersPanel';
import { useAuth } from '../../context/AuthContext';
import WhatsNewModal from './WhatsNewModal';
import DashboardOverview from '../dashboard/DashboardOverview';
import './AppLayout.css';

/**
 * Main application layout with navigation and content area.
 */
export default function AppLayout() {
  const { activeView } = useView();
  const { activeRole } = useAuth();

  return (
    <div className="app-layout">
      <WhatsNewModal />
      <Sidebar />
      <div className="app-layout__main">
        <Header />
        {activeView === 'projects' && <SubNav />}
        <main className="app-layout__content">
          {activeView === 'dashboard' ? (
            <DashboardOverview />
          ) : activeView === 'calendar' ? (
            <CalendarView />
          ) : activeView === 'reports' && activeRole === 'admin' ? (
            <ReportsPanel />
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
