import { useEffect, useMemo, useState } from "react";
import { COURSE_IMAGE_PRESETS } from "../../services/publicPortalService";
import {
  VIRTUAL_LESSON_TYPE_OPTIONS,
  VIRTUAL_LEVEL_OPTIONS,
  deleteVirtualCourse,
  deleteVirtualLesson,
  deleteVirtualUnit,
  saveVirtualCourse,
  saveVirtualLesson,
  saveVirtualUnit,
  uploadLmsFile,
} from "../../services/virtualCoursesService";

const EMPTY_COURSE_FORM = {
  id: "",
  code: "",
  title: "",
  category: "Matemática",
  level: "basico",
  shortDescription: "",
  syllabusSummary: "",
  coverColor: "#2563eb",
  imageUrl: "/images/courses/math-course.svg",
  teacherId: "",
  price: "120",
  currency: "PEN",
  isFree: false,
  estimatedHours: "20",
  minPassingScore: "11",
  minCompletionPct: "80",
  isPublished: true,
  isFeatured: false,
};

const EMPTY_LESSON_FORM = {
  id: "",
  unitId: "",
  lessonOrder: "1",
  title: "",
  lessonType: "video",
  description: "",
  videoUrl: "",
  pdfUrl: "",
  pdfName: "",
  contentBody: "",
  durationMinutes: "20",
  isPreview: false,
  isPublished: true,
  dueDate: "",
  maxScore: "20",
  questions: [
    { prompt: "", options: ["", "", "", ""], correctIndex: 0 },
  ],
};

