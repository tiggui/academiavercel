import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchAcademicPeriods,
  fetchCampuses,
  fetchClassrooms,
} from "../../services/adminService";
import {
  CONTRACT_TYPE_OPTIONS,
  DOCUMENT_TYPE_OPTIONS,
  SPECIALTY_SUGGESTIONS,
  TEACHER_STATUS_OPTIONS,
  computeWorkloadSummary,
  fetchTeacherFullProfile,
  fetchTeachersDirectory,
  registerTeacherFromModule,
} from "../../services/teacherManagementService";
import TeacherProfileTab from "./TeacherProfileTab";
import TeacherCoursesTab from "./TeacherCoursesTab";
import TeacherSchedulesTab from "./TeacherSchedulesTab";
import TeacherSessionsTab from "./TeacherSessionsTab";

const STATUS_BADGE = {
  activo: "badge-active",
  licencia: "badge-current",
  inactivo: "badge-inactive",
};

const EMPTY_REGISTER_FORM = {
  full_name: "",
  email: "",
  password: "",
  document_type: "CC",
  document_id: "",
  phone: "",
  specialty: SPECIALTY_SUGGESTIONS[0],
  academic_degree: "",
  subjects: "",
  contract_type: "tiempo_completo",
  max_weekly_hours: 20,
  campus_id: "",
  hire_date: new Date().toISOString().slice(0, 10),
  status: "activo",
  bio: "",
};

