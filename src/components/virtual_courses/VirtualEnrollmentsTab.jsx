import { useMemo, useState } from "react";
import {
  VIRTUAL_ENROLLMENT_STATUS_OPTIONS,
  requestVirtualEnrollment,
  updateVirtualEnrollmentAccess,
} from "../../services/virtualCoursesService";

export default function VirtualEnrollmentsTab({
  enrollments,
  courses,
  students,
  currentUserId,
  canManage,
  onReload,
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [notes, setNotes] = useState("");
  const [busyId, setBusyId] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrollments.filter((e) => {
      const matchSearch =
        !q ||
        (e.enrollment_code || "").toLowerCase().includes(q) ||
        (e.students?.full_name || "").toLowerCase().includes(q) ||
        (e.students?.email || "").toLowerCase().includes(q) ||
        (e.virtual_courses?.title || "").toLowerCase().includes(q);
      const matchStatus = statusFilter === "all" || e.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [enrollments, search, statusFilter]);

  async function handleCreateEnrollment(e) {
    e.preventDefault();
    if (!selectedStudentId || !selectedCourseId) return;
    setBusyId("create");
    setError("");
    setFeedback("");
    try {
      await requestVirtualEnrollment({
        courseId: selectedCourseId,
        studentId: selectedStudentId,
        requestNotes: notes,
      });
      setNotes("");
      setFeedback("Inscripción virtual registrada.");
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleAction(row, updates, msg) {
    setBusyId(row.id);
    setError("");
    setFeedback("");
    try {
      await updateVirtualEnrollmentAccess(row.id, {
        ...updates,
        reviewedBy: currentUserId,
      });
      setFeedback(msg);
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="admin-stack">
      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {canManage && (
        <form onSubmit={handleCreateEnrollment} className="panel">
          <h3>Inscribir o registrar solicitud de estudiante</h3>
          <div className="form-grid" style={{ marginTop: "0.75rem" }}>
            <label>
              <span>Estudiante *</span>
              <select
                required
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
              >
                <option value="">Seleccionar estudiante...</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.student_code ? `${s.student_code} · ` : ""}
                    {s.full_name} ({s.email})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Curso virtual *</span>
              <select
                required
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
              >
                <option value="">Seleccionar curso virtual...</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}{" "}
                    {c.is_free ? "(Gratis)" : `(${c.currency} ${c.price})`}
                  </option>
                ))}
              </select>
            </label>
            <label className="full-span">
              <span>Notas de solicitud</span>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observaciones o motivo de inscripción"
              />
            </label>
          </div>
          <div className="modal-actions" style={{ marginTop: "0.75rem" }}>
            <button
              type="submit"
              className="btn-primary btn-compact"
              disabled={busyId === "create"}
            >
              {busyId === "create"
                ? "Registrando..."
                : "Registrar inscripción virtual"}
            </button>
          </div>
        </form>
      )}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Inscripciones virtuales ({filtered.length})</h3>
            <p className="subtitle">
              Gestiona solicitudes enviadas por estudiantes desde el catálogo
              público o portal interno.
            </p>
          </div>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <input
              type="search"
              placeholder="Buscar por código CVIR, estudiante o curso..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Todos los estados</option>
              {VIRTUAL_ENROLLMENT_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Estudiante</th>
                <th>Curso virtual</th>
                <th>Estado</th>
                <th>Pago</th>
                <th>Acceso aula</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.enrollment_code}</strong>
                  </td>
                  <td>
                    <div>{row.students?.full_name || "Estudiante"}</div>
                    <small className="subtitle">{row.students?.email}</small>
                  </td>
                  <td>
                    <div>{row.virtual_courses?.title}</div>
                    <small className="subtitle">
                      {row.virtual_courses?.is_free
                        ? "Gratuito"
                        : `${row.virtual_courses?.currency || "PEN"} ${Number(
                            row.virtual_courses?.price || 0
                          ).toFixed(2)}`}
                    </small>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        row.status === "aprobada" || row.status === "completada"
                          ? "badge-active"
                          : row.status === "rechazada" ||
                              row.status === "cancelada"
                            ? "badge-danger"
                            : "badge-pending"
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td>{row.payment_status}</td>
                  <td>
                    <span
                      className={`badge ${
                        row.access_granted ? "badge-active" : "badge-pending"
                      }`}
                    >
                      {row.access_granted ? "Habilitado" : "Bloqueado"}
                    </span>
                  </td>
                  <td>
                    {canManage && (
                      <div className="row-actions">
                        {!row.access_granted && (
                          <button
                            type="button"
                            className="btn-primary btn-xs"
                            disabled={busyId === row.id}
                            onClick={() =>
                              handleAction(
                                row,
                                {
                                  status: "aprobada",
                                  accessGranted: true,
                                  paymentStatus: row.virtual_courses?.is_free
                                    ? "exonerado"
                                    : row.payment_status,
                                },
                                `Acceso habilitado para ${row.enrollment_code}.`
                              )
                            }
                          >
                            Aprobar y dar acceso
                          </button>
                        )}
                        {row.access_granted && (
                          <button
                            type="button"
                            className="btn-secondary btn-xs"
                            disabled={busyId === row.id}
                            onClick={() =>
                              handleAction(
                                row,
                                { accessGranted: false },
                                `Acceso suspendido para ${row.enrollment_code}.`
                              )
                            }
                          >
                            Revocar acceso
                          </button>
                        )}
                        {row.status === "solicitada" && (
                          <button
                            type="button"
                            className="btn-danger btn-xs"
                            disabled={busyId === row.id}
                            onClick={() =>
                              handleAction(
                                row,
                                { status: "rechazada", accessGranted: false },
                                `Solicitud ${row.enrollment_code} rechazada.`
                              )
                            }
                          >
                            Rechazar
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No hay inscripciones virtuales registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
