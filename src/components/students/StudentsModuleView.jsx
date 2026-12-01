import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchAcademicPeriods,
  fetchCampuses,
} from "../../services/adminService";
import { PROGRAM_OPTIONS } from "../../services/studentAuth";
import {
  DOCUMENT_TYPE_OPTIONS,
  GENDER_OPTIONS,
  STUDENT_STATUS_OPTIONS,
  changeStudentStatus,
  fetchStudentFullProfile,
  fetchStudentsDirectory,
  registerStudentFromModule,
} from "../../services/studentManagementService";
import StudentPersonalTab from "./StudentPersonalTab";
import StudentGuardiansTab from "./StudentGuardiansTab";
import StudentAcademicHistoryTab from "./StudentAcademicHistoryTab";
import StudentEnrollmentsTab from "./StudentEnrollmentsTab";

const STATUS_BADGE = {
  activo: "badge-active",
  retirado: "badge-suspended",
  egresado: "badge-current",
};

const EMPTY_REGISTER_FORM = {
  full_name: "",
  email: "",
  password: "",
  document_type: "CC",
  document_id: "",
  phone: "",
  birth_date: "",
  gender: "",
  city: "",
  address: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
  program: PROGRAM_OPTIONS[0],
  campus_id: "",
  status: "activo",
  admission_date: new Date().toISOString().slice(0, 10),
  guardian_name: "",
  guardian_relationship: "Madre",
  guardian_phone: "",
  guardian_email: "",
};