export default function TeachersModuleView() {
  const [teachers, setTeachers] = useState([]);
  const [campuses, setCampuses] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [campusFilter, setCampusFilter] = useState("all");

  const [selectedTeacherId, setSelectedTeacherId] = useState(null);
  const [teacherDetail, setTeacherDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState("profile");

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [registerForm, setRegisterForm] = useState(EMPTY_REGISTER_FORM);
  const [saving, setSaving] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [teachersData, campusesData, periodsData, classroomsData] =
        await Promise.all([
          fetchTeachersDirectory(),
          fetchCampuses(),
          fetchAcademicPeriods(),
          fetchClassrooms(),
        ]);
      setTeachers(teachersData);
      setCampuses(campusesData);
      setPeriods(periodsData);
      setClassrooms(classroomsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const loadDetail = useCallback(async (teacherId) => {
    setLoadingDetail(true);
    setError("");
    try {
      const detail = await fetchTeacherFullProfile(teacherId);
      setTeacherDetail(detail);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  async function handleOpenTeacher(teacherId) {
    setSelectedTeacherId(teacherId);
    setDetailTab("profile");
    setFeedback("");
    await loadDetail(teacherId);
  }

  const metrics = useMemo(() => {
    const activeTeachers = teachers.filter((t) => t.status === "activo").length;
    let totalActiveCourses = 0;
    let totalWeeklyHours = 0;

    for (const t of teachers) {
      const activeCourses = (t.teacher_courses || []).filter((c) =>
        ["programado", "activo"].includes(c.course_status)
      );
      totalActiveCourses += activeCourses.length;
      totalWeeklyHours += activeCourses.reduce(
        (sum, c) => sum + (Number(c.weekly_hours) || 0),
        0
      );
    }

    return {
      total: teachers.length,
      activos: activeTeachers,
      totalActiveCourses,
      totalWeeklyHours: Number(totalWeeklyHours.toFixed(1)),
    };
  }, [teachers]);

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      const subjectsText = (t.subjects || []).join(" ").toLowerCase();
      const matchesQuery =
        !q ||
        (t.full_name || "").toLowerCase().includes(q) ||
        (t.email || "").toLowerCase().includes(q) ||
        (t.teacher_code || "").toLowerCase().includes(q) ||
        (t.specialty || "").toLowerCase().includes(q) ||
        subjectsText.includes(q);
      const matchesStatus =
        statusFilter === "all" || t.status === statusFilter;
      const matchesCampus =
        campusFilter === "all" || t.campus_id === campusFilter;
      return matchesQuery && matchesStatus && matchesCampus;
    });
  }, [teachers, search, statusFilter, campusFilter]);

  async function handleRegisterTeacher(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (registerForm.full_name.trim().length < 3) {
      setError("El nombre completo debe tener al menos 3 caracteres.");
      return;
    }
    if (!registerForm.email.trim()) {
      setError("El correo electrónico es obligatorio.");
      return;
    }
    if (registerForm.password.length < 6) {
      setError("La contraseña temporal debe tener al menos 6 caracteres.");
      return;
    }
    if (!registerForm.specialty.trim()) {
      setError("La especialidad es obligatoria.");
      return;
    }

    setSaving(true);
    try {
      const result = await registerTeacherFromModule(registerForm);
      setShowRegisterModal(false);
      setRegisterForm(EMPTY_REGISTER_FORM);
      await loadDirectory();
      setFeedback(
        `Profesor ${result.teacher.full_name} (${result.teacher.teacher_code}) registrado correctamente.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Vista de detalle del docente
  if (selectedTeacherId) {
    const teacher = teacherDetail?.teacher;
    const workload = computeWorkloadSummary(
      teacher,
      teacherDetail?.courses,
      teacherDetail?.schedules,
      teacherDetail?.sessions
    );

    return (
      <div className="admin-stack">
        <div className="panel student-detail-banner">
          <div className="detail-banner-left">
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => {
                setSelectedTeacherId(null);
                setTeacherDetail(null);
                loadDirectory();
              }}
            >
              ← Volver al directorio
            </button>

            {teacher && (
              <div className="detail-identity">
                <div className="title-with-badge">
                  <code>{teacher.teacher_code}</code>
                  <span
                    className={`badge ${
                      STATUS_BADGE[teacher.status] || "badge-active"
                    }`}
                  >
                    {TEACHER_STATUS_OPTIONS.find(
                      (s) => s.value === teacher.status
                    )?.label || teacher.status}
                  </span>
                  <span className="pill">
                    {workload.assignedCourseHours} / {workload.maxWeeklyHours}{" "}
                    h/sem
                  </span>
                </div>
                <h2>{teacher.full_name}</h2>
                <p className="subtitle">
                  {teacher.specialty} · {teacher.email}
                  {teacher.campuses?.name ? ` · ${teacher.campuses.name}` : ""}
                </p>
              </div>
            )}
          </div>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="subtabs" role="tablist">
          <button
            type="button"
            className={`subtab-btn ${
              detailTab === "profile" ? "is-active" : ""
            }`}
            onClick={() => setDetailTab("profile")}
          >
            Especialidad y asignaturas
          </button>
          <button
            type="button"
            className={`subtab-btn ${
              detailTab === "courses" ? "is-active" : ""
            }`}
            onClick={() => setDetailTab("courses")}
          >
            Cursos y carga horaria ({teacherDetail?.courses?.length || 0})
          </button>
          <button
            type="button"
            className={`subtab-btn ${
              detailTab === "schedules" ? "is-active" : ""
            }`}
            onClick={() => setDetailTab("schedules")}
          >
            Horarios de enseñanza ({teacherDetail?.schedules?.length || 0})
          </button>
          <button
            type="button"
            className={`subtab-btn ${
              detailTab === "sessions" ? "is-active" : ""
            }`}
            onClick={() => setDetailTab("sessions")}
          >
            Clases dictadas ({teacherDetail?.sessions?.length || 0})
          </button>
        </div>

        {loadingDetail || !teacher ? (
          <div className="panel panel-state">Cargando ficha del docente...</div>
        ) : (
          <>
            {detailTab === "profile" && (
              <TeacherProfileTab
                teacher={teacher}
                campuses={campuses}
                onUpdated={(updated) =>
                  setTeacherDetail((prev) => ({ ...prev, teacher: updated }))
                }
              />
            )}

            {detailTab === "courses" && (
              <TeacherCoursesTab
                teacher={teacher}
                courses={teacherDetail.courses}
                workload={workload}
                periods={periods}
                campuses={campuses}
                onReload={() => loadDetail(teacher.id)}
              />
            )}

            {detailTab === "schedules" && (
              <TeacherSchedulesTab
                teacherId={teacher.id}
                courses={teacherDetail.courses}
                schedules={teacherDetail.schedules}
                classrooms={classrooms}
                onReload={() => loadDetail(teacher.id)}
              />
            )}

            {detailTab === "sessions" && (
              <TeacherSessionsTab
                teacherId={teacher.id}
                courses={teacherDetail.courses}
                sessions={teacherDetail.sessions}
                classrooms={classrooms}
                workload={workload}
                onReload={() => loadDetail(teacher.id)}
              />
            )}
          </>
        )}
      </div>
    );
  }

  // Directorio de profesores
  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Total profesores</span>
          <strong className="kpi-value">{metrics.total}</strong>
          <span className="kpi-meta">Docentes registrados</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Docentes activos</span>
          <strong className="kpi-value">{metrics.activos}</strong>
          <span className="kpi-meta">Disponibles para dictar clase</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Cursos asignados</span>
          <strong className="kpi-value">{metrics.totalActiveCourses}</strong>
          <span className="kpi-meta">Grupos activos y programados</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Carga horaria total</span>
          <strong className="kpi-value">{metrics.totalWeeklyHours} h</strong>
          <span className="kpi-meta">Horas semanales comprometidas</span>
        </article>
      </div>

      <section className="panel">
        <div className="toolbar">
          <div className="toolbar-filters">
            <input
              type="search"
              placeholder="Buscar por código DOC, nombre, especialidad o asignatura..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filtrar por estado"
            >
              <option value="all">Todos los estados</option>
              {TEACHER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              value={campusFilter}
              onChange={(e) => setCampusFilter(e.target.value)}
              aria-label="Filtrar por sede"
            >
              <option value="all">Todas las sedes</option>
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={() => {
              setError("");
              setFeedback("");
              setRegisterForm({
                ...EMPTY_REGISTER_FORM,
                campus_id: campuses[0]?.id || "",
              });
              setShowRegisterModal(true);
            }}
          >
            + Registrar profesor
          </button>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="panel-state">Cargando directorio de docentes...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Profesor</th>
                  <th>Especialidad y asignaturas</th>
                  <th>Carga horaria</th>
                  <th>Sede / Contrato</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredTeachers.map((teacher) => {
                  const activeCourses = (teacher.teacher_courses || []).filter(
                    (c) => ["programado", "activo"].includes(c.course_status)
                  );
                  const assignedHours = activeCourses.reduce(
                    (sum, c) => sum + (Number(c.weekly_hours) || 0),
                    0
                  );

                  return (
                    <tr key={teacher.id}>
                      <td>
                        <code>{teacher.teacher_code || "—"}</code>
                      </td>
                      <td>
                        <strong>{teacher.full_name}</strong>
                        <div className="cell-sub">{teacher.email}</div>
                      </td>
                      <td>
                        <strong>{teacher.specialty}</strong>
                        <div className="chips-wrap" style={{ marginTop: 4 }}>
                          {(teacher.subjects || []).slice(0, 3).map((subj) => (
                            <span key={subj} className="chip">
                              {subj}
                            </span>
                          ))}
                          {(teacher.subjects || []).length > 3 && (
                            <span className="chip">
                              +{teacher.subjects.length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <strong>
                          {assignedHours} / {teacher.max_weekly_hours} h
                        </strong>
                        <div className="cell-sub">
                          {activeCourses.length} cursos activos
                        </div>
                      </td>
                      <td>
                        <div>{teacher.campuses?.name || "Sin sede"}</div>
                        <div className="cell-sub">
                          {CONTRACT_TYPE_OPTIONS.find(
                            (c) => c.value === teacher.contract_type
                          )?.label || teacher.contract_type}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            STATUS_BADGE[teacher.status] || "badge-active"
                          }`}
                        >
                          {TEACHER_STATUS_OPTIONS.find(
                            (s) => s.value === teacher.status
                          )?.label || teacher.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-secondary btn-xs"
                          onClick={() => handleOpenTeacher(teacher.id)}
                        >
                          Gestionar
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredTeachers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="empty-cell">
                      No hay profesores registrados con los filtros actuales.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showRegisterModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <div>
                <h3>Registrar nuevo profesor</h3>
                <p className="subtitle">
                  Crea la cuenta docente, define su especialidad, asignaturas y carga horaria máxima.
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setShowRegisterModal(false)}
              >
                Cerrar
              </button>
            </header>

            <form
              className="registration-form"
              onSubmit={handleRegisterTeacher}
            >
              <div className="field-row">
                <div className="field">
                  <label>Nombre completo *</label>
                  <input
                    type="text"
                    value={registerForm.full_name}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        full_name: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Correo electrónico *</label>
                  <input
                    type="email"
                    value={registerForm.email}
                    onChange={(e) =>
                      setRegisterForm((p) => ({ ...p, email: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Contraseña temporal *</label>
                  <input
                    type="password"
                    placeholder="Mínimo 6 caracteres"
                    value={registerForm.password}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        password: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Teléfono</label>
                  <input
                    type="text"
                    value={registerForm.phone}
                    onChange={(e) =>
                      setRegisterForm((p) => ({ ...p, phone: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Tipo de documento</label>
                  <select
                    value={registerForm.document_type}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        document_type: e.target.value,
                      }))
                    }
                  >
                    {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Número de documento</label>
                  <input
                    type="text"
                    value={registerForm.document_id}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        document_id: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Especialidad principal *</label>
                  <input
                    type="text"
                    list="register-specialty-options"
                    value={registerForm.specialty}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        specialty: e.target.value,
                      }))
                    }
                  />
                  <datalist id="register-specialty-options">
                    {SPECIALTY_SUGGESTIONS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
                <div className="field">
                  <label>Título académico</label>
                  <input
                    type="text"
                    placeholder="Ej. Ingeniero de Sistemas"
                    value={registerForm.academic_degree}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        academic_degree: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Asignaturas habilitadas (separadas por comas)</label>
                <input
                  type="text"
                  placeholder="React, JavaScript, SQL, Arquitectura Web"
                  value={registerForm.subjects}
                  onChange={(e) =>
                    setRegisterForm((p) => ({ ...p, subjects: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Tipo de contrato</label>
                  <select
                    value={registerForm.contract_type}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        contract_type: e.target.value,
                      }))
                    }
                  >
                    {CONTRACT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Carga horaria máxima (h/semana)</label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    value={registerForm.max_weekly_hours}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        max_weekly_hours: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Sede principal</label>
                  <select
                    value={registerForm.campus_id}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        campus_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin sede asignada</option>
                    {campuses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Estado</label>
                  <select
                    value={registerForm.status}
                    onChange={(e) =>
                      setRegisterForm((p) => ({ ...p, status: e.target.value }))
                    }
                  >
                    {TEACHER_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowRegisterModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Registrando..." : "Registrar profesor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
