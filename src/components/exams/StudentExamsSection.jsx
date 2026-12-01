import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DIFFICULTY_OPTIONS,
  EXAM_TYPE_OPTIONS,
  buildExamLeaderboard,
  fetchStudentExamsBundle,
  formatDuration,
  startStudentExamAttempt,
  submitStudentExamAttempt,
} from "../../services/examBankService";

function getExamWindowState(exam) {
  const now = Date.now();
  if (exam.scheduled_start && now < new Date(exam.scheduled_start).getTime()) {
    return { open: false, label: "Próximamente" };
  }
  if (exam.scheduled_end && now > new Date(exam.scheduled_end).getTime()) {
    return { open: false, label: "Cerrado" };
  }
  return { open: true, label: "Disponible" };
}

export default function StudentExamsSection({ studentId }) {
  const [bundle, setBundle] = useState({
    exams: [],
    myAttempts: [],
    allAttempts: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastResult, setLastResult] = useState(null);

  const [activeRun, setActiveRun] = useState(null);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [rankingExamId, setRankingExamId] = useState("all");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchStudentExamsBundle(studentId);
      setBundle(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFinishAttempt = useCallback(
    async (timedOut = false) => {
      if (!activeRun || submitting) return;
      setSubmitting(true);
      setError("");
      try {
        const graded = await submitStudentExamAttempt(
          activeRun.attemptId,
          answers,
          timedOut
        );
        setActiveRun(null);
        setLastResult({
          examTitle: activeRun.exam.title,
          ...graded,
        });
        await loadData();
      } catch (err) {
        setError(err.message);
      } finally {
        setSubmitting(false);
      }
    },
    [activeRun, answers, loadData, submitting]
  );

  // Temporizador de cuenta regresiva durante el examen
  useEffect(() => {
    if (!activeRun) return undefined;
    if (secondsLeft <= 0) {
      handleFinishAttempt(true);
      return undefined;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeRun, secondsLeft, handleFinishAttempt]);

  async function handleStartExam(exam) {
    const orderedQuestions = (exam.exam_questions || [])
      .sort((a, b) => a.question_order - b.question_order)
      .map((eq) => eq.question_bank)
      .filter(Boolean);

    if (orderedQuestions.length === 0) {
      setError("Este examen aún no tiene preguntas asignadas.");
      return;
    }

    setError("");
    setLastResult(null);
    try {
      const attempt = await startStudentExamAttempt(exam.id, studentId);
      setAnswers({});
      setSecondsLeft((Number(exam.time_limit_minutes) || 60) * 60);
      setActiveRun({
        attemptId: attempt.id,
        exam,
        questions: orderedQuestions,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  const leaderboard = useMemo(
    () => buildExamLeaderboard(bundle.allAttempts, rankingExamId),
    [bundle.allAttempts, rankingExamId]
  );

  if (loading) {
    return (
      <div className="panel panel-state">
        Cargando simulacros y evaluaciones...
      </div>
    );
  }

  if (activeRun) {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    const isLowTime = secondsLeft <= 120;

    return (
      <section className="panel">
        <div className="exam-runner-header">
          <div>
            <span className="eyebrow">Evaluación en curso</span>
            <h2>{activeRun.exam.title}</h2>
            <p className="subtitle">
              {Object.keys(answers).length} de {activeRun.questions.length}{" "}
              respondidas
            </p>
          </div>
          <div className={`exam-timer ${isLowTime ? "is-urgent" : ""}`}>
            <span>Tiempo restante</span>
            <strong>
              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
            </strong>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="admin-stack">
          {activeRun.questions.map((q, idx) => (
            <article key={q.id} className="entity-card">
              <div className="title-with-badge">
                <span className="pill">
                  {q.academic_courses?.name || "Asignatura"}
                </span>
                <span className="chip">{q.topic}</span>
                <span className="muted-inline">
                  {DIFFICULTY_OPTIONS.find((d) => d.value === q.difficulty)
                    ?.label || q.difficulty}{" "}
                  · {q.points} pts
                </span>
              </div>
              <h4>
                {idx + 1}. {q.prompt}
              </h4>

              <div className="options-grid">
                {(q.options || []).map((opt, optIdx) => (
                  <label
                    key={optIdx}
                    className={`option-input-row bank-option-pill ${
                      Number(answers[q.id]) === optIdx ? "is-selected-opt" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name={`exam-q-${q.id}`}
                      checked={Number(answers[q.id]) === optIdx}
                      onChange={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                      }
                    />
                    <span>
                      <strong>{String.fromCharCode(65 + optIdx)}.</strong> {opt}
                    </span>
                  </label>
                ))}
              </div>
            </article>
          ))}
        </div>

        <div className="modal-actions" style={{ marginTop: "1.25rem" }}>
          <button
            type="button"
            className="btn-primary btn-compact"
            disabled={submitting}
            onClick={() => handleFinishAttempt(false)}
          >
            {submitting
              ? "Calificando..."
              : "Finalizar y obtener calificación"}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="admin-stack">
      {error && <div className="alert alert-error">{error}</div>}

      {lastResult && (
        <div className="alert alert-success">
          <strong>Resultado de {lastResult.examTitle}:</strong>{" "}
          {lastResult.score} / {lastResult.max_possible_score} puntos (
          {lastResult.percentage}%) · {lastResult.correct_count} aciertos,{" "}
          {lastResult.wrong_count} errores, {lastResult.blank_count} en blanco ·
          Tiempo: {formatDuration(lastResult.duration_seconds)}.
        </div>
      )}

      <section className="panel">
        <h3>Simulacros y evaluaciones programadas</h3>
        <div className="cards-grid" style={{ marginTop: "0.9rem" }}>
          {bundle.exams.map((ex) => {
            const win = getExamWindowState(ex);
            return (
              <article key={ex.id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <div className="title-with-badge">
                      <span
                        className={`badge ${
                          ex.exam_type === "simulacro"
                            ? "badge-current"
                            : "badge-planned"
                        }`}
                      >
                        {EXAM_TYPE_OPTIONS.find((t) => t.value === ex.exam_type)
                          ?.label || ex.exam_type}
                      </span>
                      <span className="pill">{ex.time_limit_minutes} min</span>
                      <span
                        className={`badge ${
                          win.open ? "badge-active" : "badge-inactive"
                        }`}
                      >
                        {win.label}
                      </span>
                    </div>
                    <h4>{ex.title}</h4>
                    <p className="subtitle">
                      {ex.exam_questions?.length || 0} preguntas ·{" "}
                      {ex.description || "Evaluación cronometrada"}
                    </p>
                  </div>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-primary btn-xs"
                    disabled={!win.open}
                    onClick={() => handleStartExam(ex)}
                  >
                    Iniciar examen
                  </button>
                </div>
              </article>
            );
          })}
          {bundle.exams.length === 0 && (
            <p className="subtitle">
              No hay simulacros ni evaluaciones publicadas actualmente.
            </p>
          )}
        </div>
      </section>

      <div className="portal-grid">
        <section className="panel">
          <h3>Mi historial de resultados</h3>
          <div className="breakdown-list">
            {bundle.myAttempts.map((att) => (
              <div key={att.id} className="breakdown-row">
                <div>
                  <strong>
                    {att.exams?.title} (#{att.attempt_number})
                  </strong>
                  <div className="cell-sub">
                    {att.correct_count}/{att.total_questions} aciertos ·{" "}
                    {formatDuration(att.duration_seconds)}
                  </div>
                </div>
                <span className="pill">
                  {att.score} pts ({att.percentage}%)
                </span>
              </div>
            ))}
            {bundle.myAttempts.length === 0 && (
              <p className="subtitle">Aún no has rendido simulacros.</p>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h3>Ranking de estudiantes</h3>
            <select
              className="inline-select"
              style={{ width: "auto" }}
              value={rankingExamId}
              onChange={(e) => setRankingExamId(e.target.value)}
            >
              <option value="all">Global</option>
              {bundle.exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
          </div>
          <div className="breakdown-list">
            {leaderboard.slice(0, 10).map((row) => (
              <div key={`${row.student_id}-${row.exam_id}`} className="breakdown-row">
                <div>
                  <strong>
                    #{row.rank} · {row.students?.full_name}
                  </strong>
                  <div className="cell-sub">
                    {row.students?.student_code} ·{" "}
                    {formatDuration(row.duration_seconds)}
                  </div>
                </div>
                <span className="pill">
                  {row.score} pts ({row.percentage}%)
                </span>
              </div>
            ))}
            {leaderboard.length === 0 && (
              <p className="subtitle">Sin puntajes registrados todavía.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
