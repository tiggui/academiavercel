import { useCallback, useEffect, useMemo, useState } from "react";
import { getCourseImage } from "../../services/publicPortalService";
import {
  VIRTUAL_LEVEL_OPTIONS,
  VIRTUAL_PAYMENT_METHOD_OPTIONS,
  fetchStudentVirtualAcademyBundle,
  getVideoEmbedUrl,
  requestVirtualEnrollment,
  submitVirtualLessonActivity,
  submitVirtualPayment,
  toggleLessonCompletion,
  uploadLmsFile,
} from "../../services/virtualCoursesService";
import VirtualCertificateModal from "./VirtualCertificateModal";

export default function StudentVirtualAcademyView({ studentId }) {
  const [subTab, setSubTab] = useState("catalog");
  const [bundle, setBundle] = useState({
    courses: [],
    units: [],
    enrollments: [],
    payments: [],
    lessons: [],
    progress: [],
    submissions: [],
    certificates: [],
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Catálogo filtros
  const [search, setSearch] = useState("");

  // Modal / Formulario de pago
  const [payingEnrollment, setPayingEnrollment] = useState(null);
  const [payMethod, setPayMethod] = useState("yape");
  const [payRef, setPayRef] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  // Aula virtual player
  const [activeCourseId, setActiveCourseId] = useState("");
  const [activeLessonId, setActiveLessonId] = useState("");
  const [taskText, setTaskText] = useState("");
  const [taskFileUrl, setTaskFileUrl] = useState("");
  const [taskFileName, setTaskFileName] = useState("");
  const [uploadingTask, setUploadingTask] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState([]);

  // Certificado modal
  const [previewCert, setPreviewCert] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchStudentVirtualAcademyBundle(studentId);
      setBundle(data);
      const firstUnlocked = data.enrollments.find((e) => e.access_granted);
      if (firstUnlocked && !activeCourseId) {
        setActiveCourseId(firstUnlocked.course_id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [studentId, activeCourseId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const unlockedEnrollments = useMemo(
    () => bundle.enrollments.filter((e) => e.access_granted),
    [bundle.enrollments]
  );

  const activeCourseUnits = useMemo(
    () =>
      bundle.units
        .filter((u) => u.course_id === activeCourseId)
        .sort((a, b) => a.unit_order - b.unit_order),
    [bundle.units, activeCourseId]
  );

  const activeLesson = useMemo(() => {
    if (!activeCourseId) return null;
    const courseLessons = bundle.lessons.filter(
      (l) => l.course_id === activeCourseId
    );
    return (
      courseLessons.find((l) => l.id === activeLessonId) ||
      courseLessons[0] ||
      null
    );
  }, [bundle.lessons, activeCourseId, activeLessonId]);

  useEffect(() => {
    if (!activeLesson) return;
    const sub = bundle.submissions.find((s) => s.lesson_id === activeLesson.id);
    setTaskText(sub?.submission_text || "");
    setTaskFileUrl(sub?.attachment_url || "");
    setTaskFileName(sub?.attachment_name || "");
    setQuizAnswers(
      Array.isArray(sub?.answers) && sub.answers.length > 0
        ? sub.answers
        : (activeLesson.questions || []).map(() => 0)
    );
  }, [activeLesson, bundle.submissions]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.courses.filter(
      (c) =>
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.short_description || "").toLowerCase().includes(q)
    );
  }, [bundle.courses, search]);

  async function handleRequestEnroll(course) {
    setBusyId(course.id);
    setError("");
    setFeedback("");
    try {
      await requestVirtualEnrollment({
        courseId: course.id,
        studentId,
        requestNotes: "Solicitado desde el catálogo virtual estudiantil",
      });
      setFeedback(
        course.is_free
          ? `Solicitud enviada para "${course.title}". Espera la aprobación o contacta coordinación.`
          : `Solicitud enviada para "${course.title}". Reporta tu pago en "Inscripciones y Pagos" para habilitar el acceso.`
      );
      setSubTab("enrollments");
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleReceiptUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    setError("");
    try {
      const { publicUrl, fileName } = await uploadLmsFile(
        file,
        "virtual-receipts"
      );
      setReceiptUrl(publicUrl);
      setReceiptName(fileName);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingReceipt(false);
    }
  }

  async function handleSendPayment(e) {
    e.preventDefault();
    if (!payingEnrollment) return;
    setBusyId("pay");
    setError("");
    setFeedback("");
    try {
      await submitVirtualPayment({
        enrollmentId: payingEnrollment.id,
        courseId: payingEnrollment.course_id,
        studentId,
        amount: Number(payingEnrollment.virtual_courses?.price || 0),
        currency: payingEnrollment.virtual_courses?.currency || "PEN",
        paymentMethod: payMethod,
        operationReference: payRef,
        receiptUrl,
        receiptName,
        notes: payNotes,
        autoVerify: false,
      });
      setPayingEnrollment(null);
      setPayRef("");
      setReceiptUrl("");
      setReceiptName("");
      setPayNotes("");
      setFeedback(
        "Comprobante enviado. Tesorería verificará tu pago para habilitar el Aula Virtual."
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleToggleComplete(lesson, nextState) {
    setBusyId(lesson.id);
    setError("");
    try {
      await toggleLessonCompletion(lesson.id, nextState);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleUploadTaskFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingTask(true);
    setError("");
    try {
      const { publicUrl, fileName } = await uploadLmsFile(
        file,
        "virtual-submissions"
      );
      setTaskFileUrl(publicUrl);
      setTaskFileName(fileName);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingTask(false);
    }
  }

  async function handleSubmitActivity(e) {
    e.preventDefault();
    if (!activeLesson) return;
    setBusyId("submit");
    setError("");
    setFeedback("");
    try {
      const result = await submitVirtualLessonActivity({
        lessonId: activeLesson.id,
        submissionText: taskText,
        attachmentUrl: taskFileUrl,
        attachmentName: taskFileName,
        answers: quizAnswers,
      });
      setFeedback(
        activeLesson.lesson_type === "evaluacion"
          ? `Evaluación calificada automáticamente: ${result.score} / ${result.max_score}`
          : "Tarea enviada correctamente y lección marcada como completada."
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="admin-stack">
      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${subTab === "catalog" ? "is-active" : ""}`}
          onClick={() => setSubTab("catalog")}
        >
          Catálogo virtual ({bundle.courses.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "enrollments" ? "is-active" : ""}`}
          onClick={() => setSubTab("enrollments")}
        >
          Inscripciones y Pagos ({bundle.enrollments.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "classroom" ? "is-active" : ""}`}
          onClick={() => setSubTab("classroom")}
        >
          Aula virtual ({unlockedEnrollments.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "tracking" ? "is-active" : ""}`}
          onClick={() => setSubTab("tracking")}
        >
          Mi seguimiento
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "certificates" ? "is-active" : ""}`}
          onClick={() => setSubTab("certificates")}
        >
          Certificados ({bundle.certificates.length})
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {loading ? (
        <div className="panel panel-state">Cargando tus cursos virtuales...</div>
      ) : (
        <>
          {subTab === "catalog" && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3>Explorar catálogo de cursos virtuales</h3>
                  <p className="subtitle">
                    Solicita tu inscripción en nuevos cursos para estudiarlos a
                    tu ritmo.
                  </p>
                </div>
                <input
                  type="search"
                  placeholder="Buscar curso virtual..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="cards-grid" style={{ marginTop: "0.75rem" }}>
                {filteredCatalog.map((course) => {
                  const myEnr = bundle.enrollments.find(
                    (e) => e.course_id === course.id
                  );
                  const courseUnits = bundle.units.filter(
                    (u) => u.course_id === course.id
                  );
                  const levelLabel =
                    VIRTUAL_LEVEL_OPTIONS.find((l) => l.value === course.level)
                      ?.label || course.level;

                  return (
                    <article
                      key={course.id}
                      className="entity-card course-visual-card"
                    >
                      <div className="course-cover-wrap">
                        <img
                          src={getCourseImage(course)}
                          alt={course.title}
                          className="course-cover-img"
                          loading="lazy"
                        />
                        <span className="course-cover-badge">
                          {course.is_free
                            ? "Gratuito"
                            : `${course.currency} ${Number(course.price).toFixed(2)}`}
                        </span>
                      </div>
                      <div className="title-with-badge">
                        <span className="pill">{course.category}</span>
                        <span className="chip">{levelLabel}</span>
                        <span className="chip">{course.estimated_hours} h</span>
                      </div>
                      <h4>{course.title}</h4>
                      <p className="subtitle">{course.short_description}</p>
                      <small className="subtitle">
                        {courseUnits.length} unidades
                        {course.teachers?.full_name
                          ? ` · Prof. ${course.teachers.full_name}`
                          : ""}
                      </small>
                      <div className="row-actions" style={{ marginTop: "0.75rem" }}>
                        {myEnr ? (
                          myEnr.access_granted ? (
                            <button
                              type="button"
                              className="btn-primary btn-xs"
                              onClick={() => {
                                setActiveCourseId(course.id);
                                setSubTab("classroom");
                              }}
                            >
                              Ir al Aula Virtual
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-secondary btn-xs"
                              onClick={() => setSubTab("enrollments")}
                            >
                              Solicitud {myEnr.status} · Ver pago
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            className="btn-primary btn-xs"
                            disabled={busyId === course.id}
                            onClick={() => handleRequestEnroll(course)}
                          >
                            {busyId === course.id
                              ? "Enviando..."
                              : "Solicitar inscripción"}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {subTab === "enrollments" && (
            <div className="admin-stack">
              <div className="panel">
                <h3>Mis inscripciones y control de acceso</h3>
                <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Curso virtual</th>
                        <th>Precio</th>
                        <th>Estado</th>
                        <th>Pago</th>
                        <th>Acceso</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bundle.enrollments.map((enr) => (
                        <tr key={enr.id}>
                          <td>
                            <strong>{enr.enrollment_code}</strong>
                          </td>
                          <td>{enr.virtual_courses?.title}</td>
                          <td>
                            {enr.virtual_courses?.is_free
                              ? "Gratis"
                              : `${enr.virtual_courses?.currency} ${Number(
                                  enr.virtual_courses?.price || 0
                                ).toFixed(2)}`}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                enr.status === "aprobada" ||
                                enr.status === "completada"
                                  ? "badge-active"
                                  : "badge-pending"
                              }`}
                            >
                              {enr.status}
                            </span>
                          </td>
                          <td>{enr.payment_status}</td>
                          <td>
                            <span
                              className={`badge ${
                                enr.access_granted
                                  ? "badge-active"
                                  : "badge-pending"
                              }`}
                            >
                              {enr.access_granted ? "Habilitado" : "Pendiente"}
                            </span>
                          </td>
                          <td>
                            {enr.access_granted ? (
                              <button
                                type="button"
                                className="btn-primary btn-xs"
                                onClick={() => {
                                  setActiveCourseId(enr.course_id);
                                  setSubTab("classroom");
                                }}
                              >
                                Entrar al aula
                              </button>
                            ) : !enr.virtual_courses?.is_free &&
                              enr.payment_status !== "pagado" ? (
                              <button
                                type="button"
                                className="btn-primary btn-xs"
                                onClick={() => setPayingEnrollment(enr)}
                              >
                                Reportar pago
                              </button>
                            ) : (
                              <span className="subtitle">
                                En revisión académica
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {bundle.enrollments.length === 0 && (
                        <tr>
                          <td colSpan={7} className="table-empty">
                            Aún no has solicitado inscripción en cursos
                            virtuales.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {bundle.payments.length > 0 && (
                <div className="panel">
                  <h4>Mis comprobantes enviados ({bundle.payments.length})</h4>
                  <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Código</th>
                          <th>Curso</th>
                          <th>Método</th>
                          <th>Monto</th>
                          <th>Referencia</th>
                          <th>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bundle.payments.map((p) => (
                          <tr key={p.id}>
                            <td>{p.payment_code}</td>
                            <td>{p.virtual_courses?.title}</td>
                            <td>{p.payment_method}</td>
                            <td>
                              {p.currency} {Number(p.amount).toFixed(2)}
                            </td>
                            <td>{p.operation_reference || "—"}</td>
                            <td>
                              <span
                                className={`badge ${
                                  p.payment_status === "verificado"
                                    ? "badge-active"
                                    : "badge-pending"
                                }`}
                              >
                                {p.payment_status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {subTab === "classroom" && (
            <div className="panel">
              {unlockedEnrollments.length === 0 ? (
                <div className="panel-state">
                  <p>
                    No tienes cursos con acceso habilitado aún. Solicita una
                    inscripción o reporta tu pago en la pestaña anterior.
                  </p>
                </div>
              ) : (
                <div className="admin-stack">
                  <div className="panel-header">
                    <div>
                      <h3>Aula virtual</h3>
                      <p className="subtitle">
                        Revisa videos, PDFs, lecturas, entrega tareas y rinde
                        evaluaciones.
                      </p>
                    </div>
                    <select
                      value={activeCourseId}
                      onChange={(e) => {
                        setActiveCourseId(e.target.value);
                        setActiveLessonId("");
                      }}
                    >
                      {unlockedEnrollments.map((enr) => (
                        <option key={enr.id} value={enr.course_id}>
                          {enr.virtual_courses?.title} ({enr.progress_pct || 0}
                          %)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="split-panels">
                    <div className="admin-stack">
                      {activeCourseUnits.map((unit) => {
                        const uLessons = bundle.lessons
                          .filter((l) => l.unit_id === unit.id)
                          .sort((a, b) => a.lesson_order - b.lesson_order);
                        return (
                          <div key={unit.id} className="entity-card">
                            <strong>
                              Unidad {unit.unit_order}: {unit.title}
                            </strong>
                            <div
                              className="admin-stack"
                              style={{ marginTop: "0.5rem" }}
                            >
                              {uLessons.map((lesson) => {
                                const done = bundle.progress.some(
                                  (p) =>
                                    p.lesson_id === lesson.id && p.is_completed
                                );
                                return (
                                  <button
                                    key={lesson.id}
                                    type="button"
                                    className={`list-row-card ${
                                      activeLesson?.id === lesson.id
                                        ? "is-selected"
                                        : ""
                                    }`}
                                    style={{
                                      textAlign: "left",
                                      cursor: "pointer",
                                    }}
                                    onClick={() => setActiveLessonId(lesson.id)}
                                  >
                                    <div>
                                      <span className="pill">
                                        {lesson.lesson_type}
                                      </span>{" "}
                                      <strong>{lesson.title}</strong>
                                    </div>
                                    <span
                                      className={`badge ${
                                        done ? "badge-active" : "badge-pending"
                                      }`}
                                    >
                                      {done ? "Completada" : "Pendiente"}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="entity-card">
                      {activeLesson ? (
                        <div className="admin-stack">
                          <div className="panel-header">
                            <div>
                              <span className="pill">
                                {activeLesson.lesson_type}
                              </span>
                              <h4>{activeLesson.title}</h4>
                            </div>
                            {(() => {
                              const done = bundle.progress.some(
                                (p) =>
                                  p.lesson_id === activeLesson.id &&
                                  p.is_completed
                              );
                              return (
                                <button
                                  type="button"
                                  className={
                                    done
                                      ? "btn-secondary btn-xs"
                                      : "btn-primary btn-xs"
                                  }
                                  disabled={busyId === activeLesson.id}
                                  onClick={() =>
                                    handleToggleComplete(activeLesson, !done)
                                  }
                                >
                                  {done
                                    ? "✓ Completada (Desmarcar)"
                                    : "Marcar como completada"}
                                </button>
                              );
                            })()}
                          </div>

                          <p className="subtitle">{activeLesson.description}</p>

                          {activeLesson.lesson_type === "video" &&
                            (() => {
                              const embed = getVideoEmbedUrl(
                                activeLesson.video_url
                              );
                              if (embed) {
                                return (
                                  <div className="video-embed-wrap">
                                    <iframe
                                      src={embed}
                                      title={activeLesson.title}
                                      allowFullScreen
                                    />
                                  </div>
                                );
                              }
                              return activeLesson.video_url ? (
                                <a
                                  href={activeLesson.video_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn-primary btn-compact"
                                >
                                  Reproducir video
                                </a>
                              ) : null;
                            })()}

                          {activeLesson.lesson_type === "pdf" &&
                            activeLesson.pdf_url && (
                              <a
                                href={activeLesson.pdf_url}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-primary btn-compact"
                              >
                                Descargar PDF (
                                {activeLesson.pdf_name || "Material"})
                              </a>
                            )}

                          {activeLesson.content_body && (
                            <pre className="lesson-reading-box">
                              {activeLesson.content_body}
                            </pre>
                          )}

                          {(activeLesson.lesson_type === "tarea" ||
                            activeLesson.lesson_type === "evaluacion") && (
                            <form
                              onSubmit={handleSubmitActivity}
                              className="panel"
                            >
                              {(() => {
                                const mySub = bundle.submissions.find(
                                  (s) => s.lesson_id === activeLesson.id
                                );
                                return mySub ? (
                                  <div
                                    className="alert alert-success"
                                    style={{ marginBottom: "0.75rem" }}
                                  >
                                    Estado: <strong>{mySub.status}</strong>
                                    {mySub.score !== null &&
                                      mySub.score !== undefined && (
                                        <>
                                          {" "}
                                          · Nota:{" "}
                                          <strong>
                                            {mySub.score} / {mySub.max_score}
                                          </strong>
                                        </>
                                      )}
                                    {mySub.teacher_feedback && (
                                      <div>
                                        Comentario: {mySub.teacher_feedback}
                                      </div>
                                    )}
                                  </div>
                                ) : null;
                              })()}

                              {activeLesson.lesson_type === "tarea" && (
                                <div className="admin-stack">
                                  <label>
                                    <span>Tu respuesta o enlace de trabajo</span>
                                    <textarea
                                      rows={3}
                                      value={taskText}
                                      onChange={(e) =>
                                        setTaskText(e.target.value)
                                      }
                                    />
                                  </label>
                                  <label>
                                    <span>Subir archivo de tarea (opcional)</span>
                                    <input
                                      type="file"
                                      onChange={handleUploadTaskFile}
                                      disabled={uploadingTask}
                                    />
                                    {taskFileName && (
                                      <small className="subtitle">
                                        Adjunto: {taskFileName}
                                      </small>
                                    )}
                                  </label>
                                </div>
                              )}

                              {activeLesson.lesson_type === "evaluacion" &&
                                (activeLesson.questions || []).map(
                                  (q, qIdx) => (
                                    <div
                                      key={qIdx}
                                      className="entity-card"
                                      style={{ marginBottom: "0.75rem" }}
                                    >
                                      <strong>
                                        {qIdx + 1}. {q.prompt}
                                      </strong>
                                      <div
                                        className="admin-stack"
                                        style={{ marginTop: "0.4rem" }}
                                      >
                                        {(q.options || []).map((opt, oIdx) => (
                                          <label
                                            key={oIdx}
                                            className="checkbox-inline"
                                          >
                                            <input
                                              type="radio"
                                              name={`q-${activeLesson.id}-${qIdx}`}
                                              checked={
                                                Number(quizAnswers[qIdx]) ===
                                                oIdx
                                              }
                                              onChange={() => {
                                                const next = [...quizAnswers];
                                                next[qIdx] = oIdx;
                                                setQuizAnswers(next);
                                              }}
                                            />
                                            <span>{opt}</span>
                                          </label>
                                        ))}
                                      </div>
                                    </div>
                                  )
                                )}

                              <button
                                type="submit"
                                className="btn-primary btn-compact"
                                disabled={busyId === "submit" || uploadingTask}
                              >
                                {busyId === "submit"
                                  ? "Enviando..."
                                  : activeLesson.lesson_type === "evaluacion"
                                    ? "Enviar evaluación y calificar"
                                    : "Enviar tarea"}
                              </button>
                            </form>
                          )}
                        </div>
                      ) : (
                        <p className="subtitle">
                          Selecciona una lección para comenzar.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {subTab === "tracking" && (
            <div className="panel">
              <h3>Mi avance y progreso en cursos virtuales</h3>
              <div className="cards-grid" style={{ marginTop: "0.75rem" }}>
                {bundle.enrollments.map((enr) => (
                  <article key={enr.id} className="entity-card">
                    <div className="title-with-badge">
                      <span className="pill">{enr.enrollment_code}</span>
                      <span
                        className={`badge ${
                          enr.status === "completada"
                            ? "badge-active"
                            : "badge-pending"
                        }`}
                      >
                        {enr.status}
                      </span>
                    </div>
                    <h4>{enr.virtual_courses?.title}</h4>
                    <div className="progress-cell" style={{ margin: "0.6rem 0" }}>
                      <div className="progress-bar-track">
                        <div
                          className="progress-bar-fill"
                          style={{ width: `${enr.progress_pct || 0}%` }}
                        />
                      </div>
                      <strong>{enr.progress_pct || 0}%</strong>
                    </div>
                    <p className="subtitle">
                      Lecciones completadas: {enr.completed_lessons_count} /{" "}
                      {enr.total_lessons_count}
                    </p>
                    <p className="subtitle">
                      Promedio evaluado:{" "}
                      {enr.final_score !== null && enr.final_score !== undefined
                        ? `${Number(enr.final_score).toFixed(2)} / 20`
                        : "Sin notas aún"}
                    </p>
                  </article>
                ))}
                {bundle.enrollments.length === 0 && (
                  <p className="subtitle">
                    Inscríbete en un curso virtual para ver tu progreso aquí.
                  </p>
                )}
              </div>
            </div>
          )}

          {subTab === "certificates" && (
            <div className="panel">
              <h3>Mis certificados de aprobación</h3>
              <div className="cards-grid" style={{ marginTop: "0.75rem" }}>
                {bundle.certificates.map((cert) => (
                  <article key={cert.id} className="entity-card">
                    <span className="pill">{cert.certificate_code}</span>
                    <h4>{cert.course_title_snapshot}</h4>
                    <p className="subtitle">
                      Nota final:{" "}
                      <strong>{Number(cert.final_score).toFixed(2)} / 20</strong>{" "}
                      · Avance: {cert.completion_pct}% · {cert.hours_certified}{" "}
                      horas
                    </p>
                    <p className="subtitle">
                      Verificación: <code>{cert.verification_hash}</code>
                    </p>
                    <button
                      type="button"
                      className="btn-primary btn-xs"
                      onClick={() => setPreviewCert(cert)}
                    >
                      Ver / Descargar certificado
                    </button>
                  </article>
                ))}
                {bundle.certificates.length === 0 && (
                  <p className="subtitle">
                    Cuando completes y apruebes un curso virtual, tu certificado
                    aparecerá disponible aquí.
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {payingEnrollment && (
        <div
          className="modal-backdrop"
          onClick={() => setPayingEnrollment(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="eyebrow">
                  {payingEnrollment.enrollment_code}
                </span>
                <h3>Reportar pago virtual</h3>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setPayingEnrollment(null)}
              >
                Cerrar
              </button>
            </div>
            <p className="subtitle">
              Curso: <strong>{payingEnrollment.virtual_courses?.title}</strong>{" "}
              · Monto:{" "}
              <strong>
                {payingEnrollment.virtual_courses?.currency}{" "}
                {Number(payingEnrollment.virtual_courses?.price || 0).toFixed(
                  2
                )}
              </strong>
            </p>
            <form onSubmit={handleSendPayment} className="admin-stack">
              <label>
                <span>Método de pago *</span>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                >
                  {VIRTUAL_PAYMENT_METHOD_OPTIONS.filter(
                    (m) => m.value !== "gratuito"
                  ).map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>N.° de operación *</span>
                <input
                  required
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Ej. 00458912"
                />
              </label>
              <label>
                <span>Subir captura o voucher (opcional)</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleReceiptUpload}
                  disabled={uploadingReceipt}
                />
                {receiptName && (
                  <small className="subtitle">Subido: {receiptName}</small>
                )}
              </label>
              <label>
                <span>Comentarios</span>
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button
                  type="submit"
                  className="btn-primary btn-compact"
                  disabled={busyId === "pay" || uploadingReceipt}
                >
                  {busyId === "pay" ? "Enviando..." : "Enviar comprobante"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <VirtualCertificateModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
      />
    </div>
  );
}