export default function StudentsModuleView({ currentUserId }) {
  const [students, setStudents] = useState([]);
  const [campuses, setCampuses] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [campusFilter, setCampusFilter] = useState("all");

  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentDetail, setStudentDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState("personal");

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [registerForm, setRegisterForm] = useState(EMPTY_REGISTER_FORM);
  const [statusModal, setStatusModal] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [studentsData, campusesData, periodsData] = await Promise.all([
        fetchStudentsDirectory(),
        fetchCampuses(),
        fetchAcademicPeriods(),
      ]);
      setStudents(studentsData);
      setCampuses(campusesData);
      setPeriods(periodsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const loadDetail = useCallback(async (studentId) => {
    setLoadingDetail(true);
    setError("");
    try {
      const detail = await fetchStudentFullProfile(studentId);
      setStudentDetail(detail);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  async function handleOpenStudent(studentId) {
    setSelectedStudentId(studentId);
    setDetailTab("personal");
    setFeedback("");
    await loadDetail(studentId);
  }

  const metrics = useMemo(() => {
    return {
      total: students.length,
      activos: students.filter((s) => s.status === "activo").length,
      retirados: students.filter((s) => s.status === "retirado").length,
      egresados: students.filter((s) => s.status === "egresado").length,
    };
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchesQuery =
        !q ||
        (s.full_name || "").toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q) ||
        (s.student_code || "").toLowerCase().includes(q) ||
        (s.document_id || "").toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" || s.status === statusFilter;
      const matchesCampus =
        campusFilter === "all" || s.campus_id === campusFilter;
      return matchesQuery && matchesStatus && matchesCampus;
    });
  }, [students, search, statusFilter, campusFilter]);

  async function handleRegisterStudent(event) {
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

    setSaving(true);
    try {
      const result = await registerStudentFromModule(
        registerForm,
        currentUserId
      );
      setShowRegisterModal(false);
      setRegisterForm(EMPTY_REGISTER_FORM);
      await loadDirectory();
      setFeedback(
        `Estudiante ${result.student.full_name} (${result.student.student_code}) registrado correctamente.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmStatusChange(event) {
    event.preventDefault();
    if (!statusModal || !studentDetail?.student) return;

    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const updated = await changeStudentStatus(studentDetail.student.id, {
        previousStatus: studentDetail.student.status,
        newStatus: statusModal.newStatus,
        reason: statusModal.reason,
        changedBy: currentUserId,
      });
      setStudents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setStatusModal(null);
      await loadDetail(updated.id);
      setFeedback(
        `Estado del estudiante actualizado a "${
          STUDENT_STATUS_OPTIONS.find((s) => s.value === updated.status)
            ?.label || updated.status
        }".`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Vista de detalle de estudiante
  if (selectedStudentId) {
    const student = studentDetail?.student;

    return (
      <div className="admin-stack">
        <div className="panel student-detail-banner">
          <div className="detail-banner-left">
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => {
                setSelectedStudentId(null);
                setStudentDetail(null);
              }}
            >
              ← Volver al directorio
            </button>

            {student && (
              <div className="detail-identity">
                <div className="title-with-badge">
                  <code>{student.student_code}</code>
                  <span
                    className={`badge ${
                      STATUS_BADGE[student.status] || "badge-active"
                    }`}
                  >
                    {STUDENT_STATUS_OPTIONS.find(
                      (s) => s.value === student.status
                    )?.label || student.status}
                  </span>
                </div>
                <h2>{student.full_name || "Estudiante sin nombre"}</h2>
                <p className="subtitle">
                  {student.email} · {student.program}
                  {student.campuses?.name ? ` · ${student.campuses.name}` : ""}
                </p>
              </div>
            )}
          </div>

          {student && (
            <div className="row-actions">
              <button
                type="button"
                className="btn-secondary btn-compact"
                onClick={() =>
                  setStatusModal({
                    newStatus: student.status,
                    reason: "",
                  })
                }
              >
                Cambiar estado
              </button>
            </div>
          )}
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="subtabs" role="tablist">
          <button
            type="button"
            className={`subtab-btn ${
              detailTab === "personal" ? "is-active" : ""
            }`}
            onClick={() => setDetailTab("personal")}
          >
            Datos personales y contacto
          </button>
          <button
            type="button"
            className={`subtab-btn ${
              detailTab === "guardians" ? "is-active" : ""
            }`}
            onClick={() => setDetailTab("guardians")}
          >
            Apoderado ({studentDetail?.guardians?.length || 0})
          </button>
          <button
            type="button"
            className={`subtab-btn ${
              detailTab === "academic" ? "is-active" : ""
            }`}
            onClick={() => setDetailTab("academic")}
          >
            Historial académico ({studentDetail?.academicRecords?.length || 0})
          </button>
          <button
            type="button"
            className={`subtab-btn ${
              detailTab === "enrollments" ? "is-active" : ""
            }`}
            onClick={() => setDetailTab("enrollments")}
          >
            Matrículas y estado ({studentDetail?.enrollments?.length || 0})
          </button>
        </div>

        {loadingDetail || !student ? (
          <div className="panel panel-state">Cargando ficha del estudiante...</div>
        ) : (
          <>
            {detailTab === "personal" && (
              <StudentPersonalTab
                student={student}
                campuses={campuses}
                onUpdated={(updated) => {
                  setStudentDetail((prev) => ({ ...prev, student: updated }));
                  setStudents((prev) =>
                    prev.map((item) =>
                      item.id === updated.id ? updated : item
                    )
                  );
                }}
              />
            )}

            {detailTab === "guardians" && (
              <StudentGuardiansTab
                studentId={student.id}
                guardians={studentDetail.guardians}
                onReload={() => loadDetail(student.id)}
              />
            )}

            {detailTab === "academic" && (
              <StudentAcademicHistoryTab
                studentId={student.id}
                records={studentDetail.academicRecords}
                periods={periods}
                onReload={() => loadDetail(student.id)}
              />
            )}

            {detailTab === "enrollments" && (
              <StudentEnrollmentsTab
                student={student}
                enrollments={studentDetail.enrollments}
                statusHistory={studentDetail.statusHistory}
                periods={periods}
                campuses={campuses}
                onReload={() => loadDetail(student.id)}
              />
            )}
          </>
        )}

        {statusModal && student && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card">
              <header className="modal-header">
                <div>
                  <h3>Estado del estudiante</h3>
                  <p className="subtitle">{student.full_name}</p>
                </div>
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  onClick={() => setStatusModal(null)}
                >
                  Cerrar
                </button>
              </header>

              <form
                className="registration-form"
                onSubmit={handleConfirmStatusChange}
              >
                <div className="field">
                  <label>Nuevo estado *</label>
                  <select
                    value={statusModal.newStatus}
                    onChange={(e) =>
                      setStatusModal((p) => ({
                        ...p,
                        newStatus: e.target.value,
                      }))
                    }
                  >
                    {STUDENT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Motivo / Observación</label>
                  <textarea
                    rows={3}
                    placeholder="Ej. Culminación satisfactoria del programa, retiro voluntario, etc."
                    value={statusModal.reason}
                    onChange={(e) =>
                      setStatusModal((p) => ({ ...p, reason: e.target.value }))
                    }
                  />
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setStatusModal(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={saving}
                  >
                    {saving ? "Actualizando..." : "Confirmar estado"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Vista de directorio de estudiantes
  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Total estudiantes</span>
          <strong className="kpi-value">{metrics.total}</strong>
          <span className="kpi-meta">Fichas registradas en el sistema</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Activos</span>
          <strong className="kpi-value">{metrics.activos}</strong>
          <span className="kpi-meta">Cursando o habilitados</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Retirados</span>
          <strong className="kpi-value">{metrics.retirados}</strong>
          <span className="kpi-meta">Bajas o retiros temporales</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Egresados</span>
          <strong className="kpi-value">{metrics.egresados}</strong>
          <span className="kpi-meta">Programas finalizados</span>
        </article>
      </div>

      <section className="panel">
        <div className="toolbar">
          <div className="toolbar-filters">
            <input
              type="search"
              placeholder="Buscar por código EST, nombre, correo o documento..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filtrar por estado del estudiante"
            >
              <option value="all">Todos los estados</option>
              {STUDENT_STATUS_OPTIONS.map((opt) => (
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
            + Registrar estudiante
          </button>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="panel-state">Cargando directorio de estudiantes...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Estudiante</th>
                  <th>Documento / Contacto</th>
                  <th>Programa / Sede</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <code>{student.student_code || "—"}</code>
                    </td>
                    <td>
                      <strong>{student.full_name || "Sin nombre"}</strong>
                      <div className="cell-sub">{student.email}</div>
                    </td>
                    <td>
                      <div>
                        {student.document_id
                          ? `${student.document_type || "CC"} ${
                              student.document_id
                            }`
                          : "Sin documento"}
                      </div>
                      <div className="cell-sub">
                        {student.phone || "Sin teléfono"}
                        {student.city ? ` · ${student.city}` : ""}
                      </div>
                    </td>
                    <td>
                      <div>{student.program}</div>
                      <div className="cell-sub">
                        {student.campuses?.name || "Sin sede"}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          STATUS_BADGE[student.status] || "badge-active"
                        }`}
                      >
                        {STUDENT_STATUS_OPTIONS.find(
                          (s) => s.value === student.status
                        )?.label || student.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() => handleOpenStudent(student.id)}
                      >
                        Abrir ficha
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty-cell">
                      No hay estudiantes que coincidan con la búsqueda.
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
                <h3>Registrar nuevo estudiante</h3>
                <p className="subtitle">
                  Crea la cuenta del estudiante, su ficha personal y datos iniciales de apoderado.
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
              onSubmit={handleRegisterStudent}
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
                  <label>Estado inicial</label>
                  <select
                    value={registerForm.status}
                    onChange={(e) =>
                      setRegisterForm((p) => ({ ...p, status: e.target.value }))
                    }
                  >
                    {STUDENT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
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
                  <label>Teléfono</label>
                  <input
                    type="text"
                    value={registerForm.phone}
                    onChange={(e) =>
                      setRegisterForm((p) => ({ ...p, phone: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Ciudad</label>
                  <input
                    type="text"
                    value={registerForm.city}
                    onChange={(e) =>
                      setRegisterForm((p) => ({ ...p, city: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Fecha de nacimiento</label>
                  <input
                    type="date"
                    value={registerForm.birth_date}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        birth_date: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Género</label>
                  <select
                    value={registerForm.gender}
                    onChange={(e) =>
                      setRegisterForm((p) => ({ ...p, gender: e.target.value }))
                    }
                  >
                    {GENDER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Programa</label>
                  <select
                    value={registerForm.program}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        program: e.target.value,
                      }))
                    }
                  >
                    {PROGRAM_OPTIONS.map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Sede</label>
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
              </div>

              <div className="field">
                <label>Dirección</label>
                <input
                  type="text"
                  value={registerForm.address}
                  onChange={(e) =>
                    setRegisterForm((p) => ({ ...p, address: e.target.value }))
                  }
                />
              </div>

              <div className="modal-section-divider">
                <span>Datos del apoderado (opcional)</span>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Nombre del apoderado</label>
                  <input
                    type="text"
                    value={registerForm.guardian_name}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        guardian_name: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Parentesco</label>
                  <input
                    type="text"
                    value={registerForm.guardian_relationship}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        guardian_relationship: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Teléfono del apoderado</label>
                  <input
                    type="text"
                    value={registerForm.guardian_phone}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        guardian_phone: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Correo del apoderado</label>
                  <input
                    type="email"
                    value={registerForm.guardian_email}
                    onChange={(e) =>
                      setRegisterForm((p) => ({
                        ...p,
                        guardian_email: e.target.value,
                      }))
                    }
                  />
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
                  {saving ? "Registrando..." : "Registrar estudiante"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
