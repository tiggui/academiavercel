import { useCallback, useEffect, useMemo, useState } from "react";
import { MODALITY_OPTIONS } from "../../services/academicService";
import { PROGRAM_OPTIONS } from "../../services/studentAuth";
import {
  CHANGE_TYPE_LABELS,
  ENROLLMENT_STATUS_OPTIONS,
  TUITION_STATUS_OPTIONS,
  computeSectionOccupancy,
  deleteModuleEnrollment,
  fetchEnrollmentsModuleBundle,
  saveModuleEnrollment,
} from "../../services/enrollmentService";

const STATUS_BADGE = {
  preinscrito: "badge-planned",
  matriculado: "badge-active",
  en_curso: "badge-active",
  completado: "badge-current",
  retirado: "badge-inactive",
  anulado: "badge-suspended",
};

export default function EnrollmentsModuleView() {
  const [subTab, setSubTab] = useState("enrollments");
  const [bundle, setBundle] = useState({
    enrollments: [],
    history: [],
    students: [],
    cycles: [],
    sections: [],
    campuses: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [search, setSearch] = useState("");
  const [cycleFilter, setCycleFilter] = useState("all");
  const [modalityFilter, setModalityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [historyFilterEnrollmentId, setHistoryFilterEnrollmentId] =
    useState("all");

  const [modalForm, setModalForm] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchEnrollmentsModuleBundle();
      setBundle(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const occupancyBySection = useMemo(
    () => computeSectionOccupancy(bundle.enrollments),
    [bundle.enrollments]
  );

  const metrics = useMemo(() => {
    const activeCount = bundle.enrollments.filter((e) =>
      ["matriculado", "en_curso"].includes(e.enrollment_status)
    ).length;
    const preCount = bundle.enrollments.filter(
      (e) => e.enrollment_status === "preinscrito"
    ).length;

    return {
      total: bundle.enrollments.length,
      activeCount,
      preCount,
      historyCount: bundle.history.length,
    };
  }, [bundle]);

  const filteredEnrollments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.enrollments.filter((item) => {
      const matchSearch =
        !q ||
        (item.enrollment_code || "").toLowerCase().includes(q) ||
        (item.students?.full_name || "").toLowerCase().includes(q) ||
        (item.students?.student_code || "").toLowerCase().includes(q) ||
        (item.students?.email || "").toLowerCase().includes(q);
      const matchCycle =
        cycleFilter === "all" || item.cycle_id === cycleFilter;
      const matchModality =
        modalityFilter === "all" || item.modality === modalityFilter;
      const matchStatus =
        statusFilter === "all" || item.enrollment_status === statusFilter;
      return matchSearch && matchCycle && matchModality && matchStatus;
    });
  }, [bundle.enrollments, search, cycleFilter, modalityFilter, statusFilter]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.history.filter((entry) => {
      const matchEnrollment =
        historyFilterEnrollmentId === "all" ||
        entry.enrollment_id === historyFilterEnrollmentId;
      const matchSearch =
        !q ||
        (entry.student_enrollments?.enrollment_code || "")
          .toLowerCase()
          .includes(q) ||
        (entry.students?.full_name || "").toLowerCase().includes(q) ||
        (entry.reason || "").toLowerCase().includes(q);
      return matchEnrollment && matchSearch;
    });
  }, [bundle.history, historyFilterEnrollmentId, search]);

  const availableSectionsForModal = useMemo(() => {
    if (!modalForm) return [];
    return bundle.sections.filter((sec) => {
      const matchCycle = !modalForm.cycle_id || sec.cycle_id === modalForm.cycle_id;
      const matchModality =
        !modalForm.modality || sec.modality === modalForm.modality;
      return matchCycle && matchModality;
    });
  }, [bundle.sections, modalForm]);

  function openNewEnrollmentModal() {
    const defaultCycle =
      bundle.cycles.find((c) => c.status === "en_curso") || bundle.cycles[0];
    const defaultStudent = bundle.students[0];
    const defaultModality = "presencial";
    const matchingSections = bundle.sections.filter(
      (s) =>
        (!defaultCycle || s.cycle_id === defaultCycle.id) &&
        s.modality === defaultModality
    );

    setError("");
    setFeedback("");
    setModalForm({
      id: null,
      enrollment_code: "",
      student_id: defaultStudent?.id || "",
      cycle_id: defaultCycle?.id || "",
      modality: defaultModality,
      section_id: matchingSections[0]?.id || "",
      campus_id:
        matchingSections[0]?.campus_id || defaultStudent?.campus_id || "",
      program: defaultStudent?.program || PROGRAM_OPTIONS[0],
      enrollment_date: new Date().toISOString().slice(0, 10),
      enrollment_status: "matriculado",
      tuition_status: "pendiente",
      notes: "",
      change_reason: "Inscripción de estudiante",
    });
  }

  function openEditModal(item) {
    setError("");
    setFeedback("");
    setModalForm({
      id: item.id,
      enrollment_code: item.enrollment_code || "",
      student_id: item.student_id,
      cycle_id: item.cycle_id || "",
      modality:
        item.modality === "virtual" ? "virtual" : "presencial",
      section_id: item.section_id || "",
      campus_id: item.campus_id || "",
      program: item.program || PROGRAM_OPTIONS[0],
      enrollment_date: item.enrollment_date || "",
      enrollment_status: item.enrollment_status,
      tuition_status: item.tuition_status,
      notes: item.notes || "",
      change_reason: "",
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalForm.student_id) {
      setError("Selecciona un estudiante para realizar la matrícula.");
      return;
    }
    if (!modalForm.cycle_id) {
      setError("Selecciona un ciclo académico.");
      return;
    }
    if (!modalForm.section_id) {
      setError("Asigna una sección para completar la matrícula.");
      return;
    }

    const chosenSection = bundle.sections.find(
      (s) => s.id === modalForm.section_id
    );
    const currentOccupied = occupancyBySection[modalForm.section_id] || 0;
    const isKeepingSameSection =
      modalForm.id &&
      bundle.enrollments.find((e) => e.id === modalForm.id)?.section_id ===
        modalForm.section_id;

    if (
      chosenSection &&
      !isKeepingSameSection &&
      !["retirado", "anulado"].includes(modalForm.enrollment_status) &&
      currentOccupied >= chosenSection.max_capacity
    ) {
      setError(
        `La sección "${chosenSection.name}" alcanzó su aforo máximo (${chosenSection.max_capacity} cupos).`
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await saveModuleEnrollment(modalForm, {
        cycles: bundle.cycles,
        sections: bundle.sections,
      });
      setModalForm(null);
      await loadAll();
      setFeedback(
        `Matrícula ${saved.enrollment_code} guardada correctamente.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteModuleEnrollment(item.id);
      await loadAll();
      setFeedback(`Matrícula ${item.enrollment_code || ""} eliminada.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Total matrículas</span>
          <strong className="kpi-value">{metrics.total}</strong>
          <span className="kpi-meta">Códigos MAT generados</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Matrículas activas</span>
          <strong className="kpi-value">{metrics.activeCount}</strong>
          <span className="kpi-meta">Matriculados y en curso</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Preinscritos</span>
          <strong className="kpi-value">{metrics.preCount}</strong>
          <span className="kpi-meta">Pendientes de confirmación</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Cambios auditados</span>
          <strong className="kpi-value">{metrics.historyCount}</strong>
          <span className="kpi-meta">Registros en historial</span>
        </article>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${
            subTab === "enrollments" ? "is-active" : ""
          }`}
          onClick={() => setSubTab("enrollments")}
        >
          Inscripciones y matrículas ({bundle.enrollments.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "history" ? "is-active" : ""}`}
          onClick={() => {
            setHistoryFilterEnrollmentId("all");
            setSubTab("history");
          }}
        >
          Historial de cambios ({bundle.history.length})
        </button>
      </div>

      {loading ? (
        <div className="panel panel-state">Cargando módulo de matrículas...</div>
      ) : subTab === "enrollments" ? (
        <section className="panel">
          <div className="toolbar">
            <div className="toolbar-filters">
              <input
                type="search"
                placeholder="Buscar por código MAT, estudiante o código EST..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                value={cycleFilter}
                onChange={(e) => setCycleFilter(e.target.value)}
              >
                <option value="all">Todos los ciclos</option>
                {bundle.cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={modalityFilter}
                onChange={(e) => setModalityFilter(e.target.value)}
              >
                <option value="all">Todas las modalidades</option>
                {MODALITY_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Todos los estados</option>
                {ENROLLMENT_STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn-primary btn-compact"
              disabled={bundle.students.length === 0}
              onClick={openNewEnrollmentModal}
            >
              + Inscribir estudiante
            </button>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Código matrícula</th>
                  <th>Estudiante</th>
                  <th>Ciclo / Programa</th>
                  <th>Modalidad / Sección</th>
                  <th>Estado matrícula</th>
                  <th>Pago</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredEnrollments.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <code>{item.enrollment_code || "MAT-PEND"}</code>
                      <div className="cell-sub">{item.enrollment_date}</div>
                    </td>
                    <td>
                      <strong>
                        {item.students?.full_name || "Sin nombre"}
                      </strong>
                      <div className="cell-sub">
                        {item.students?.student_code
                          ? `${item.students.student_code} · `
                          : ""}
                        {item.students?.email}
                      </div>
                    </td>
                    <td>
                      <strong>
                        {item.academic_cycles?.name || "Ciclo sin asignar"}
                      </strong>
                      <div className="cell-sub">{item.program}</div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.modality === "virtual"
                            ? "badge-planned"
                            : "badge-current"
                        }`}
                      >
                        {item.modality}
                      </span>
                      <div className="cell-sub">
                        {item.academic_sections
                          ? `${item.academic_sections.name} (${item.academic_sections.shift})`
                          : "Sin sección asignada"}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          STATUS_BADGE[item.enrollment_status] ||
                          "badge-planned"
                        }`}
                      >
                        {ENROLLMENT_STATUS_OPTIONS.find(
                          (o) => o.value === item.enrollment_status
                        )?.label || item.enrollment_status}
                      </span>
                    </td>
                    <td>
                      <span className="pill">
                        {TUITION_STATUS_OPTIONS.find(
                          (o) => o.value === item.tuition_status
                        )?.label || item.tuition_status}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-secondary btn-xs"
                          onClick={() => openEditModal(item)}
                        >
                          Gestionar
                        </button>
                        <button
                          type="button"
                          className="btn-secondary btn-xs"
                          onClick={() => {
                            setHistoryFilterEnrollmentId(item.id);
                            setSubTab("history");
                          }}
                        >
                          Historial
                        </button>
                        <button
                          type="button"
                          className="btn-danger btn-xs"
                          disabled={saving}
                          onClick={() => handleDelete(item)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredEnrollments.length === 0 && (
                  <tr>
                    <td colSpan={7} className="empty-cell">
                      No hay matrículas registradas con los filtros actuales.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Historial de cambios de matrícula</h3>
              <p className="subtitle">
                Auditoría automática de inscripciones, cambios de estado, sección y modalidad.
              </p>
            </div>
            {historyFilterEnrollmentId !== "all" && (
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setHistoryFilterEnrollmentId("all")}
              >
                Ver todo el historial
              </button>
            )}
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Matrícula / Estudiante</th>
                  <th>Tipo de cambio</th>
                  <th>Detalle del cambio</th>
                  <th>Motivo</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((entry) => (
                  <tr key={entry.id}>
                    <td>{new Date(entry.changed_at).toLocaleString("es-CO")}</td>
                    <td>
                      <code>
                        {entry.student_enrollments?.enrollment_code || "—"}
                      </code>
                      <div className="cell-sub">
                        {entry.students?.full_name || "Estudiante"}
                      </div>
                    </td>
                    <td>
                      <span className="pill">
                        {CHANGE_TYPE_LABELS[entry.change_type] ||
                          entry.change_type}
                      </span>
                    </td>
                    <td>
                      {entry.previous_status !== entry.new_status && (
                        <div>
                          Estado: {entry.previous_status || "—"} →{" "}
                          <strong>{entry.new_status}</strong>
                        </div>
                      )}
                      {entry.previous_section_id !== entry.new_section_id && (
                        <div>
                          Sección: {entry.previous_section?.name || "—"} →{" "}
                          <strong>{entry.new_section?.name || "—"}</strong>
                        </div>
                      )}
                      {entry.previous_modality !== entry.new_modality && (
                        <div>
                          Modalidad: {entry.previous_modality || "—"} →{" "}
                          <strong>{entry.new_modality}</strong>
                        </div>
                      )}
                    </td>
                    <td>{entry.reason || "—"}</td>
                  </tr>
                ))}
                {filteredHistory.length === 0 && (
                  <tr>
                    <td colSpan={5} className="empty-cell">
                      No hay movimientos registrados en el historial.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modalForm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <div>
                <h3>
                  {modalForm.id
                    ? `Gestionar matrícula ${modalForm.enrollment_code}`
                    : "Inscribir estudiante en ciclo"}
                </h3>
                <p className="subtitle">
                  {modalForm.id
                    ? "Cada cambio de estado, sección o modalidad queda registrado en el historial."
                    : "El código único de matrícula (MAT-AAAA-####) se genera automáticamente al guardar."}
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalForm(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Estudiante *</label>
                  <select
                    disabled={Boolean(modalForm.id)}
                    value={modalForm.student_id}
                    onChange={(e) => {
                      const st = bundle.students.find(
                        (s) => s.id === e.target.value
                      );
                      setModalForm((p) => ({
                        ...p,
                        student_id: e.target.value,
                        program: st?.program || p.program,
                      }));
                    }}
                  >
                    {bundle.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student_code ? `${s.student_code} · ` : ""}
                        {s.full_name} ({s.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Código de matrícula</label>
                  <input
                    type="text"
                    disabled
                    value={
                      modalForm.enrollment_code ||
                      "Generación automática (MAT-...)"
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Ciclo académico *</label>
                  <select
                    value={modalForm.cycle_id}
                    onChange={(e) => {
                      const nextCycleId = e.target.value;
                      const matching = bundle.sections.filter(
                        (s) =>
                          s.cycle_id === nextCycleId &&
                          s.modality === modalForm.modality
                      );
                      setModalForm((p) => ({
                        ...p,
                        cycle_id: nextCycleId,
                        section_id: matching[0]?.id || "",
                      }));
                    }}
                  >
                    {bundle.cycles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Modalidad *</label>
                  <select
                    value={modalForm.modality}
                    onChange={(e) => {
                      const nextModality = e.target.value;
                      const matching = bundle.sections.filter(
                        (s) =>
                          (!modalForm.cycle_id ||
                            s.cycle_id === modalForm.cycle_id) &&
                          s.modality === nextModality
                      );
                      setModalForm((p) => ({
                        ...p,
                        modality: nextModality,
                        section_id: matching[0]?.id || "",
                      }));
                    }}
                  >
                    {MODALITY_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Sección asignada *</label>
                  <select
                    value={modalForm.section_id}
                    onChange={(e) =>
                      setModalForm((p) => ({
                        ...p,
                        section_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Selecciona una sección</option>
                    {availableSectionsForModal.map((sec) => {
                      const occupied = occupancyBySection[sec.id] || 0;
                      return (
                        <option key={sec.id} value={sec.id}>
                          {sec.name} · Turno {sec.shift} ({occupied}/
                          {sec.max_capacity} cupos)
                        </option>
                      );
                    })}
                  </select>
                  {availableSectionsForModal.length === 0 && (
                    <span className="field-error">
                      No hay secciones en este ciclo para modalidad{" "}
                      {modalForm.modality}. Crea una en Módulo 4.
                    </span>
                  )}
                </div>

                <div className="field">
                  <label>Programa</label>
                  <select
                    value={modalForm.program}
                    onChange={(e) =>
                      setModalForm((p) => ({ ...p, program: e.target.value }))
                    }
                  >
                    {PROGRAM_OPTIONS.map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Estado de matrícula *</label>
                  <select
                    value={modalForm.enrollment_status}
                    onChange={(e) =>
                      setModalForm((p) => ({
                        ...p,
                        enrollment_status: e.target.value,
                      }))
                    }
                  >
                    {ENROLLMENT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Estado de pago</label>
                  <select
                    value={modalForm.tuition_status}
                    onChange={(e) =>
                      setModalForm((p) => ({
                        ...p,
                        tuition_status: e.target.value,
                      }))
                    }
                  >
                    {TUITION_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Fecha de matrícula</label>
                  <input
                    type="date"
                    value={modalForm.enrollment_date}
                    onChange={(e) =>
                      setModalForm((p) => ({
                        ...p,
                        enrollment_date: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Motivo del registro / cambio</label>
                  <input
                    type="text"
                    placeholder="Ej. Cambio de turno por disponibilidad"
                    value={modalForm.change_reason}
                    onChange={(e) =>
                      setModalForm((p) => ({
                        ...p,
                        change_reason: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Observaciones</label>
                <textarea
                  rows={2}
                  value={modalForm.notes}
                  onChange={(e) =>
                    setModalForm((p) => ({ ...p, notes: e.target.value }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalForm(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar matrícula"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
