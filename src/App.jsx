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
import StudentsModuleView from "./components/students/StudentsModuleView";
import TeachersModuleView from "./components/teachers/TeachersModuleView";
import TeacherPortal from "./components/teachers/TeacherPortal";
import AcademicModuleView from "./components/academic/AcademicModuleView";
import EnrollmentsModuleView from "./components/enrollments/EnrollmentsModuleView";
import AttendanceModuleView from "./components/attendance/AttendanceModuleView";
import LmsModuleView from "./components/lms/LmsModuleView";
import VirtualClassesModuleView from "./components/virtual/VirtualClassesModuleView";
import ExamsModuleView from "./components/exams/ExamsModuleView";
import PerformanceModuleView from "./components/performance/PerformanceModuleView";
import TreasuryModuleView from "./components/treasury/TreasuryModuleView";
import ExecutiveReportsModuleView from "./components/reports/ExecutiveReportsModuleView";
import "./App.css";

export default function App() {
  const [authView, setAuthView] = useState("login");
  const [session, setSession] = useState(null);
  const [userContext, setUserContext] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [contextError, setContextError] = useState("");
  const [activeTab, setActiveTab] = useState("dashboard");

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
      if (ctx && !ctx.isAdmin) {
        if (ctx.isTreasuryManager && !ctx.isStudentManager) {
          setActiveTab("treasury");
        } else if (ctx.isStudentManager) {
          setActiveTab("students");
        }
      }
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

    if (
      userContext.isAdmin ||
      userContext.isStudentManager ||
      userContext.isTreasuryManager
    ) {
      return (
        <AdminLayout
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          context={userContext}
        >
          {userContext.isAdmin && activeTab === "dashboard" && (
            <DashboardView onNavigate={setActiveTab} />
          )}
          {userContext.isAdmin && activeTab === "users" && (
            <UsersManagement />
          )}
          {userContext.isAdmin && activeTab === "roles" && (
            <RolesPermissionsView />
          )}
          {userContext.isAdmin && activeTab === "periods" && (
            <AcademicPeriodsView />
          )}
          {userContext.isAdmin && activeTab === "campuses" && <CampusesView />}
          {userContext.isAdmin && activeTab === "classrooms" && (
            <ClassroomsView />
          )}
          {userContext.isAdmin && activeTab === "settings" && (
            <SystemSettingsView currentUserId={userContext.profile.id} />
          )}
          {activeTab === "students" && (
            <StudentsModuleView currentUserId={userContext.profile.id} />
          )}
          {activeTab === "teachers" && <TeachersModuleView />}
          {activeTab === "academic" && <AcademicModuleView />}
          {activeTab === "enrollments" && <EnrollmentsModuleView />}
          {activeTab === "attendance" && (
            <AttendanceModuleView currentUserId={userContext.profile.id} />
          )}
          {activeTab === "lms" && (
            <LmsModuleView currentUserId={userContext.profile.id} />
          )}
          {activeTab === "virtual" && (
            <VirtualClassesModuleView
              currentUserId={userContext.profile.id}
              currentUserRole={userContext.profile.role_code}
            />
          )}
          {activeTab === "exams" && (
            <ExamsModuleView currentUserId={userContext.profile.id} />
          )}
          {activeTab === "performance" && (
            <PerformanceModuleView currentUserId={userContext.profile.id} />
          )}
          {activeTab === "treasury" && (
            <TreasuryModuleView currentUserId={userContext.profile.id} />
          )}
          {userContext.isAdmin && activeTab === "reports" && (
            <ExecutiveReportsModuleView />
          )}
        </AdminLayout>
      );
    }

    if (userContext.profile.role_code === "teacher") {
      return <TeacherPortal context={userContext} />;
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
