import { useMemo } from "react";
import { formatMoney } from "../../services/treasuryService";

export default function StudentOverviewTab({
  profile,
  studentBundle,
  attendanceRecords = [],
  virtualBundle = { courses: [], enrollments: [], payments: [], certificates: [] },
  lmsBundle = { materials: [], assessments: [], submissions: [] },
  virtualSessions = [],
  examBundle = { exams: [], myAttempts: [] },
  treasuryBundle = { charges: [], payments: [] },
  onNavigate,
}) {
  const firstName = useMemo(() => {
    const raw = (profile.full_name || profile.email || "Estudiante").trim();
    return raw.split(/\s+/)[0];
  }, [profile]);

  const unlockedVirtual = useMemo(
    () => (virtualBundle.enrollments || []).filter((e) => e.access_granted),
    [virtualBundle.enrollments]
  );

  const avgVirtualProgress = useMemo(() => {
    if (unlockedVirtual.length === 0) return 0;
    const total = unlockedVirtual.reduce(
      (sum, e) => sum + Number(e.progress_pct || 0),
      0
    );
    return Math.round(total / unlockedVirtual.length);
  }, [unlockedVirtual]);

  const attendanceStats = useMemo(() => {
    const total = attendanceRecords.length;
    if (total === 0) return { total: 0, rate: null };
    const positive = attendanceRecords.filter((r) =>
      ["presente", "tardanza", "justificado"].includes(r.status)
    ).length;
    return { total, rate: Math.round((positive / total) * 100) };
  }, [attendanceRecords]);

  const pendingAssessments = useMemo(() => {
    const submittedIds = new Set(
      (lmsBundle.submissions || []).map((s) => s.assessment_id)
    );
    return (lmsBundle.assessments || []).filter((a) => !submittedIds.has(a.id));
  }, [lmsBundle]);

  const upcomingSessions = useMemo(
    () =>
      (virtualSessions || []).filter((s) =>
        ["programada", "en_vivo"].includes(s.status)
      ),
    [virtualSessions]
  );

  const availableExams = useMemo(() => {
    const now = Date.now();
    return (examBundle.exams || []).filter((ex) => {
      if (ex.scheduled_start && now < new Date(ex.scheduled_start).getTime()) {
        return false;
      }
      if (ex.scheduled_end && now > new Date(ex.scheduled_end).getTime()) {
        return false;
      }
      return true;
    });
  }, [examBundle.exams]);

  const pendingDebt = useMemo(
    () =>
      (treasuryBundle.charges || [])
        .filter((c) => ["pendiente", "parcial"].includes(c.status))
        .reduce((sum, c) => sum + (Number(c.balance_amount) || 0), 0),
    [treasuryBundle.charges]
  );

  return (
    <div className="admin-stack">
      <section className="student-welcome-banner">
        <div>
          <span className="eyebrow">Campus del Estudiante</span>
          <h2>¡Hola, {firstName}!</h2>
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Programa actual:{" "}
            <strong>{profile.program || "Sin programa asignado"}</strong>
            {studentBundle?.student?.student_code
              ? ` · Código ${studentBundle.student.student_code}`
              : ""}
          </p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={() => onNavigate("virtual_academy")}
          >
            Mis cursos virtuales
          </button>
          <button
            type="button"
            className="btn-secondary btn-compact"
            onClick={() => onNavigate("exams")}
          >
            Simulacros disponibles
          </button>
        </div>
      </section>

      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Cursos virtuales activos</span>
          <strong className="kpi-value">{unlockedVirtual.length}</strong>
          <span className="kpi-meta">
            Avance promedio: {avgVirtualProgress}% ·{" "}
            {virtualBundle.certificates?.length || 0} certificados
          </span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Matrículas y asistencias</span>
          <strong className="kpi-value">
            {studentBundle?.enrollments?.length || 0}
          </strong>
          <span className="kpi-meta">
            {attendanceStats.rate !== null
              ? `${attendanceStats.rate}% asistencia (${attendanceStats.total} sesiones)`
              : "Sin registros de asistencia"}
          </span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Pendientes académicos</span>
          <strong className="kpi-value">
            {pendingAssessments.length + upcomingSessions.length}
          </strong>
          <span className="kpi-meta">
            {pendingAssessments.length} tareas LMS · {upcomingSessions.length}{" "}
            clases en vivo
          </span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Estado de tesorería</span>
          <strong className="kpi-value">{formatMoney(pendingDebt)}</strong>
          <span className="kpi-meta">
            {pendingDebt > 0 ? "Saldo pendiente por regularizar" : "Al día"}
          </span>
        </article>
      </div>

      <div className="portal-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Continuar aprendiendo</h3>
              <p className="subtitle">
                Tus cursos virtuales con acceso habilitado.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => onNavigate("virtual_academy")}
            >
              Ver todos
            </button>
          </div>
          <div className="admin-stack">
            {unlockedVirtual.slice(0, 3).map((enr) => (
              <div key={enr.id} className="entity-card">
                <div className="title-with-badge">
                  <span className="pill">{enr.enrollment_code}</span>
                  <span
                    className={`badge ${
                      enr.status === "completada"
                        ? "badge-active"
                        : "badge-planned"
                    }`}
                  >
                    {enr.status}
                  </span>
                </div>
                <strong>{enr.virtual_courses?.title}</strong>
                <div className="progress-cell">
                  <div className="progress-bar-track">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${enr.progress_pct || 0}%` }}
                    />
                  </div>
                  <strong>{enr.progress_pct || 0}%</strong>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-primary btn-xs"
                    onClick={() => onNavigate("virtual_academy")}
                  >
                    Abrir aula virtual
                  </button>
                </div>
              </div>
            ))}
            {unlockedVirtual.length === 0 && (
              <div className="entity-card">
                <p className="subtitle" style={{ margin: 0 }}>
                  Aún no tienes cursos virtuales activos. Explora el catálogo
                  para solicitar inscripción en uno.
                </p>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-primary btn-xs"
                    onClick={() => onNavigate("virtual_academy")}
                  >
                    Explorar catálogo virtual
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Agenda y evaluaciones</h3>
              <p className="subtitle">
                Clases por Meet/Zoom, evaluaciones LMS y simulacros.
              </p>
            </div>
          </div>
          <div className="breakdown-list">
            {upcomingSessions.slice(0, 2).map((ses) => (
              <div key={ses.id} className="breakdown-row">
                <div>
                  <strong>{ses.title}</strong>
                  <div className="cell-sub">
                    {ses.session_date} · {ses.start_time?.slice(0, 5)}–
                    {ses.end_time?.slice(0, 5)} ·{" "}
                    {ses.platform === "google_meet" ? "Google Meet" : "Zoom"}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  onClick={() => onNavigate("lms")}
                >
                  Ir a clase
                </button>
              </div>
            ))}

            {pendingAssessments.slice(0, 2).map((ass) => (
              <div key={ass.id} className="breakdown-row">
                <div>
                  <strong>{ass.title}</strong>
                  <div className="cell-sub">
                    {ass.assessment_type}
                    {ass.due_date ? ` · Vence ${ass.due_date}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  onClick={() => onNavigate("lms")}
                >
                  Resolver
                </button>
              </div>
            ))}

            {availableExams.slice(0, 2).map((ex) => (
              <div key={ex.id} className="breakdown-row">
                <div>
                  <strong>{ex.title}</strong>
                  <div className="cell-sub">
                    Simulacro · {ex.duration_minutes} min
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-primary btn-xs"
                  onClick={() => onNavigate("exams")}
                >
                  Rendir
                </button>
              </div>
            ))}

            {upcomingSessions.length === 0 &&
              pendingAssessments.length === 0 &&
              availableExams.length === 0 && (
                <p className="subtitle">
                  No tienes clases en vivo ni evaluaciones pendientes en este
                  momento.
                </p>
              )}
          </div>
        </section>

        <section className="panel portal-span-2">
          <div className="panel-header">
            <div>
              <h3>Accesos rápidos</h3>
              <p className="subtitle">
                Navega directamente a cada servicio del campus estudiantil.
              </p>
            </div>
          </div>
          <div className="student-quick-grid">
            <button
              type="button"
              className="student-quick-card"
              onClick={() => onNavigate("enroll")}
            >
              <strong>Inscribirme en cursos</strong>
              <span>Elige ciclos y secciones abiertas</span>
            </button>
            <button
              type="button"
              className="student-quick-card"
              onClick={() => onNavigate("virtual_academy")}
            >
              <strong>Certificados y progreso</strong>
              <span>Revisa avance y descarga diplomas</span>
            </button>
            <button
              type="button"
              className="student-quick-card"
              onClick={() => onNavigate("performance")}
            >
              <strong>Mi rendimiento</strong>
              <span>Promedios, evolución y temas débiles</span>
            </button>
            <button
              type="button"
              className="student-quick-card"
              onClick={() => onNavigate("payments")}
            >
              <strong>Pagos y pensiones</strong>
              <span>Consulta tus deudas y abonos</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
