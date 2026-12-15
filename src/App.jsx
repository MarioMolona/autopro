import { AuthProvider, useAuth } from './context/AuthContext';
import { BoardProvider } from './context/BoardContext';
import { ViewProvider } from './context/ViewContext';
import BoardPage from './pages/BoardPage';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import InvitePage from './pages/InvitePage';
import MfaChallengePage from './pages/MfaChallengePage';
import './styles/global.css';

function SplashScreen() {
  return (
    <div role="status" aria-label="Cargando" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg-base, #f4f5f8)' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 56, height: 56, borderRadius: 14, background: '#2563eb', color: '#fff', fontWeight: 700, fontSize: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>CF</div>
        <div style={{ width: 28, height: 28, border: '3px solid #dbe3f5', borderTopColor: '#2563eb', borderRadius: '50%', margin: '0 auto', animation: 'splash-spin .8s linear infinite' }} />
        <style>{'@keyframes splash-spin { to { transform: rotate(360deg); } }'}</style>
      </div>
    </div>
  );
}

/**
 * Main App component with Auth-gated routing.
 * The entire app state is managed through contexts.
 */
function AppRoutes() {
  const { isAuthenticated, isRecovery, loading, mfaRequired } = useAuth();

  // Mientras se comprueba la sesión guardada no se muestra el login (evita el parpadeo al recargar).
  if (loading) return <SplashScreen />;

  if (mfaRequired && !isAuthenticated) {
    return <MfaChallengePage />;
  }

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
