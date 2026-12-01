import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "./lib/supabaseClient";
import { fetchCurrentUserContext, signOut } from "./services/authService";
import LoginForm from "./components/LoginForm";
import StudentRegistrationForm from "./components/StudentRegistrationForm";
import StudentPortal from "./components/StudentPortal";
import AdminLayout from "./components/admin/AdminLayout";
import DashboardView from "./components/admin/DashboardView";
import UsersManagement from "./components/admin/UsersManagement";
import RolesPermissionsView from "./components/admin/RolesPermissionsView";
import AcademicPeriodsView from "./components/admin/AcademicPeriodsView";
import CampusesView from "./components/admin/CampusesView";
import ClassroomsView from "./components/admin/ClassroomsView";
import SystemSettingsView from "./components/admin/SystemSettingsView";
import "./App.css";

export default function App() {
  const [authView, setAuthView] = useState("login");
  const [session, setSession] = useState(null);
  const [userContext, setUserContext] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [contextError, setContextError] = useState("");
  const [adminTab, setAdminTab] = useState("dashboard");

  const loadUserContext = useCallback(async (userId) => {
    if (!userId) {
      setUserContext(null);
      setContextError("");
      setLoadingAuth(false);
      return;
    }

    setContextError("");
    try {
      const ctx = await fetchCurrentUserContext(userId);
      setUserContext(ctx);
    } catch (err) {
      setContextError(err.message);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoadingAuth(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const nextSession = data?.session || null;
      setSession(nextSession);
      loadUserContext(nextSession?.user?.id || null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setLoadingAuth(true);
      loadUserContext(nextSession?.user?.id || null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserContext]);

  if (loadingAuth) {
    return (
      <main className="page-shell">
        <div className="card panel-state">Cargando sesión de Academia Vercel...</div>
      </main>
    );
  }

  if (session) {
    if (contextError || !userContext) {
      return (
        <main className="page-shell">
          <section className="card">
            <h1>Error al cargar perfil</h1>
            <p className="subtitle">
              {contextError ||
                "No se encontró tu perfil en user_profiles. Verifica que la migración de base de datos esté aplicada."}
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => loadUserContext(session.user.id)}
              >
                Reintentar
              </button>
              <button type="button" className="btn-primary" onClick={signOut}>
                Cerrar sesión
              </button>
            </div>
          </section>
        </main>
      );
    }

    if (userContext.isAdmin) {
      return (
        <AdminLayout
          activeTab={adminTab}
          onSelectTab={setAdminTab}
          context={userContext}
        >
          {adminTab === "dashboard" && (
            <DashboardView onNavigate={setAdminTab} />
          )}
          {adminTab === "users" && <UsersManagement />}
          {adminTab === "roles" && <RolesPermissionsView />}
          {adminTab === "periods" && <AcademicPeriodsView />}
          {adminTab === "campuses" && <CampusesView />}
          {adminTab === "classrooms" && <ClassroomsView />}
          {adminTab === "settings" && (
            <SystemSettingsView currentUserId={userContext.profile.id} />
          )}
        </AdminLayout>
      );
    }

    return (
      <StudentPortal
        context={userContext}
        onProfileUpdated={() => loadUserContext(session.user.id)}
      />
    );
  }

  return (
    <main className="page-shell">
      <div className="auth-container">
        <div className="auth-tabs" role="tablist" aria-label="Modo de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={authView === "login"}
            className={`auth-tab ${authView === "login" ? "is-active" : ""}`}
            onClick={() => setAuthView("login")}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authView === "register"}
            className={`auth-tab ${authView === "register" ? "is-active" : ""}`}
            onClick={() => setAuthView("register")}
          >
            Registro de estudiante
          </button>
        </div>

        {authView === "login" ? <LoginForm /> : <StudentRegistrationForm />}
      </div>
    </main>
  );
}
