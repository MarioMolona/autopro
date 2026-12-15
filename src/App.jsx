import { AuthProvider, useAuth } from './context/AuthContext';
import { BoardProvider } from './context/BoardContext';
import { ViewProvider } from './context/ViewContext';
import BoardPage from './pages/BoardPage';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import InvitePage from './pages/InvitePage';
import './styles/global.css';

/**
 * Main App component with Auth-gated routing.
 * The entire app state is managed through contexts.
 */
function AppRoutes() {
  const { isAuthenticated, isRecovery } = useAuth();

  if (isRecovery) {
    return <ResetPasswordPage />;
  }

  if (!isAuthenticated) {
    const inviteToken = new URLSearchParams(window.location.search).get('invite');
    return inviteToken ? <InvitePage token={inviteToken} /> : <LoginPage />;
  }

  return (
    <ViewProvider>
      <BoardProvider>
        <BoardPage />
      </BoardProvider>
    </ViewProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
