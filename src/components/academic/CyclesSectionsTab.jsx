import { useMemo, useState } from "react";
import {
  CYCLE_STATUS_OPTIONS,
  CYCLE_TYPE_OPTIONS,
  MODALITY_OPTIONS,
  SECTION_STATUS_OPTIONS,
  SHIFT_OPTIONS,
  deleteAcademicCycle,
  deleteAcademicSection,
  saveAcademicCycle,
  saveAcademicSection,
} from "../../services/academicService";

const EMPTY_CYCLE = {
  id: null,
  academic_period_id: "",
  code: "",
  name: "",
  cycle_type: "semestral",
  start_date: "",
  end_date: "",
  status: "planificado",
  description: "",
  is_active: true,
};

const EMPTY_SECTION = {
  id: null,
  cycle_id: "",
  campus_id: "",
  classroom_id: "",
  code: "",
  name: "",
  shift: "mañana",
  modality: "presencial",
  max_capacity: 30,
  status: "abierta",
  notes: "",
};

export default function CyclesSectionsTab({
  cycles,
  sections,
  periods,
  campuses,
  classrooms,
  onReload,
}) {
  const [shiftFilter, setShiftFilter] = useState("all");
  const [modalityFilter, setModalityFilter] = useState("all");
  const [cycleFilter, setCycleFilter] = useState("all");

  const [cycleModal, setCycleModal] = useState(null);
  const [sectionModal, setSectionModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredSections = useMemo(() => {
    return sections.filter((s) => {
      const matchShift = shiftFilter === "all" || s.shift === shiftFilter;
      const matchModality =
        modalityFilter === "all" || s.modality === modalityFilter;
      const matchCycle = cycleFilter === "all" || s.cycle_id === cycleFilter;
      return matchShift && matchModality && matchCycle;
    });
  }, [sections, shiftFilter, modalityFilter, cycleFilter]);

  async function handleSaveCycle(event) {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (
      !cycleModal.code.trim() ||
      !cycleModal.name.trim() ||
      !cycleModal.start_date ||
      !cycleModal.end_date
    ) {
      setError("Código, nombre y fechas del ciclo son obligatorios.");
      return;
    }
    if (cycleModal.end_date < cycleModal.start_date) {
      setError("La fecha de fin no puede ser anterior a la de inicio.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveAcademicCycle(cycleModal);
      setCycleModal(null);
      await onReload();
      setFeedback(`Ciclo "${saved.name}" guardado correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCycle(cycle) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteAcademicCycle(cycle.id);
      await onReload();
      setFeedback(`Ciclo "${cycle.name}" eliminado.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSection(event) {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (
      !sectionModal.cycle_id ||
      !sectionModal.code.trim() ||
      !sectionModal.name.trim()
    ) {
      setError("Ciclo, código y nombre de la sección son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveAcademicSection(sectionModal);
      setSectionModal(null);
      await onReload();
      setFeedback(`Sección "${saved.name}" guardada correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSection(section) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteAcademicSection(section.id);
      await onReload();
      setFeedback(`Sección "${section.name}" eliminada.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Ciclos académicos</h3>
            <p className="subtitle">
              Ciclos anuales, semestrales, intensivos, verano o repaso vinculados a los periodos.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={() => {
              setError("");
              setFeedback("");
              setCycleModal({
                ...EMPTY_CYCLE,
                academic_period_id:
                  periods.find((p) => p.is_current)?.id || periods[0]?.id || "",
              });
            }}
          >
            + Nuevo ciclo
          </button>
        </div>

        <div className="cards-grid">
          {cycles.map((cycle) => (
            <article key={cycle.id} className="entity-card">
              <div className="entity-card-top">
                <div>
                  <div className="title-with-badge">
                    <code>{cycle.code}</code>
                    <span className="pill">
                      {CYCLE_TYPE_OPTIONS.find(
                        (t) => t.value === cycle.cycle_type
                      )?.label || cycle.cycle_type}
                    </span>
                  </div>
                  <h4>{cycle.name}</h4>
                  <p className="subtitle">
                    {cycle.start_date} → {cycle.end_date}
                    {cycle.academic_periods
                      ? ` · Periodo ${cycle.academic_periods.code}`
                      : ""}
                  </p>
                </div>
                <span
                  className={`badge ${
                    cycle.status === "en_curso"
                      ? "badge-active"
                      : cycle.status === "finalizado"
                      ? "badge-inactive"
                      : "badge-planned"
                  }`}
                >
                  {CYCLE_STATUS_OPTIONS.find((s) => s.value === cycle.status)
                    ?.label || cycle.status}
                </span>
              </div>
              {cycle.description && (
                <p className="subtitle">{cycle.description}</p>
              )}
              <div className="row-actions">
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  onClick={() =>
                    setCycleModal({
                      ...cycle,
                      academic_period_id: cycle.academic_period_id || "",
                      description: cycle.description || "",
                    })
                  }
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="btn-danger btn-xs"
                  disabled={saving}
                  onClick={() => handleDeleteCycle(cycle)}
                >
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Secciones, turnos y modalidades</h3>
            <p className="subtitle">
              Organiza secciones por turno (mañana, tarde, noche) y modalidad (presencial, virtual).
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={() => {
              setError("");
              setFeedback("");
              setSectionModal({
                ...EMPTY_SECTION,
                cycle_id: cycles[0]?.id || "",
                campus_id: campuses[0]?.id || "",
                classroom_id: classrooms[0]?.id || "",
              });
            }}
          >
            + Nueva sección
          </button>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <select
              value={cycleFilter}
              onChange={(e) => setCycleFilter(e.target.value)}
            >
              <option value="all">Todos los ciclos</option>
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
            >
              <option value="all">Todos los turnos</option>
              {SHIFT_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  Turno {s.label} ({s.hoursHint})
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
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sección</th>
                <th>Ciclo</th>
                <th>Turno</th>
                <th>Modalidad</th>
                <th>Sede / Aula</th>
                <th>Aforo</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredSections.map((sec) => (
                <tr key={sec.id}>
                  <td>
                    <strong>{sec.name}</strong>
                    <div className="cell-sub">
                      <code>{sec.code}</code>
                    </div>
                  </td>
                  <td>{sec.academic_cycles?.name || "—"}</td>
                  <td>
                    <span className="pill">
                      {SHIFT_OPTIONS.find((s) => s.value === sec.shift)
                        ?.label || sec.shift}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        sec.modality === "virtual"
                          ? "badge-planned"
                          : "badge-current"
                      }`}
                    >
                      {MODALITY_OPTIONS.find((m) => m.value === sec.modality)
                        ?.label || sec.modality}
                    </span>
                  </td>
                  <td>
                    <div>{sec.campuses?.name || "Sin sede"}</div>
                    <div className="cell-sub">
                      {sec.classrooms
                        ? `${sec.classrooms.code} · ${sec.classrooms.name}`
                        : "Sin aula fija"}
                    </div>
                  </td>
                  <td>{sec.max_capacity} cupos</td>
                  <td>
                    <span
                      className={`badge ${
                        sec.status === "cerrada"
                          ? "badge-inactive"
                          : "badge-active"
                      }`}
                    >
                      {SECTION_STATUS_OPTIONS.find(
                        (s) => s.value === sec.status
                      )?.label || sec.status}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() =>
                          setSectionModal({
                            ...sec,
                            campus_id: sec.campus_id || "",
                            classroom_id: sec.classroom_id || "",
                            notes: sec.notes || "",
                          })
                        }
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        disabled={saving}
                        onClick={() => handleDeleteSection(sec)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredSections.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty-cell">
                    No hay secciones registradas con los filtros actuales.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {cycleModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {cycleModal.id
                  ? "Editar ciclo académico"
                  : "Nuevo ciclo académico"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setCycleModal(null)}
              >
                Cerrar
              </button>
            </header>
            <form className="registration-form" onSubmit={handleSaveCycle}>
              <div className="field-row">
                <div className="field">
                  <label>Código *</label>
                  <input
                    type="text"
                    placeholder="CICLO-2027-ANUAL"
                    value={cycleModal.code}
                    onChange={(e) =>
                      setCycleModal((p) => ({ ...p, code: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Tipo de ciclo</label>
                  <select
                    value={cycleModal.cycle_type}
                    onChange={(e) =>
                      setCycleModal((p) => ({
                        ...p,
                        cycle_type: e.target.value,
                      }))
                    }
                  >
                    {CYCLE_TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Nombre del ciclo *</label>
                <input
                  type="text"
                  placeholder="Ciclo Anual 2027"
                  value={cycleModal.name}
                  onChange={(e) =>
                    setCycleModal((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Periodo académico asociado</label>
                  <select
                    value={cycleModal.academic_period_id}
                    onChange={(e) =>
                      setCycleModal((p) => ({
                        ...p,
                        academic_period_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin periodo</option>
                    {periods.map((period) => (
                      <option key={period.id} value={period.id}>
                        {period.code} · {period.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Estado</label>
                  <select
                    value={cycleModal.status}
                    onChange={(e) =>
                      setCycleModal((p) => ({ ...p, status: e.target.value }))
                    }
                  >
                    {CYCLE_STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Fecha inicio *</label>
                  <input
                    type="date"
                    value={cycleModal.start_date}
                    onChange={(e) =>
                      setCycleModal((p) => ({
                        ...p,
                        start_date: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Fecha fin *</label>
                  <input
                    type="date"
                    value={cycleModal.end_date}
                    onChange={(e) =>
                      setCycleModal((p) => ({ ...p, end_date: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label>Descripción</label>
                <textarea
                  rows={2}
                  value={cycleModal.description}
                  onChange={(e) =>
                    setCycleModal((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCycleModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar ciclo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {sectionModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>{sectionModal.id ? "Editar sección" : "Nueva sección"}</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setSectionModal(null)}
              >
                Cerrar
              </button>
            </header>
            <form className="registration-form" onSubmit={handleSaveSection}>
              <div className="field">
                <label>Ciclo académico *</label>
                <select
                  value={sectionModal.cycle_id}
                  onChange={(e) =>
                    setSectionModal((p) => ({ ...p, cycle_id: e.target.value }))
                  }
                >
                  {cycles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Código *</label>
                  <input
                    type="text"
                    placeholder="SEC-M2"
                    value={sectionModal.code}
                    onChange={(e) =>
                      setSectionModal((p) => ({ ...p, code: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Nombre *</label>
                  <input
                    type="text"
                    placeholder="Sección Mañana C"
                    value={sectionModal.name}
                    onChange={(e) =>
                      setSectionModal((p) => ({ ...p, name: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Turno *</label>
                  <select
                    value={sectionModal.shift}
                    onChange={(e) =>
                      setSectionModal((p) => ({ ...p, shift: e.target.value }))
                    }
                  >
                    {SHIFT_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label} ({s.hoursHint})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Modalidad *</label>
                  <select
                    value={sectionModal.modality}
                    onChange={(e) =>
                      setSectionModal((p) => ({
                        ...p,
                        modality: e.target.value,
                      }))
                    }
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
                  <label>Sede</label>
                  <select
                    value={sectionModal.campus_id}
                    onChange={(e) =>
                      setSectionModal((p) => ({
                        ...p,
                        campus_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin sede</option>
                    {campuses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Aula base</label>
                  <select
                    value={sectionModal.classroom_id}
                    onChange={(e) =>
                      setSectionModal((p) => ({
                        ...p,
                        classroom_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin aula fija</option>
                    {classrooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} · {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Capacidad máxima</label>
                  <input
                    type="number"
                    min={1}
                    value={sectionModal.max_capacity}
                    onChange={(e) =>
                      setSectionModal((p) => ({
                        ...p,
                        max_capacity: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Estado</label>
                  <select
                    value={sectionModal.status}
                    onChange={(e) =>
                      setSectionModal((p) => ({ ...p, status: e.target.value }))
                    }
                  >
                    {SECTION_STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSectionModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar sección"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
