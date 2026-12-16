import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { supabase, isDemoMode } from '../utils/supabase';

const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeRole, setActiveRole] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRecovery, setIsRecovery] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(null);

  const fetchUsers = useCallback(async () => {
    const { data } = await supabase.from('users').select('*');
    if (data) setAllUsers(data);
  }, []);

  const fetchNotifications = useCallback(async (userId) => {
    const { data } = await supabase.from('notifications').select('*').eq('userId', userId);
    if (data) setNotifications(data);
  }, []);

  const refreshMfaStatus = useCallback(async () => {
    try {
      const { data } = await supabase.auth.mfa.listFactors();
      setMfaEnabled((data?.totp || []).some((f) => f.status === 'verified'));
    } catch { setMfaEnabled(false); }
  }, []);

  const handleSessionUser = useCallback(async (authUser) => {
    if (!authUser?.email) return;
    // ¿Esta cuenta tiene verificación en dos pasos y falta el código? Entonces no se entra todavía.
    try {
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
        setMfaRequired(true);
        setIsAuthenticated(false);
        return;
      }
    } catch { /* sin MFA disponible: se continúa normal */ }
    setMfaRequired(false);
    console.log('Fetching user profile for:', authUser.email);
    const { data, error } = await supabase.from('users').select('*').eq('email', authUser.email).single();
    if (error) {
      console.error('Error fetching user profile:', error);
    }
    if (!error && data && data.isActive === false) {
      await supabase.auth.signOut();
      setCurrentUser(null);
      setIsAuthenticated(false);
      setAuthNotice('Tu cuenta está suspendida. Contacta al administrador.');
      return;
    }
    if (!error && data) {
      setAuthNotice('');
      supabase.from('users').update({ lastSeenAt: new Date().toISOString() }).eq('id', data.id).then(() => {});
      setCurrentUser(data);
      setActiveRole(data.role);
      setIsAuthenticated(true);
      await Promise.all([fetchNotifications(data.id), fetchUsers(), refreshMfaStatus()]);
    } else {
      console.warn('No user profile found for email:', authUser.email);
    }
  }, [fetchNotifications, fetchUsers, refreshMfaStatus]);

  // Presencia: avisa cada 2 min que sigues conectado (mientras la app está visible)
  useEffect(() => {
    if (!currentUser?.id) return undefined;
    const beat = () => {
      if (document.visibilityState === 'visible') {
        supabase.from('users').update({ lastSeenAt: new Date().toISOString() }).eq('id', currentUser.id).then(() => {});
      }
    };
    const t = setInterval(beat, 300000);
    document.addEventListener('visibilitychange', beat);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', beat); };
  }, [currentUser?.id]);

  // Initialize session and auth state listener
  useEffect(() => {
    let subscription;
    async function init() {
      try {
        // 1. Sesión guardada (mientras tanto la app muestra la pantalla de carga, no el login)
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          await handleSessionUser(session.user);
        }

        // 2. Cambios de sesión.
        // IMPORTANTE: dentro de este aviso NO se debe esperar (await) ninguna consulta a Supabase:
        // bloquea la librería cuando se renueva la sesión y todo queda "cargando".
        // Por eso el trabajo se difiere con setTimeout y se ignoran los eventos que no cambian al usuario.
        const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
          if (event === 'PASSWORD_RECOVERY') setIsRecovery(true);
          if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return;
          setTimeout(() => {
            if (newSession?.user) {
              handleSessionUser(newSession.user);
            } else {
              setCurrentUser(null);
              setIsAuthenticated(false);
            }
          }, 0);
        });
        subscription = data.subscription;

        await fetchUsers();
      } catch (err) {
        console.error('Error al iniciar la sesión:', err);
      } finally {
        setLoading(false);
      }
    }
    // Si el servidor no responde, no dejar la pantalla de carga para siempre
    const slow = setTimeout(() => {
      setLoading(false);
      setAuthNotice((n) => n || 'El servidor está tardando en responder. Espera un momento y recarga la página.');
    }, 12000);
    init().finally(() => clearTimeout(slow));

    return () => {
      if (subscription) subscription.unsubscribe();
    };
  }, [fetchUsers, handleSessionUser]);

  // Tiempo real: notificaciones propias y cambios en la lista de usuarios.
  useEffect(() => {
    if (!currentUser?.id) return undefined;
    const channel = supabase.channel(`user-${currentUser.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, (payload) => {
        const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
        if (payload.eventType !== 'DELETE' && row.userId !== currentUser.id) return;
        setNotifications((prev) => {
          if (payload.eventType === 'DELETE') return prev.filter((n) => n.id !== row.id);
          return prev.some((n) => n.id === row.id) ? prev.map((n) => (n.id === row.id ? row : n)) : [...prev, row];
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => { fetchUsers(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [currentUser?.id, fetchUsers]);

  const login = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      console.error('Error logging in:', error?.message);
      return false;
    }
    return true;
  }, []);

  const resetPassword = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    return error ? error.message : null;
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (!error) setIsRecovery(false);
    return error ? error.message : null;
  }, []);

  /**
   * Invita a un usuario nuevo (solo admin): crea su cuenta de acceso y su perfil.
   * La cuenta se crea con un cliente aparte para no cerrar la sesión del admin.
   * Supabase le envía un correo de confirmación; hasta confirmarlo no puede entrar.
   */
  const inviteUser = useCallback(async ({ fullName, email, role, password }) => {
    if (currentUser?.role !== 'admin') return 'Solo un administrador puede invitar usuarios.';
    const cleanEmail = email.trim().toLowerCase();
    if (allUsers.some((u) => u.email.toLowerCase() === cleanEmail)) return 'Ese correo ya está registrado.';

    if (!isDemoMode) {
      const tempClient = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
      );
      const { error: signUpError } = await tempClient.auth.signUp({
        email: cleanEmail,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (signUpError) return 'No se pudo crear la cuenta: ' + signUpError.message;
    }

    const colors = ['#4A90D9', '#38C97A', '#F5A623', '#E74C3C', '#9B59B6', '#1ABC9C', '#3498DB', '#E67E22'];
    const { error } = await supabase.from('users').insert({
      id: `usr-${Date.now()}`,
      email: cleanEmail,
      fullName: fullName.trim(),
      role,
      isActive: true,
      isAiAgent: false,
      avatarUrl: null,
      initials: fullName.trim().split(/\s+/).map((n) => n[0]).join('').toUpperCase().slice(0, 2),
      color: colors[Math.floor(Math.random() * colors.length)],
    });
    if (error) return 'La cuenta se creó, pero falló el perfil: ' + error.message;
    await fetchUsers();
    return null;
  }, [currentUser, allUsers, fetchUsers]);

  /** Admin: genera un enlace de registro de un solo uso. */
  const createInvitation = useCallback(async (role, hours) => {
    try {
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 15000));
      const { data, error } = await Promise.race([supabase.rpc('create_invitation', { p_role: role, p_hours: hours }), timeout]);
      if (error) return { error: error.message };
      return { link: `${window.location.origin}/?invite=${data}` };
    } catch (err) {
      return {
        error: err.message === 'timeout'
          ? 'La solicitud tardó demasiado. Recarga la página con Ctrl + Shift + R, vuelve a iniciar sesión e inténtalo de nuevo.'
          : 'No se pudo generar el enlace: ' + err.message,
      };
    }
  }, []);

  /** Invitado: crea su cuenta y canjea el código del enlace. */
  const registerWithInvitation = useCallback(async ({ token, fullName, email, password }) => {
    const { data, error } = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password });
    if (error) return error.message;
    if (!data.session) return 'Tu cuenta se creó, pero hay que confirmarla por correo. Pide al administrador que la confirme.';
    const { error: rpcError } = await supabase.rpc('accept_invitation', { p_token: token, p_full_name: fullName });
    if (rpcError) {
      await supabase.auth.signOut();
      return rpcError.message;
    }
    return null;
  }, []);

  /** Segundo paso del inicio de sesión: valida el código de 6 dígitos de la app autenticadora. */
  const verifyMfaChallenge = useCallback(async (code) => {
    const { data: list, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) return listError.message;
    const factor = (list?.totp || []).find((f) => f.status === 'verified');
    if (!factor) return 'No hay una verificación en dos pasos activa en esta cuenta.';
    let { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() });
    // Si la red cambió de dirección IP entre los dos pasos internos, se reintenta una vez.
    if (error && /ip address/i.test(error.message)) {
      ({ error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() }));
    }
    if (error) return 'Código incorrecto o vencido. Intenta con el código nuevo.';
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) await handleSessionUser(session.user);
    return null;
  }, [handleSessionUser]);

  /** Empieza a activar la verificación en dos pasos: devuelve el QR y la clave. */
  const startMfaEnroll = useCallback(async () => {
    const { data: list } = await supabase.auth.mfa.listFactors();
    for (const f of (list?.all || []).filter((x) => x.status === 'unverified')) {
      await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'AutoPro' });
    if (error) return { error: error.message };
    return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
  }, []);

  const confirmMfaEnroll = useCallback(async (factorId, code) => {
    let { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    if (error && /ip address/i.test(error.message)) {
      ({ error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() }));
    }
    if (error) return 'Código incorrecto. Revisa la hora de tu teléfono e inténtalo de nuevo.';
    await refreshMfaStatus();
    return null;
  }, [refreshMfaStatus]);

  const disableMfa = useCallback(async () => {
    const { data: list } = await supabase.auth.mfa.listFactors();
    for (const f of list?.totp || []) {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
      if (error) return error.message;
    }
    await refreshMfaStatus();
    return null;
  }, [refreshMfaStatus]);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    setIsAuthenticated(false);
    setMfaRequired(false);
    setMfaEnabled(null);
  }, []);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const markNotificationAsRead = useCallback(async (notificationId) => {
    setNotifications((prev) => {
      const notif = prev.find(n => n.id === notificationId);
      if (!notif) return prev;
      const newState = !notif.isRead;
      supabase.from('notifications').update({ isRead: newState }).eq('id', notificationId).then();
      return prev.map((n) => (n.id === notificationId ? { ...n, isRead: newState } : n));
    });
  }, []);

  const markAllNotificationsAsRead = useCallback(async () => {
    if (!currentUser) return;
    await supabase.from('notifications').update({ isRead: true }).eq('userId', currentUser.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, [currentUser]);

  const insertNotification = useCallback(async (userId, type, payload) => {
    const { error } = await supabase.from('notifications').insert({
      id: `notif-${Date.now()}-${userId}`,
      userId,
      type,
      payload,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    if (error) console.error('Error al crear notificación:', error.message);
  }, []);

  const setUserActive = useCallback(async (userId, isActive) => {
    if (currentUser?.role !== 'admin') return 'Solo un administrador puede suspender cuentas.';
    if (userId === currentUser.id) return 'No puedes suspender tu propia cuenta.';
    const { error } = await supabase.from('users').update({ isActive }).eq('id', userId);
    if (error) return error.message;
    await fetchUsers();
    return null;
  }, [currentUser, fetchUsers]);

  // Usuarios activos (los suspendidos no aparecen para asignar ni mencionar)
  const activeUsers = useMemo(() => allUsers.filter((u) => u.isActive !== false), [allUsers]);

  const updateUserProfile = useCallback(async (updates) => {
    if (!currentUser) return;
    const { error } = await supabase.from('users').update(updates).eq('id', currentUser.id);
    if (!error) {
      setCurrentUser((prev) => ({ ...prev, ...updates }));
    }
  }, [currentUser]);

  const value = useMemo(
    () => ({
      currentUser,
      activeRole,
      setActiveRole,
      isAuthenticated,
      loading,
      login,
      logout,
      isRecovery,
      mfaRequired,
      mfaEnabled,
      verifyMfaChallenge,
      startMfaEnroll,
      confirmMfaEnroll,
      disableMfa,
      createInvitation,
      registerWithInvitation,
      authNotice,
      setUserActive,
      activeUsers,
      inviteUser,
      resetPassword,
      updatePassword,
      notifications,
      unreadNotificationsCount,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      updateUserProfile,
      insertNotification,
      allUsers,
    }),
    [
      currentUser,
      activeRole,
      setActiveRole,
      isAuthenticated,
      loading,
      login,
      logout,
      isRecovery,
      resetPassword,
      updatePassword,
      notifications,
      unreadNotificationsCount,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      updateUserProfile,
      insertNotification,
      inviteUser,
      createInvitation,
      registerWithInvitation,
      mfaRequired,
      mfaEnabled,
      verifyMfaChallenge,
      startMfaEnroll,
      confirmMfaEnroll,
      disableMfa,
      setUserActive,
      activeUsers,
      authNotice,
      allUsers,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
