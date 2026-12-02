import { useCallback, useEffect, useState } from "react";
import { fetchClassrooms } from "../../services/adminService";
import { signOut } from "../../services/authService";
import ThemeToggleButton from "../ThemeToggleButton";
import {
  DAYS_OF_WEEK,
  computeWorkloadSummary,
  fetchTeacherFullProfile,
} from "../../services/teacherManagementService";
import TeacherSessionsTab from "./TeacherSessionsTab";
import LmsModuleView from "../lms/LmsModuleView";
import VirtualClassesModuleView from "../virtual/VirtualClassesModuleView";
import ExamsModuleView from "../exams/ExamsModuleView";
import PerformanceModuleView from "../performance/PerformanceModuleView";
import VirtualAcademyModuleView from "../virtual_courses/VirtualAcademyModuleView";

export default function TeacherPortal({ context }) {
  const { profile } = context;
  const [portalTab, setPortalTab] = useState("teaching");
  const [bundle, setBundle] = useState(null);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [teacherData, classroomsData] = await Promise.all([
        fetchTeacherFullProfile(profile.id),
        fetchClassrooms(),
      ]);
      setBundle(teacherData);
      setClassrooms(classroomsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [profile.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const teacher = bundle?.teacher;
  const workload = computeWorkloadSummary(
    teacher,
    bundle?.courses,
    bundle?.schedules,
    bundle?.sessions
  );

  return (
    <div className="portal-shell">
      <div className="portal-wide">
        <section className="card portal-card-wide">
          <header className="portal-header">
            <div>
              <span className="eyebrow">Academia Vercel · Portal Docente</span>
              <h1>{teacher?.full_name || profile.full_name || profile.email}</h1>
              <p className="subtitle">
                {teacher?.teacher_code ? `${teacher.teacher_code} · ` : ""}
                {teacher?.specialty || "Docente"} · {profile.email}
              </p>
            </div>
            <div className="row-actions">
              <ThemeToggleButton />
              <button
                type="button"
                className="btn-secondary btn-compact"
                onClick={signOut}
              >
                Cerrar sesión
              </button>
            </div>
          </header>

          {error && <div className="alert alert-error">{error}</div>}

          <div className="subtabs" style={{ marginBottom: "1rem" }}>
            <button
              type="button"
              className={`subtab-btn ${
                portalTab === "teaching" ? "is-active" : ""
              }`}
              onClick={() => setPortalTab("teaching")}
            >
              Mi carga y clases dictadas
            </button>
            <button
              type="button"
              className={`subtab-btn ${portalTab === "lms" ? "is-active" : ""}`}
              onClick={() => setPortalTab("lms")}
            >
              Aula Virtual (LMS)
            </button>
            <button
              type="button"
              className={`subtab-btn ${
                portalTab === "virtual" ? "is-active" : ""
              }`}
              onClick={() => setPortalTab("virtual")}
            >
              Clases virtuales (Meet / Zoom)
            </button>
            <button
              type="button"
              className={`subtab-btn ${
                portalTab === "exams" ? "is-active" : ""
              }`}
              onClick={() => setPortalTab("exams")}
            >
              Banco y Exámenes
            </button>
            <button
              type="button"
              className={`subtab-btn ${
                portalTab === "performance" ? "is-active" : ""
              }`}
              onClick={() => setPortalTab("performance")}
            >
              Calificaciones y rendimiento
            </button>
            <button
              type="button"
              className={`subtab-btn ${
                portalTab === "vcourses" ? "is-active" : ""
              }`}
              onClick={() => setPortalTab("vcourses")}
            >
              Cursos Virtuales (E-learning)
            </button>
          </div>

          {portalTab === "teaching" &&
            (loading ? (
              <div className="panel-state">Cargando carga docente...</div>
            ) : (
              <div className="kpi-grid">
                <article className="kpi-card">
                  <span className="kpi-label">Cursos activos</span>
                  <strong className="kpi-value">
                    {workload.activeCoursesCount}
                  </strong>
                </article>
                <article className="kpi-card">
                  <span className="kpi-label">Carga horaria</span>
                  <strong className="kpi-value">
                    {workload.assignedCourseHours} / {workload.maxWeeklyHours} h
                  </strong>
                </article>
                <article className="kpi-card">
                  <span className="kpi-label">Bloques en horario</span>
                  <strong className="kpi-value">
                    {workload.scheduledBlockHours} h/sem
                  </strong>
                </article>
                <article className="kpi-card">
                  <span className="kpi-label">Horas dictadas</span>
                  <strong className="kpi-value">
                    {workload.totalTaughtHours} h
                  </strong>
                </article>
              </div>
            ))}
        </section>

        {portalTab === "vcourses" ? (
          <VirtualAcademyModuleView
            currentUserId={profile.id}
            isTeacherOnly
          />
        ) : portalTab === "performance" ? (
          <PerformanceModuleView currentUserId={profile.id} />
        ) : portalTab === "exams" ? (
          <ExamsModuleView currentUserId={profile.id} />
        ) : portalTab === "virtual" ? (
          <VirtualClassesModuleView
            currentUserId={profile.id}
            currentUserRole="teacher"
            defaultTeacherId={profile.id}
          />
        ) : portalTab === "lms" ? (
          <LmsModuleView
            currentUserId={profile.id}
            defaultTeacherId={profile.id}
          />
        ) : (
          !loading &&
          bundle && (
            <>
              <div className="portal-grid">
                <section className="panel">
                  <h3>Mis cursos asignados</h3>
                  <div className="breakdown-list">
                    {bundle.courses.map((c) => (
                      <div key={c.id} className="breakdown-row">
                        <div>
                          <strong>{c.course_name}</strong>
                          <div className="cell-sub">
                            <code>{c.course_code}</code> · Grupo {c.group_code}{" "}
                            · {c.modality}
                          </div>
                        </div>
                        <span className="pill">{c.weekly_hours} h/sem</span>
                      </div>
                    ))}
                    {bundle.courses.length === 0 && (
                      <p className="subtitle">Sin cursos asignados aún.</p>
                    )}
                  </div>
                </section>

                <section className="panel">
                  <h3>Mi horario de enseñanza</h3>
                  <div className="breakdown-list">
                    {bundle.schedules.map((sch) => {
                      const dayName =
                        DAYS_OF_WEEK.find(
                          (d) => d.value === Number(sch.day_of_week)
                        )?.label || sch.day_of_week;
                      return (
                        <div key={sch.id} className="breakdown-row">
                          <div>
                            <strong>
                              {dayName} · {sch.start_time.slice(0, 5)}–
                              {sch.end_time.slice(0, 5)}
                            </strong>
                            <div className="cell-sub">
                              {sch.teacher_courses?.course_name} ·{" "}
                              {sch.classrooms?.name || "Virtual / Por definir"}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {bundle.schedules.length === 0 && (
                      <p className="subtitle">Sin horarios programados aún.</p>
                    )}
                  </div>
                </section>
              </div>

              <TeacherSessionsTab
                teacherId={profile.id}
                courses={bundle.courses}
                sessions={bundle.sessions}
                classrooms={classrooms}
                workload={workload}
                allowDelete={false}
                onReload={loadData}
              />
            </>
          )
        )}
      </div>
    </div>
  );
}