export default function VirtualCourseBuilderTab({
  courses,
  units,
  lessons,
  answerKeys,
  teachers,
  currentUserId,
  initialSelectedCourseId = "",
  onReload,
}) {
  const [selectedCourseId, setSelectedCourseId] = useState(
    initialSelectedCourseId || courses[0]?.id || ""
  );
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE_FORM);
  const [editingCourse, setEditingCourse] = useState(false);

  const [unitForm, setUnitForm] = useState({
    id: "",
    unitOrder: "1",
    title: "",
    description: "",
    isPublished: true,
  });
  const [lessonForm, setLessonForm] = useState(EMPTY_LESSON_FORM);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialSelectedCourseId) {
      setSelectedCourseId(initialSelectedCourseId);
    } else if (!selectedCourseId && courses[0]?.id) {
      setSelectedCourseId(courses[0].id);
    }
  }, [initialSelectedCourseId, courses, selectedCourseId]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  const courseUnits = useMemo(
    () =>
      units
        .filter((u) => u.course_id === selectedCourseId)
        .sort((a, b) => a.unit_order - b.unit_order),
    [units, selectedCourseId]
  );

  function loadCourseIntoForm(course) {
    if (!course) {
      setCourseForm(EMPTY_COURSE_FORM);
      setEditingCourse(true);
      return;
    }
    setCourseForm({
      id: course.id,
      code: course.code || "",
      title: course.title || "",
      category: course.category || "Matemática",
      level: course.level || "basico",
      shortDescription: course.short_description || "",
      syllabusSummary: course.syllabus_summary || "",
      coverColor: course.cover_color || "#2563eb",
      imageUrl: course.image_url || "",
      teacherId: course.teacher_id || "",
      price: String(course.price ?? 0),
      currency: course.currency || "PEN",
      isFree: Boolean(course.is_free),
      estimatedHours: String(course.estimated_hours ?? 12),
      minPassingScore: String(course.min_passing_score ?? 11),
      minCompletionPct: String(course.min_completion_pct ?? 80),
      isPublished: Boolean(course.is_published),
      isFeatured: Boolean(course.is_featured),
    });
    setEditingCourse(true);
  }

  async function handleSaveCourse(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const saved = await saveVirtualCourse(
        courseForm.id || null,
        courseForm,
        currentUserId
      );
      setFeedback(`Curso "${saved.title}" guardado correctamente.`);
      setEditingCourse(false);
      setSelectedCourseId(saved.id);
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCourse(courseId) {
    if (!window.confirm("¿Eliminar este curso virtual junto con sus unidades?")) {
      return;
    }
    setError("");
    try {
      await deleteVirtualCourse(courseId);
      setSelectedCourseId("");
      setFeedback("Curso virtual eliminado.");
      await onReload();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveUnit(e) {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await saveVirtualUnit(unitForm.id || null, {
        ...unitForm,
        courseId: selectedCourseId,
      });
      setUnitForm({
        id: "",
        unitOrder: String(courseUnits.length + 2),
        title: "",
        description: "",
        isPublished: true,
      });
      setFeedback("Unidad guardada.");
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePdfUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    setError("");
    try {
      const { publicUrl, fileName } = await uploadLmsFile(
        file,
        "virtual-courses"
      );
      setLessonForm((prev) => ({
        ...prev,
        pdfUrl: publicUrl,
        pdfName: fileName,
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingPdf(false);
    }
  }

  function loadLessonIntoForm(lesson) {
    const keyRow = answerKeys.find((k) => k.lesson_id === lesson.id);
    const answers = Array.isArray(keyRow?.correct_answers)
      ? keyRow.correct_answers
      : [];
    const qs =
      Array.isArray(lesson.questions) && lesson.questions.length > 0
        ? lesson.questions.map((q, idx) => ({
            prompt: q.prompt || "",
            options: q.options || ["", "", "", ""],
            correctIndex: Number(answers[idx] ?? 0),
          }))
        : [{ prompt: "", options: ["", "", "", ""], correctIndex: 0 }];

    setLessonForm({
      id: lesson.id,
      unitId: lesson.unit_id,
      lessonOrder: String(lesson.lesson_order || 1),
      title: lesson.title || "",
      lessonType: lesson.lesson_type || "video",
      description: lesson.description || "",
      videoUrl: lesson.video_url || "",
      pdfUrl: lesson.pdf_url || "",
      pdfName: lesson.pdf_name || "",
      contentBody: lesson.content_body || "",
      durationMinutes: String(lesson.duration_minutes ?? 15),
      isPreview: Boolean(lesson.is_preview),
      isPublished: lesson.is_published !== false,
      dueDate: lesson.due_date || "",
      maxScore: String(lesson.max_score ?? 20),
      questions: qs,
    });
  }

  async function handleSaveLesson(e) {
    e.preventDefault();
    const targetUnitId = lessonForm.unitId || courseUnits[0]?.id;
    if (!selectedCourseId || !targetUnitId) {
      setError("Primero crea y selecciona una unidad para agregar lecciones.");
      return;
    }

    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await saveVirtualLesson(lessonForm.id || null, {
        ...lessonForm,
        unitId: targetUnitId,
        courseId: selectedCourseId,
      });
      setLessonForm({
        ...EMPTY_LESSON_FORM,
        unitId: targetUnitId,
      });
      setFeedback("Lección guardada correctamente.");
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function updateQuestion(idx, patch) {
    setLessonForm((prev) => {
      const next = [...prev.questions];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, questions: next };
    });
  }

  return (
    <div className="admin-stack">
      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Gestión de cursos virtuales</h3>
            <p className="subtitle">
              Crea cursos virtuales, configura precio o acceso gratuito y organiza
              su estructura en unidades y lecciones.
            </p>
          </div>
          <div className="row-actions">
            <select
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setEditingCourse(false);
              }}
            >
              <option value="">-- Seleccionar curso --</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
            {activeCourse && (
              <button
                type="button"
                className="btn-secondary btn-compact"
                onClick={() => loadCourseIntoForm(activeCourse)}
              >
                Editar curso
              </button>
            )}
            <button
              type="button"
              className="btn-primary btn-compact"
              onClick={() => loadCourseIntoForm(null)}
            >
              + Crear curso
            </button>
          </div>
        </div>

        {editingCourse && (
          <form onSubmit={handleSaveCourse} className="entity-card" style={{ marginTop: "1rem" }}>
            <h4>
              {courseForm.id ? "Editar curso virtual" : "Nuevo curso virtual"}
            </h4>
            <div className="form-grid" style={{ marginTop: "0.75rem" }}>
              <label>
                <span>Título del curso *</span>
                <input
                  required
                  value={courseForm.title}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, title: e.target.value })
                  }
                  placeholder="Ej. Geometría Analítica desde Cero"
                />
              </label>
              <label>
                <span>Categoría</span>
                <input
                  value={courseForm.category}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, category: e.target.value })
                  }
                />
              </label>
              <label>
                <span>Nivel</span>
                <select
                  value={courseForm.level}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, level: e.target.value })
                  }
                >
                  {VIRTUAL_LEVEL_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Docente responsable</span>
                <select
                  value={courseForm.teacherId}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, teacherId: e.target.value })
                  }
                >
                  <option value="">Sin asignar</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Precio (PEN)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={courseForm.isFree}
                  value={courseForm.isFree ? "0" : courseForm.price}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, price: e.target.value })
                  }
                />
              </label>
              <label>
                <span>Horas certificadas</span>
                <input
                  type="number"
                  min="1"
                  value={courseForm.estimatedHours}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      estimatedHours: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                <span>Avance mínimo (%) para certificado</span>
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={courseForm.minCompletionPct}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      minCompletionPct: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                <span>Nota mínima aprobatoria (0-20)</span>
                <input
                  type="number"
                  min="0"
                  max="20"
                  step="0.5"
                  value={courseForm.minPassingScore}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      minPassingScore: e.target.value,
                    })
                  }
                />
              </label>
              <label className="full-span">
                <span>Imagen de portada (predefinida o URL)</span>
                <div className="field-row">
                  <select
                    value={courseForm.imageUrl}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, imageUrl: e.target.value })
                    }
                  >
                    <option value="">Automática según categoría</option>
                    {COURSE_IMAGE_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={courseForm.imageUrl}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, imageUrl: e.target.value })
                    }
                    placeholder="/images/courses/math-course.svg o https://..."
                  />
                </div>
              </label>
              <label className="full-span">
                <span>Descripción corta</span>
                <input
                  value={courseForm.shortDescription}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      shortDescription: e.target.value,
                    })
                  }
                />
              </label>
              <label className="full-span">
                <span>Resumen del sílabo</span>
                <textarea
                  rows={2}
                  value={courseForm.syllabusSummary}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      syllabusSummary: e.target.value,
                    })
                  }
                />
              </label>
            </div>
            <div className="row-actions" style={{ marginTop: "0.75rem" }}>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={courseForm.isFree}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, isFree: e.target.checked })
                  }
                />
                <span>Curso gratuito</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={courseForm.isPublished}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      isPublished: e.target.checked,
                    })
                  }
                />
                <span>Publicado en el catálogo</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={courseForm.isFeatured}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      isFeatured: e.target.checked,
                    })
                  }
                />
                <span>Destacado</span>
              </label>
            </div>
            <div className="modal-actions" style={{ marginTop: "1rem" }}>
              {courseForm.id && (
                <button
                  type="button"
                  className="btn-danger btn-compact"
                  onClick={() => handleDeleteCourse(courseForm.id)}
                >
                  Eliminar curso
                </button>
              )}
              <button
                type="button"
                className="btn-secondary btn-compact"
                onClick={() => setEditingCourse(false)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-primary btn-compact"
                disabled={saving}
              >
                {saving ? "Guardando..." : "Guardar curso"}
              </button>
            </div>
          </form>
        )}
      </div>

      {activeCourse && (
        <div className="split-panels">
          <div className="panel">
            <h4>Unidades del curso ({courseUnits.length})</h4>
            <form onSubmit={handleSaveUnit} className="admin-stack" style={{ marginTop: "0.75rem" }}>
              <div className="form-grid">
                <label>
                  <span>Orden</span>
                  <input
                    type="number"
                    min="1"
                    value={unitForm.unitOrder}
                    onChange={(e) =>
                      setUnitForm({ ...unitForm, unitOrder: e.target.value })
                    }
                  />
                </label>
                <label>
                  <span>Título de unidad *</span>
                  <input
                    required
                    value={unitForm.title}
                    onChange={(e) =>
                      setUnitForm({ ...unitForm, title: e.target.value })
                    }
                    placeholder="Unidad 1: Fundamentos"
                  />
                </label>
                <label className="full-span">
                  <span>Descripción breve</span>
                  <input
                    value={unitForm.description}
                    onChange={(e) =>
                      setUnitForm({ ...unitForm, description: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="row-actions">
                <button
                  type="submit"
                  className="btn-primary btn-xs"
                  disabled={saving}
                >
                  {unitForm.id ? "Actualizar unidad" : "+ Agregar unidad"}
                </button>
                {unitForm.id && (
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() =>
                      setUnitForm({
                        id: "",
                        unitOrder: String(courseUnits.length + 1),
                        title: "",
                        description: "",
                        isPublished: true,
                      })
                    }
                  >
                    Cancelar edición
                  </button>
                )}
              </div>
            </form>

            <div className="admin-stack" style={{ marginTop: "1rem" }}>
              {courseUnits.map((unit) => {
                const uLessons = lessons
                  .filter((l) => l.unit_id === unit.id)
                  .sort((a, b) => a.lesson_order - b.lesson_order);

                return (
                  <article key={unit.id} className="entity-card">
                    <div className="entity-card-top">
                      <div>
                        <strong>
                          Unidad {unit.unit_order}: {unit.title}
                        </strong>
                        {unit.description && (
                          <p className="subtitle">{unit.description}</p>
                        )}
                      </div>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-secondary btn-xs"
                          onClick={() =>
                            setUnitForm({
                              id: unit.id,
                              unitOrder: String(unit.unit_order),
                              title: unit.title,
                              description: unit.description || "",
                              isPublished: unit.is_published,
                            })
                          }
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="btn-danger btn-xs"
                          onClick={async () => {
                            await deleteVirtualUnit(unit.id);
                            await onReload();
                          }}
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>

                    <div className="admin-stack" style={{ marginTop: "0.65rem" }}>
                      {uLessons.map((lesson) => (
                        <div key={lesson.id} className="list-row-card">
                          <div>
                            <div className="title-with-badge">
                              <span className="pill">{lesson.lesson_type}</span>
                              {lesson.is_preview && (
                                <span className="badge badge-active">
                                  Vista previa
                                </span>
                              )}
                            </div>
                            <strong>
                              {lesson.lesson_order}. {lesson.title}
                            </strong>
                          </div>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="btn-secondary btn-xs"
                              onClick={() => loadLessonIntoForm(lesson)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn-danger btn-xs"
                              onClick={async () => {
                                await deleteVirtualLesson(lesson.id);
                                await onReload();
                              }}
                            >
                              Quitar
                            </button>
                          </div>
                        </div>
                      ))}
                      {uLessons.length === 0 && (
                        <p className="subtitle">
                          Esta unidad aún no tiene lecciones.
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
              {courseUnits.length === 0 && (
                <p className="subtitle">
                  Agrega la primera unidad para comenzar a cargar lecciones.
                </p>
              )}
            </div>
          </div>

          <div className="panel">
            <h4>
              {lessonForm.id ? "Editar lección" : "Crear lección / actividad"}
            </h4>
            <form onSubmit={handleSaveLesson} className="admin-stack" style={{ marginTop: "0.75rem" }}>
              <div className="form-grid">
                <label>
                  <span>Unidad *</span>
                  <select
                    required
                    value={lessonForm.unitId || courseUnits[0]?.id || ""}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, unitId: e.target.value })
                    }
                  >
                    <option value="">Seleccionar unidad</option>
                    {courseUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        Unidad {u.unit_order}: {u.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Tipo de contenido *</span>
                  <select
                    value={lessonForm.lessonType}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        lessonType: e.target.value,
                      })
                    }
                  >
                    {VIRTUAL_LESSON_TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Título de la lección *</span>
                  <input
                    required
                    value={lessonForm.title}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, title: e.target.value })
                    }
                  />
                </label>
                <label>
                  <span>Orden / Duración (min)</span>
                  <div className="row-actions">
                    <input
                      type="number"
                      min="1"
                      style={{ width: "80px" }}
                      value={lessonForm.lessonOrder}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          lessonOrder: e.target.value,
                        })
                      }
                    />
                    <input
                      type="number"
                      min="0"
                      value={lessonForm.durationMinutes}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          durationMinutes: e.target.value,
                        })
                      }
                    />
                  </div>
                </label>
                <label className="full-span">
                  <span>Descripción / Consigna</span>
                  <textarea
                    rows={2}
                    value={lessonForm.description}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        description: e.target.value,
                      })
                    }
                  />
                </label>

                {lessonForm.lessonType === "video" && (
                  <label className="full-span">
                    <span>Enlace de Video (YouTube, Vimeo o MP4)</span>
                    <input
                      value={lessonForm.videoUrl}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          videoUrl: e.target.value,
                        })
                      }
                      placeholder="https://www.youtube.com/watch?v=..."
                    />
                  </label>
                )}

                {lessonForm.lessonType === "pdf" && (
                  <>
                    <label className="full-span">
                      <span>Enlace o archivo PDF</span>
                      <input
                        value={lessonForm.pdfUrl}
                        onChange={(e) =>
                          setLessonForm({
                            ...lessonForm,
                            pdfUrl: e.target.value,
                          })
                        }
                        placeholder="https://... o sube un PDF abajo"
                      />
                    </label>
                    <label className="full-span">
                      <span>Subir archivo PDF a Supabase Storage</span>
                      <input
                        type="file"
                        accept=".pdf"
                        onChange={handlePdfUpload}
                        disabled={uploadingPdf}
                      />
                      {lessonForm.pdfName && (
                        <small className="subtitle">
                          Archivo listo: {lessonForm.pdfName}
                        </small>
                      )}
                    </label>
                  </>
                )}

                {(lessonForm.lessonType === "lectura" ||
                  lessonForm.lessonType === "pdf" ||
                  lessonForm.lessonType === "tarea") && (
                  <label className="full-span">
                    <span>Contenido o instrucciones detalladas</span>
                    <textarea
                      rows={4}
                      value={lessonForm.contentBody}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          contentBody: e.target.value,
                        })
                      }
                    />
                  </label>
                )}

                {(lessonForm.lessonType === "tarea" ||
                  lessonForm.lessonType === "evaluacion") && (
                  <>
                    <label>
                      <span>Puntaje máximo</span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={lessonForm.maxScore}
                        onChange={(e) =>
                          setLessonForm({
                            ...lessonForm,
                            maxScore: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      <span>Fecha límite (opcional)</span>
                      <input
                        type="date"
                        value={lessonForm.dueDate}
                        onChange={(e) =>
                          setLessonForm({
                            ...lessonForm,
                            dueDate: e.target.value,
                          })
                        }
                      />
                    </label>
                  </>
                )}
              </div>

              {lessonForm.lessonType === "evaluacion" && (
                <div className="entity-card">
                  <div className="panel-header">
                    <strong>Preguntas autocalificables</strong>
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() =>
                        setLessonForm((prev) => ({
                          ...prev,
                          questions: [
                            ...prev.questions,
                            {
                              prompt: "",
                              options: ["", "", "", ""],
                              correctIndex: 0,
                            },
                          ],
                        }))
                      }
                    >
                      + Pregunta
                    </button>
                  </div>
                  <div className="admin-stack" style={{ marginTop: "0.75rem" }}>
                    {lessonForm.questions.map((q, qIdx) => (
                      <div key={qIdx} className="panel">
                        <label>
                          <span>Pregunta #{qIdx + 1}</span>
                          <input
                            required
                            value={q.prompt}
                            onChange={(e) =>
                              updateQuestion(qIdx, { prompt: e.target.value })
                            }
                          />
                        </label>
                        <div className="form-grid" style={{ marginTop: "0.5rem" }}>
                          {q.options.map((opt, oIdx) => (
                            <label key={oIdx}>
                              <span>Opción {oIdx + 1}</span>
                              <input
                                required
                                value={opt}
                                onChange={(e) => {
                                  const nextOpts = [...q.options];
                                  nextOpts[oIdx] = e.target.value;
                                  updateQuestion(qIdx, { options: nextOpts });
                                }}
                              />
                            </label>
                          ))}
                        </div>
                        <div className="row-actions" style={{ marginTop: "0.5rem" }}>
                          <label>
                            <span>Respuesta correcta:</span>
                            <select
                              value={q.correctIndex}
                              onChange={(e) =>
                                updateQuestion(qIdx, {
                                  correctIndex: Number(e.target.value),
                                })
                              }
                            >
                              {q.options.map((_, oIdx) => (
                                <option key={oIdx} value={oIdx}>
                                  Opción {oIdx + 1}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="row-actions">
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={lessonForm.isPreview}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        isPreview: e.target.checked,
                      })
                    }
                  />
                  <span>Vista previa pública (sin pago)</span>
                </label>
              </div>

              <div className="modal-actions">
                {lessonForm.id && (
                  <button
                    type="button"
                    className="btn-secondary btn-compact"
                    onClick={() =>
                      setLessonForm({
                        ...EMPTY_LESSON_FORM,
                        unitId: courseUnits[0]?.id || "",
                      })
                    }
                  >
                    Limpiar
                  </button>
                )}
                <button
                  type="submit"
                  className="btn-primary btn-compact"
                  disabled={saving || uploadingPdf}
                >
                  {saving ? "Guardando..." : "Guardar lección"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
