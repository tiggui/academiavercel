import { useCallback, useEffect, useMemo, useState } from "react";
import { signOut, updateOwnProfile } from "../services/authService";
import ThemeToggleButton from "./ThemeToggleButton";
import { PROGRAM_OPTIONS } from "../services/studentAuth";
import {
  STUDENT_STATUS_OPTIONS,
  fetchStudentFullProfile,
} from "../services/studentManagementService";
import { fetchStudentOwnAttendance } from "../services/attendanceService";
import { fetchStudentVirtualAcademyBundle } from "../services/virtualCoursesService";
import { fetchStudentLmsBundle } from "../services/lmsService";
import { fetchStudentVirtualSessions } from "../services/virtualClassService";
import { fetchStudentExamsBundle } from "../services/examBankService";
import { fetchTreasuryBundle } from "../services/treasuryService";
import { fetchStudentCycleSchedules } from "../services/publicPortalService";
import StudentOverviewTab from "./students/StudentOverviewTab";
import CycleScheduleBoard from "./schedules/CycleScheduleBoard";
import StudentLmsSection from "./lms/StudentLmsSection";
import StudentExamsSection from "./exams/StudentExamsSection";
import StudentPerformanceSection from "./performance/StudentPerformanceSection";
import StudentPaymentsSection from "./treasury/StudentPaymentsSection";
import StudentCourseCatalogTab from "./StudentCourseCatalogTab";
import StudentVirtualAcademyView from "./virtual_courses/StudentVirtualAcademyView";

const STUDENT_NAV_GROUPS = [
  {
    groupLabel: "Mi Campus",
    studentOnly: false,
    items: [
      {
        id: "overview",
        label: "Inicio y resumen",
        description:
          "Vista general de tus cursos activos, clases en vivo, tareas y estado de pagos.",
        studentOnly: true,
      },
      {
        id: "schedule",
        label: "Mi horario del ciclo",
        description:
          "Horario semanal de las secciones y ciclos en los que estás matriculado.",
        studentOnly: true,
      },
      {
        id: "profile",
        label: "Mi perfil y matrículas",
        description:
          "Tus datos personales, apoderados, historial de matrículas, notas y asistencias.",
        studentOnly: false,
      },
    ],
  },
  {
    groupLabel: "Aprendizaje",
    studentOnly: true,
    items: [
      {
        id: "virtual_academy",
        label: "Cursos virtuales",
        description:
          "Catálogo virtual, pagos, aula interactiva, seguimiento y certificados.",
      },
      {
        id: "lms",
        label: "Aula virtual y clases",
        description:
          "Materiales de sección, sesiones por Meet/Zoom, tareas y evaluaciones.",
      },
      {
        id: "enroll",
        label: "Inscribirme en cursos",
        description:
          "Explora las áreas curriculares y preinscríbete en nuevas secciones.",
      },
    ],
  },
  {
    groupLabel: "Evaluación y Pagos",
    studentOnly: true,
    items: [
      {
        id: "exams",
        label: "Simulacros y ranking",
        description:
          "Exámenes cronometrados tipo admisión, resultados y tabla de posiciones.",
      },
      {
        id: "performance",
        label: "Mi rendimiento",
        description:
          "Promedio general, evolución por asignatura y detección de temas débiles.",
      },
      {
        id: "payments",
        label: "Pagos y deudas",
        description:
          "Consulta pensiones, cargos pendientes, descuentos y comprobantes.",
      },
    ],
  },
];

