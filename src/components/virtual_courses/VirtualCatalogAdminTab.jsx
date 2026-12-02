import { useMemo, useState } from "react";
import {
  VIRTUAL_LEVEL_OPTIONS,
  toggleVirtualCoursePublish,
} from "../../services/virtualCoursesService";

export default function VirtualCatalogAdminTab({
  courses,
  units,
  lessons,
  enrollments,
  canEditCourses,
  onReload,
  onSelectCourseToManage,
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [previewCourse, setPreviewCourse] = useState(null);

  const categories = useMemo(
    () => [...new Set(courses.map((c) => c.category).filter(Boolean))],
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      const matchSearch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.short_description || "").toLowerCase().includes(q);
      const matchCat =
        categoryFilter === "all" || c.category === categoryFilter;
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "published" && c.is_published) ||
        (statusFilter === "draft" && !c.is_published);
      return matchSearch && matchCat && matchStatus;
    });
  }, [courses, search, categoryFilter, statusFilter]);

  async function handleTogglePublish(course) {
    setBusyId(course.id);
    setError("");
    try {
      await toggleVirtualCoursePublish(course.id, !course.is_published);
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="admin-stack">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Catálogo virtual de cursos</h3>
            <p className="subtitle">
              Publica y explora la oferta de cursos virtuales visibles para el
              portal estudiantil y la página de inicio.
            </p>
          </div>
          {canEditCourses && (
            <button
              type="button"
              className="btn-primary btn-compact"
              onClick={() => onSelectCourseToManage?.("")}
            >
              + Nuevo curso virtual
            </button>
          )}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="toolbar">
          <div className="toolbar-filters">
            <input
              type="search"
              placeholder="Buscar por código, título o descripción..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">Todas las categorías</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Todos los estados</option>
              <option value="published">Publicados</option>
              <option value="draft">Borradores</option>
            </select>
          </div>
        </div>

        <div className="cards-grid">
          {filteredCourses.map((course) => {
            const courseUnits = units.filter((u) => u.course_id === course.id);
            const courseLessons = lessons.filter(
              (l) => l.course_id === course.id
            );
            const activeStudents = enrollments.filter(
              (e) => e.course_id === course.id && e.access_granted
            ).length;
            const levelLabel =
              VIRTUAL_LEVEL_OPTIONS.find((l) => l.value === course.level)
                ?.label || course.level;

            return (
              <article key={course.id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <div className="title-with-badge">
                      <span
                        className="area-dot"
                        style={{
                          backgroundColor: course.cover_color || "#2563eb",
                        }}
                      />
                      <span className="pill">{course.code}</span>
                      <span
                        className={`badge ${
                          course.is_published ? "badge-active" : "badge-pending"
                        }`}
                      >
                        {course.is_published ? "Publicado" : "Borrador"}
                      </span>
                      {course.is_free ? (
                        <span className="badge badge-active">Gratuito</span>
                      ) : (
                        <span className="chip">
                          {course.currency} {Number(course.price).toFixed(2)}
                        </span>
                      )}
                    </div>
                    <h4>{course.title}</h4>
                    <p className="subtitle">
                      {course.category} · Nivel {levelLabel} ·{" "}
                      {course.estimated_hours} h
                      {course.teachers?.full_name
                        ? ` · Docente: ${course.teachers.full_name}`
                        : ""}
                    </p>
                  </div>
                </div>

                <p className="subtitle" style={{ marginTop: 0 }}>
                  {course.short_description ||
                    "Sin descripción corta registrada."}
                </p>

                <div className="meta-row">
                  <span>{courseUnits.length} unidades</span>
                  <span>{courseLessons.length} lecciones</span>
                  <span>{activeStudents} inscritos con acceso</span>
                </div>

                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() => setPreviewCourse(course)}
                  >
                    Ver temario
                  </button>
                  {canEditCourses && (
                    <>
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        disabled={busyId === course.id}
                        onClick={() => handleTogglePublish(course)}
                      >
                        {course.is_published ? "Ocultar" : "Publicar"}
                      </button>
                      <button
                        type="button"
                        className="btn-primary btn-xs"
                        onClick={() => onSelectCourseToManage?.(course.id)}
                      >
                        Editar contenido
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
          {filteredCourses.length === 0 && (
            <p className="subtitle">
              No se encontraron cursos virtuales con ese filtro.
            </p>
          )}
        </div>
      </div>

      {previewCourse && (
        <div
          className="modal-backdrop"
          onClick={() => setPreviewCourse(null)}
        >
          <div
            className="modal-card modal-card-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">{previewCourse.code}</span>
                <h3>{previewCourse.title}</h3>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setPreviewCourse(null)}
              >
                Cerrar
              </button>
            </div>
            <p className="subtitle">{previewCourse.short_description}</p>
            {previewCourse.syllabus_summary && (
              <div className="panel" style={{ marginBottom: "0.75rem" }}>
                <strong>Resumen del sílabo</strong>
                <p className="subtitle" style={{ marginBottom: 0 }}>
                  {previewCourse.syllabus_summary}
                </p>
              </div>
            )}
            <div className="admin-stack">
              {units
                .filter((u) => u.course_id === previewCourse.id)
                .map((unit) => {
                  const uLessons = lessons.filter((l) => l.unit_id === unit.id);
                  return (
                    <div key={unit.id} className="entity-card">
                      <strong>
                        Unidad {unit.unit_order}: {unit.title}
                      </strong>
                      {unit.description && (
                        <p className="subtitle">{unit.description}</p>
                      )}
                      <ul className="plain-list" style={{ marginTop: "0.5rem" }}>
                        {uLessons.map((l) => (
                          <li key={l.id}>
                            <span>
                              {l.lesson_order}. {l.title}
                            </span>
                            <span className="chip">{l.lesson_type}</span>
                          </li>
                        ))}
                        {uLessons.length === 0 && (
                          <li className="subtitle">Sin lecciones aún</li>
                        )}
                      </ul>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
