import { useMemo, useState } from "react";
import { COURSE_IMAGE_PRESETS } from "../../services/publicPortalService";
import {
  deleteAcademicArea,
  deleteAcademicCourse,
  saveAcademicArea,
  saveAcademicCourse,
} from "../../services/academicService";

const EMPTY_AREA = {
  id: null,
  code: "",
  name: "",
  description: "",
  color_hex: "#3b82f6",
  is_active: true,
};

const EMPTY_COURSE = {
  id: null,
  area_id: "",
  code: "",
  name: "",
  weekly_hours: 4,
  credits: 3,
  description: "",
  image_url: "/images/courses/math-course.svg",
  is_active: true,
};

export default function AreasCoursesTab({ areas, courses, onReload }) {
  const [areaFilter, setAreaFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [areaModal, setAreaModal] = useState(null);
  const [courseModal, setCourseModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      const matchArea = areaFilter === "all" || c.area_id === areaFilter;
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.academic_areas?.name || "").toLowerCase().includes(q);
      return matchArea && matchSearch;
    });
  }, [courses, areaFilter, search]);

  async function handleSaveArea(event) {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (!areaModal.code.trim() || !areaModal.name.trim()) {
      setError("El código y el nombre del área son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveAcademicArea(areaModal);
      setAreaModal(null);
      await onReload();
      setFeedback(`Área "${saved.name}" guardada correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteArea(area) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteAcademicArea(area.id);
      await onReload();
      setFeedback(`Área "${area.name}" eliminada.`);
    } catch (err) {
      setError(
        err.message.includes("foreign key")
          ? "No puedes eliminar un área que tiene cursos asociados."
          : err.message
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCourse(event) {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (
      !courseModal.area_id ||
      !courseModal.code.trim() ||
      !courseModal.name.trim()
    ) {
      setError("Área, código y nombre del curso son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveAcademicCourse(courseModal);
      setCourseModal(null);
      await onReload();
      setFeedback(`Curso "${saved.name}" guardado correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCourse(course) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteAcademicCourse(course.id);
      await onReload();
      setFeedback(`Curso "${course.name}" eliminado.`);
    } catch (err) {
      setError(
        err.message.includes("foreign key")
          ? "No puedes eliminar un curso que ya tiene clases programadas."
          : err.message
      );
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
            <h3>Áreas curriculares</h3>
            <p className="subtitle">
              Matemática, Comunicación, Ciencias, Humanidades y áreas complementarias.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={() => {
              setError("");
              setFeedback("");
              setAreaModal(EMPTY_AREA);
            }}
          >
            + Nueva área
          </button>
        </div>

        <div className="areas-grid">
          {areas.map((area) => {
            const count = courses.filter((c) => c.area_id === area.id).length;
            return (
              <article key={area.id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <div className="title-with-badge">
                      <span
                        className="area-dot"
                        style={{ backgroundColor: area.color_hex }}
                      />
                      <code>{area.code}</code>
                      <span className="pill">{count} cursos</span>
                    </div>
                    <h4>{area.name}</h4>
                    <p className="subtitle">
                      {area.description || "Sin descripción"}
                    </p>
                  </div>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() =>
                      setAreaModal({
                        ...area,
                        description: area.description || "",
                      })
                    }
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn-danger btn-xs"
                    disabled={saving}
                    onClick={() => handleDeleteArea(area)}
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Catálogo de cursos</h3>
            <p className="subtitle">
              Álgebra, Aritmética, Geometría, Física, Química y demás asignaturas de la academia.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={() => {
              setError("");
              setFeedback("");
              setCourseModal({
                ...EMPTY_COURSE,
                area_id: areas[0]?.id || "",
              });
            }}
          >
            + Nuevo curso
          </button>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <input
              type="search"
              placeholder="Buscar curso por nombre o código..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              aria-label="Filtrar por área"
            >
              <option value="all">Todas las áreas</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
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
                <th>Curso</th>
                <th>Área</th>
                <th>Horas / sem</th>
                <th>Créditos</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredCourses.map((course) => (
                <tr key={course.id}>
                  <td>
                    <code>{course.code}</code>
                  </td>
                  <td>
                    <strong>{course.name}</strong>
                    {course.description && (
                      <div className="cell-sub">{course.description}</div>
                    )}
                  </td>
                  <td>
                    <span className="title-with-badge">
                      <span
                        className="area-dot"
                        style={{
                          backgroundColor:
                            course.academic_areas?.color_hex || "#3b82f6",
                        }}
                      />
                      {course.academic_areas?.name || "—"}
                    </span>
                  </td>
                  <td>{course.weekly_hours} h</td>
                  <td>{course.credits}</td>
                  <td>
                    <span
                      className={`badge ${
                        course.is_active ? "badge-active" : "badge-inactive"
                      }`}
                    >
                      {course.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() =>
                          setCourseModal({
                            ...course,
                            description: course.description || "",
                          })
                        }
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        disabled={saving}
                        onClick={() => handleDeleteCourse(course)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredCourses.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    No hay cursos que coincidan con el filtro actual.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {areaModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>{areaModal.id ? "Editar área" : "Nueva área académica"}</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setAreaModal(null)}
              >
                Cerrar
              </button>
            </header>
            <form className="registration-form" onSubmit={handleSaveArea}>
              <div className="field-row">
                <div className="field">
                  <label>Código *</label>
                  <input
                    type="text"
                    placeholder="MAT"
                    value={areaModal.code}
                    onChange={(e) =>
                      setAreaModal((p) => ({ ...p, code: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Color distintivo</label>
                  <input
                    type="color"
                    value={areaModal.color_hex}
                    onChange={(e) =>
                      setAreaModal((p) => ({ ...p, color_hex: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label>Nombre del área *</label>
                <input
                  type="text"
                  placeholder="Matemática"
                  value={areaModal.name}
                  onChange={(e) =>
                    setAreaModal((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>
              <div className="field">
                <label>Imagen de portada (URL o predefinida)</label>
                <div className="field-row">
                  <select
                    value={courseModal.image_url || ""}
                    onChange={(e) =>
                      setCourseModal((p) => ({
                        ...p,
                        image_url: e.target.value,
                      }))
                    }
                  >
                    <option value="">Automática según área</option>
                    {COURSE_IMAGE_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="/images/courses/math-course.svg o https://..."
                    value={courseModal.image_url || ""}
                    onChange={(e) =>
                      setCourseModal((p) => ({
                        ...p,
                        image_url: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label>Descripción</label>
                <textarea
                  rows={2}
                  value={areaModal.description}
                  onChange={(e) =>
                    setAreaModal((p) => ({ ...p, description: e.target.value }))
                  }
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setAreaModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar área"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {courseModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>{courseModal.id ? "Editar curso" : "Nuevo curso"}</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setCourseModal(null)}
              >
                Cerrar
              </button>
            </header>
            <form className="registration-form" onSubmit={handleSaveCourse}>
              <div className="field">
                <label>Área académica *</label>
                <select
                  value={courseModal.area_id}
                  onChange={(e) =>
                    setCourseModal((p) => ({ ...p, area_id: e.target.value }))
                  }
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Código *</label>
                  <input
                    type="text"
                    placeholder="MAT-CAL"
                    value={courseModal.code}
                    onChange={(e) =>
                      setCourseModal((p) => ({ ...p, code: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Nombre del curso *</label>
                  <input
                    type="text"
                    placeholder="Cálculo Diferencial"
                    value={courseModal.name}
                    onChange={(e) =>
                      setCourseModal((p) => ({ ...p, name: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Horas semanales</label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    value={courseModal.weekly_hours}
                    onChange={(e) =>
                      setCourseModal((p) => ({
                        ...p,
                        weekly_hours: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Créditos</label>
                  <input
                    type="number"
                    min={0}
                    value={courseModal.credits}
                    onChange={(e) =>
                      setCourseModal((p) => ({ ...p, credits: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label>Imagen de portada (URL o predefinida)</label>
                <div className="field-row">
                  <select
                    value={courseModal.image_url || ""}
                    onChange={(e) =>
                      setCourseModal((p) => ({
                        ...p,
                        image_url: e.target.value,
                      }))
                    }
                  >
                    <option value="">Automática según área</option>
                    {COURSE_IMAGE_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="/images/courses/math-course.svg o https://..."
                    value={courseModal.image_url || ""}
                    onChange={(e) =>
                      setCourseModal((p) => ({
                        ...p,
                        image_url: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="field">
                <label>Descripción</label>
                <textarea
                  rows={2}
                  value={courseModal.description}
                  onChange={(e) =>
                    setCourseModal((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                />
              </div>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(courseModal.is_active)}
                  onChange={(e) =>
                    setCourseModal((p) => ({
                      ...p,
                      is_active: e.target.checked,
                    }))
                  }
                />
                <span>Curso activo para programación</span>
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCourseModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar curso"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
