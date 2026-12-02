import { useEffect, useMemo, useState } from "react";
import {
  fetchPublicPortalCatalog,
  getCourseImage,
  selfEnrollStudent,
} from "../services/publicPortalService";
import CycleScheduleBoard from "./schedules/CycleScheduleBoard";

export default function StudentCourseCatalogTab({
  studentId,
  existingEnrollments = [],
  onEnrolled,
}) {
  const [catalog, setCatalog] = useState({
    areas: [],
    courses: [],
    cycles: [],
    sections: [],
    schedules: [],
  });
  const [loading, setLoading] = useState(true);
  const [areaFilter, setAreaFilter] = useState("all");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [enrollingCourseId, setEnrollingCourseId] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    fetchPublicPortalCatalog()
      .then((data) => {
        setCatalog(data);
        setSelectedSectionId(data.sections[0]?.id || "");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filteredCourses = useMemo(() => {
    return catalog.courses.filter(
      (c) => areaFilter === "all" || c.area_id === areaFilter
    );
  }, [catalog.courses, areaFilter]);

  async function handleEnroll(course) {
    setError("");
    setFeedback("");
    const section =
      catalog.sections.find((s) => s.id === selectedSectionId) || null;
    const cycle =
      catalog.cycles.find((c) => c.id === section?.cycle_id) ||
      catalog.cycles[0] ||
      null;

    setEnrollingCourseId(course.id);
    try {
      const created = await selfEnrollStudent({
        studentId,
        program: course.name,
        section,
        cycle,
        notes: `Curso elegido: ${course.name}`,
      });
      setFeedback(
        `¡Inscripción registrada! Código de matrícula: ${created.enrollment_code} (${course.name}).`
      );
      if (onEnrolled) {
        await onEnrolled();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setEnrollingCourseId(null);
    }
  }

  if (loading) {
    return <div className="panel panel-state">Cargando catálogo de cursos...</div>;
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Inscribirme en cursos y secciones</h3>
          <p className="subtitle">
            Elige la sección/turno de tu preferencia y confirma tu preinscripción
            en cualquier curso disponible.
          </p>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-filters">
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
          >
            <option value="all">Todas las áreas</option>
            {catalog.areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={selectedSectionId}
            onChange={(e) => setSelectedSectionId(e.target.value)}
          >
            <option value="">Sin sección específica</option>
            {catalog.sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.name} · {sec.shift} ({sec.modality})
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {selectedSectionId && (
        <div className="panel schedule-preview-box" style={{ marginBottom: "1rem" }}>
          <strong style={{ display: "block", marginBottom: "0.45rem" }}>
            Horario semanal del ciclo / sección elegida
          </strong>
          <CycleScheduleBoard
            compact
            schedules={(catalog.schedules || []).filter(
              (s) => s.section_id === selectedSectionId
            )}
            emptyMessage="Esta sección aún no tiene bloques horarios registrados."
          />
        </div>
      )}

      <div className="cards-grid">
        {filteredCourses.map((course) => {
          const alreadySameProgram = existingEnrollments.some(
            (e) =>
              e.program === course.name &&
              !["retirado", "anulado"].includes(e.enrollment_status)
          );
          return (
            <article key={course.id} className="entity-card course-visual-card">
              <div className="course-cover-wrap">
                <img
                  src={getCourseImage(course)}
                  alt={course.name}
                  className="course-cover-img"
                  loading="lazy"
                />
                <span className="course-cover-badge">
                  {course.weekly_hours} h/sem
                </span>
              </div>
              <div className="entity-card-top">
                <div>
                  <div className="title-with-badge">
                    <span
                      className="area-dot"
                      style={{
                        backgroundColor:
                          course.academic_areas?.color_hex || "#3b82f6",
                      }}
                    />
                    <span className="pill">
                      {course.academic_areas?.name || "Área"}
                    </span>
                    <span className="chip">{course.weekly_hours} h/sem</span>
                  </div>
                  <h4>{course.name}</h4>
                  <p className="subtitle">
                    {course.description || "Curso disponible en la academia."}
                  </p>
                </div>
              </div>

              <div className="row-actions">
                <button
                  type="button"
                  className="btn-primary btn-xs"
                  disabled={enrollingCourseId === course.id}
                  onClick={() => handleEnroll(course)}
                >
                  {enrollingCourseId === course.id
                    ? "Inscribiendo..."
                    : alreadySameProgram
                    ? "Inscribirme en otra sección"
                    : "Inscribirme en este curso"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