function getInitials(fullName, email) {
  const source = (fullName || email || "EST").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function StudentPortal({ context, onProfileUpdated }) {
  const { profile } = context;
  const isStudent = profile.role_code === "student";
  const [portalTab, setPortalTab] = useState(isStudent ? "overview" : "profile");

  const [form, setForm] = useState({
    fullName: profile.full_name || "",
    phone: profile.phone || "",
    documentId: profile.document_id || "",
    program: profile.program || PROGRAM_OPTIONS[0],
  });
  const [studentBundle, setStudentBundle] = useState(null);
  const [cycleSchedules, setCycleSchedules] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [virtualBundle, setVirtualBundle] = useState({
    courses: [],
    enrollments: [],
    payments: [],
    certificates: [],
  });
  const [lmsBundle, setLmsBundle] = useState({
    materials: [],
    assessments: [],
    submissions: [],
  });
  const [virtualSessions, setVirtualSessions] = useState([]);
  const [examBundle, setExamBundle] = useState({ exams: [], myAttempts: [] });
  const [treasuryBundle, setTreasuryBundle] = useState({
    charges: [],
    payments: [],
  });

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadStudentData = useCallback(async () => {
    if (!isStudent) return;
    const [sData, aData, vData, lData, vsData, exData, trData] =
      await Promise.all([
        fetchStudentFullProfile(profile.id).catch(() => null),
        fetchStudentOwnAttendance(profile.id).catch(() => []),
        fetchStudentVirtualAcademyBundle(profile.id).catch(() => ({
          courses: [],
          enrollments: [],
          payments: [],
          certificates: [],
        })),
        fetchStudentLmsBundle(profile.id).catch(() => ({
          materials: [],
          assessments: [],
          submissions: [],
        })),
        fetchStudentVirtualSessions(profile.id).catch(() => []),
        fetchStudentExamsBundle(profile.id).catch(() => ({
          exams: [],
          myAttempts: [],
        })),
        fetchTreasuryBundle(profile.id).catch(() => ({
          charges: [],
          payments: [],
        })),
      ]);

    if (sData) {
      setStudentBundle(sData);
      const scheds = await fetchStudentCycleSchedules(sData.enrollments).catch(
        () => []
      );
      setCycleSchedules(scheds);
    }
    setAttendanceRecords(aData || []);
    setVirtualBundle(vData);
    setLmsBundle(lData);
    setVirtualSessions(vsData || []);
    setExamBundle(exData);
    setTreasuryBundle(trData);
  }, [isStudent, profile.id]);

  useEffect(() => {
    loadStudentData();
  }, [loadStudentData]);

  async function handleSave(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (form.fullName.trim().length < 3) {
      setError("El nombre completo debe tener al menos 3 caracteres.");
      return;
    }

    setSaving(true);
    try {
      await updateOwnProfile(profile.id, form);
      setMessage("Tus datos personales se actualizaron correctamente.");
      if (onProfileUpdated) {
        await onProfileUpdated();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const visibleGroups = useMemo(
    () =>
      STUDENT_NAV_GROUPS.filter((g) => isStudent || !g.studentOnly).map(
        (g) => ({
          ...g,
          items: g.items.filter((i) => isStudent || !i.studentOnly),
        })
      ),
    [isStudent]
  );

  const allVisibleItems = useMemo(
    () => visibleGroups.flatMap((g) => g.items),
    [visibleGroups]
  );

  const activeGroup =
    visibleGroups.find((g) => g.items.some((i) => i.id === portalTab)) ||
    visibleGroups[0];
  const activeItem =
    allVisibleItems.find((i) => i.id === portalTab) || allVisibleItems[0];

  const attendanceSummary = useMemo(() => {
    const total = attendanceRecords.length;
    const present = attendanceRecords.filter(
      (r) => r.status === "presente"
    ).length;
    const late = attendanceRecords.filter(
      (r) => r.status === "tardanza"
    ).length;
    const absent = attendanceRecords.filter((r) => r.status === "falta").length;
    const justified = attendanceRecords.filter(
      (r) => r.status === "justificado"
    ).length;
    const pct =
      total > 0 ? Math.round(((present + late + justified) / total) * 100) : 0;
    return { total, present, late, absent, justified, pct };
  }, [attendanceRecords]);

  const enrichedCycleSchedules = useMemo(() => {
    return cycleSchedules.map((slot) => {
      if (slot.modality !== "virtual" || slot.meeting_link) {
        return slot;
      }
      const matchingSession = virtualSessions.find(
        (ses) =>
          ["programada", "en_vivo"].includes(ses.status) &&
          ses.meeting_url &&
          ses.section_id === slot.section_id &&
          (!ses.course_id || ses.course_id === slot.course_id)
      );
      return matchingSession
        ? { ...slot, fallback_meeting_url: matchingSession.meeting_url }
        : slot;
    });
  }, [cycleSchedules, virtualSessions]);

  const navBadges = useMemo(() => {
    const unlockedVirtual = (virtualBundle.enrollments || []).filter(
      (e) => e.access_granted
    ).length;
    const pendingCharges = (treasuryBundle.charges || []).filter((c) =>
      ["pendiente", "parcial"].includes(c.status)
    ).length;
    return {
      virtual_academy: unlockedVirtual > 0 ? unlockedVirtual : null,
      payments: pendingCharges > 0 ? pendingCharges : null,
      schedule: cycleSchedules.length > 0 ? cycleSchedules.length : null,
    };
  }, [
    virtualBundle.enrollments,
    treasuryBundle.charges,
    cycleSchedules.length,
  ]);

  const studentRecord = studentBundle?.student;
  const studentStatusLabel = studentRecord
    ? STUDENT_STATUS_OPTIONS.find((s) => s.value === studentRecord.status)
        ?.label || studentRecord.status
    : "Activo";

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="eyebrow">Academia Vercel</span>
          <h2>Campus Estudiantil</h2>
          <p>{profile.program || "Formación Integral"}</p>
        </div>

        <div className="student-identity-card">
          <div className="student-avatar">
            {getInitials(profile.full_name, profile.email)}
          </div>
          <div className="student-identity-meta">
            <strong>{profile.full_name || "Estudiante"}</strong>
            <span>
              {studentRecord?.student_code || profile.roles?.name || "Estudiante"}
            </span>
          </div>
          <span className="badge badge-active">{studentStatusLabel}</span>
        </div>

        <nav className="admin-nav" aria-label="Navegación estudiantil">
          {visibleGroups.map((group) => (
            <div key={group.groupLabel} className="admin-nav-group">
              <span className="admin-nav-heading">{group.groupLabel}</span>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`admin-nav-btn ${
                    portalTab === item.id ? "is-active" : ""
                  }`}
                  onClick={() => setPortalTab(item.id)}
                >
                  <span>{item.label}</span>
                  {navBadges[item.id] ? (
                    <span className="nav-count-badge">{navBadges[item.id]}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="admin-user-box">
          <div className="admin-user-meta">
            <strong>{profile.email}</strong>
            <span>{profile.roles?.name || profile.role_code}</span>
          </div>
          <button
            type="button"
            className="btn-secondary btn-compact"
            onClick={signOut}
          >
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="eyebrow">{activeGroup?.groupLabel}</span>
            <h1>{activeItem?.label}</h1>
            <p className="subtitle">{activeItem?.description}</p>
          </div>
          <div className="row-actions">
            <ThemeToggleButton />
            <span className="pill">
              {studentRecord?.student_code || profile.roles?.name || "Estudiante"}
            </span>
            <button
              type="button"
              className="btn-secondary btn-compact mobile-only-signout"
              onClick={signOut}
            >
              Cerrar sesión
            </button>
          </div>
        </header>

        <div className="student-mobile-nav" role="tablist">
          {allVisibleItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`subtab-btn ${
                portalTab === item.id ? "is-active" : ""
              }`}
              onClick={() => setPortalTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="admin-content">
          {portalTab === "overview" && isStudent && (
            <StudentOverviewTab
              profile={profile}
              studentBundle={studentBundle}
              attendanceRecords={attendanceRecords}
              virtualBundle={virtualBundle}
              lmsBundle={lmsBundle}
              virtualSessions={virtualSessions}
              examBundle={examBundle}
              treasuryBundle={treasuryBundle}
              onNavigate={setPortalTab}
            />
          )}

          {portalTab === "schedule" && isStudent && (
            <div className="admin-stack">
              <section className="panel">
                <div className="panel-header">
                  <div>
                    <h3>Horario semanal de tus ciclos matriculados</h3>
                    <p className="subtitle">
                      Bloques de clase, aulas y modalidad correspondientes a las
                      secciones y ciclos de tu matrícula.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() => setPortalTab("enroll")}
                  >
                    + Inscribirme en otro curso
                  </button>
                </div>

                {(studentBundle?.enrollments || []).length > 0 && (
                  <div className="chips-wrap" style={{ marginBottom: "1rem" }}>
                    {studentBundle.enrollments.map((enr) => (
                      <span key={enr.id} className="chip">
                        {enr.enrollment_code || enr.program} ·{" "}
                        {enr.academic_cycles?.name || "Ciclo"}
                        {enr.academic_sections?.name
                          ? ` (${enr.academic_sections.name})`
                          : ""}
                      </span>
                    ))}
                  </div>
                )}

                <CycleScheduleBoard
                  schedules={enrichedCycleSchedules}
                  showMeetingLinks
                  emptyMessage="Todavía no tienes bloques horarios asociados a tus matrículas actuales. Puedes inscribirte en una sección abierta en 'Inscribirme en cursos'."
                />
              </section>
            </div>
          )}

          {portalTab === "enroll" && isStudent && (
            <StudentCourseCatalogTab
              studentId={profile.id}
              existingEnrollments={studentBundle?.enrollments || []}
              onEnrolled={loadStudentData}
            />
          )}

          {portalTab === "virtual_academy" && isStudent && (
            <StudentVirtualAcademyView studentId={profile.id} />
          )}

          {portalTab === "lms" && isStudent && (
            <StudentLmsSection studentId={profile.id} />
          )}

          {portalTab === "exams" && isStudent && (
            <StudentExamsSection studentId={profile.id} />
          )}

          {portalTab === "performance" && isStudent && (
            <StudentPerformanceSection studentId={profile.id} />
          )}

          {portalTab === "payments" && isStudent && (
            <StudentPaymentsSection studentId={profile.id} />
          )}

          {portalTab === "profile" && (
            <div className="admin-stack">
              <section className="panel">
                <div className="panel-header">
                  <div>
                    <h3>Mis datos personales</h3>
                    <p className="subtitle">
                      Mantén actualizados tu teléfono, documento y programa
                      académico.
                    </p>
                  </div>
                  <span className="badge badge-active">
                    Estado: {studentStatusLabel}
                  </span>
                </div>

                {message && <div className="alert alert-success">{message}</div>}
                {error && <div className="alert alert-error">{error}</div>}

                <form className="registration-form" onSubmit={handleSave}>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="portalName">Nombre completo</label>
                      <input
                        id="portalName"
                        type="text"
                        value={form.fullName}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, fullName: e.target.value }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="portalEmail">Correo registrado</label>
                      <input
                        id="portalEmail"
                        type="email"
                        value={profile.email}
                        disabled
                      />
                    </div>
                  </div>

                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="portalPhone">Teléfono</label>
                      <input
                        id="portalPhone"
                        type="text"
                        value={form.phone}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, phone: e.target.value }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="portalDoc">Documento de identidad</label>
                      <input
                        id="portalDoc"
                        type="text"
                        value={form.documentId}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, documentId: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="portalProgram">Programa académico</label>
                    <select
                      id="portalProgram"
                      value={form.program}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, program: e.target.value }))
                      }
                    >
                      {PROGRAM_OPTIONS.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="modal-actions">
                    <button
                      type="submit"
                      className="btn-primary btn-compact"
                      disabled={saving}
                    >
                      {saving ? "Guardando..." : "Guardar cambios"}
                    </button>
                  </div>
                </form>
              </section>

              {studentBundle && (
                <div className="portal-grid">
                  <section className="panel">
                    <h3>Apoderados registrados</h3>
                    <div className="breakdown-list">
                      {studentBundle.guardians.map((g) => (
                        <div key={g.id} className="breakdown-row">
                          <div>
                            <strong>{g.full_name}</strong>
                            <div className="cell-sub">
                              {g.relationship} · {g.phone}
                            </div>
                          </div>
                        </div>
                      ))}
                      {studentBundle.guardians.length === 0 && (
                        <p className="subtitle">
                          Sin apoderados registrados aún.
                        </p>
                      )}
                    </div>
                  </section>

                  <section className="panel">
                    <h3>Historial de matrículas</h3>
                    <div className="breakdown-list">
                      {studentBundle.enrollments.map((enr) => (
                        <div key={enr.id} className="breakdown-row">
                          <div>
                            <strong>
                              {enr.enrollment_code
                                ? `${enr.enrollment_code} · `
                                : ""}
                              {enr.program}
                            </strong>
                            <div className="cell-sub">
                              {enr.academic_cycles?.name ||
                                enr.academic_periods?.code ||
                                "Sin periodo"}{" "}
                              · {enr.modality} · {enr.enrollment_status}
                            </div>
                          </div>
                          <span className="pill">{enr.tuition_status}</span>
                        </div>
                      ))}
                      {studentBundle.enrollments.length === 0 && (
                        <p className="subtitle">
                          Sin matrículas registradas aún.
                        </p>
                      )}
                    </div>
                  </section>

                  <section className="panel portal-span-2">
                    <h3>Historial académico</h3>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Periodo</th>
                            <th>Asignatura</th>
                            <th>Nota</th>
                            <th>Resultado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {studentBundle.academicRecords.map((rec) => (
                            <tr key={rec.id}>
                              <td>
                                <code>{rec.period_label}</code>
                              </td>
                              <td>{rec.subject_name}</td>
                              <td>{rec.final_grade ?? "—"}</td>
                              <td>
                                <span className="pill">
                                  {rec.result_status}
                                </span>
                              </td>
                            </tr>
                          ))}
                          {studentBundle.academicRecords.length === 0 && (
                            <tr>
                              <td colSpan={4} className="empty-cell">
                                Sin notas históricas registradas aún.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <section className="panel portal-span-2">
                    <div className="panel-header">
                      <div>
                        <h3>Mi registro de asistencia y tardanzas</h3>
                        <p className="subtitle">
                          Resumen de asistencias acumuladas en tus secciones.
                        </p>
                      </div>
                      {attendanceSummary.total > 0 && (
                        <div className="chips-wrap">
                          <span className="badge badge-active">
                            {attendanceSummary.pct}% asistencia
                          </span>
                          <span className="chip">
                            Presentes: {attendanceSummary.present}
                          </span>
                          <span className="chip">
                            Tardanzas: {attendanceSummary.late}
                          </span>
                          <span className="chip">
                            Faltas: {attendanceSummary.absent}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Fecha</th>
                            <th>Curso / Sección</th>
                            <th>Estado</th>
                            <th>Tardanza / Justificación</th>
                          </tr>
                        </thead>
                        <tbody>
                          {attendanceRecords.map((att) => (
                            <tr key={att.id}>
                              <td>
                                {att.attendance_sessions?.session_date || "—"}
                              </td>
                              <td>
                                {att.attendance_sessions?.academic_courses
                                  ?.name || "Clase"}{" "}
                                ·{" "}
                                {att.attendance_sessions?.academic_sections
                                  ?.name || ""}
                              </td>
                              <td>
                                <span className="pill">{att.status}</span>
                              </td>
                              <td>
                                {att.status === "tardanza"
                                  ? `${att.late_minutes} min`
                                  : att.justification_reason || "—"}
                              </td>
                            </tr>
                          ))}
                          {attendanceRecords.length === 0 && (
                            <tr>
                              <td colSpan={4} className="empty-cell">
                                Aún no tienes registros de asistencia.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
