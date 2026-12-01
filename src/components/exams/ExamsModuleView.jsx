import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchExamModuleEducatorBundle } from "../../services/examBankService";
import QuestionBankTab from "./QuestionBankTab";
import ExamsManagerTab from "./ExamsManagerTab";
import ExamResultsRankingTab from "./ExamResultsRankingTab";

export default function ExamsModuleView({ currentUserId }) {
  const [subTab, setSubTab] = useState("bank");
  const [bundle, setBundle] = useState({
    questions: [],
    exams: [],
    attempts: [],
    courses: [],
    cycles: [],
    sections: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchExamModuleEducatorBundle();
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

  const metrics = useMemo(() => {
    const graded = bundle.attempts.filter((a) =>
      ["calificado", "tiempo_agotado"].includes(a.status)
    );
    const avgPct =
      graded.length > 0
        ? Math.round(
            graded.reduce((sum, a) => sum + Number(a.percentage || 0), 0) /
              graded.length
          )
        : 0;

    return {
      questionsCount: bundle.questions.length,
      examsCount: bundle.exams.length,
      attemptsCount: graded.length,
      avgPct,
    };
  }, [bundle]);

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Banco de preguntas</span>
          <strong className="kpi-value">{metrics.questionsCount}</strong>
          <span className="kpi-meta">Por asignatura, tema y dificultad</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Simulacros y evaluaciones</span>
          <strong className="kpi-value">{metrics.examsCount}</strong>
          <span className="kpi-meta">Con tiempo límite configurado</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Evaluaciones rendidas</span>
          <strong className="kpi-value">{metrics.attemptsCount}</strong>
          <span className="kpi-meta">Calificación automática</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Promedio de logro</span>
          <strong className="kpi-value">{metrics.avgPct}%</strong>
          <span className="kpi-meta">Rendimiento global en simulacros</span>
        </article>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${subTab === "bank" ? "is-active" : ""}`}
          onClick={() => setSubTab("bank")}
        >
          Banco de preguntas ({bundle.questions.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "exams" ? "is-active" : ""}`}
          onClick={() => setSubTab("exams")}
        >
          Simulacros y evaluaciones ({bundle.exams.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "ranking" ? "is-active" : ""}`}
          onClick={() => setSubTab("ranking")}
        >
          Historial y ranking ({metrics.attemptsCount})
        </button>
      </div>

      {loading ? (
        <div className="panel panel-state">
          Cargando banco de preguntas y exámenes...
        </div>
      ) : (
        <>
          {subTab === "bank" && (
            <QuestionBankTab
              questions={bundle.questions}
              courses={bundle.courses}
              currentUserId={currentUserId}
              onReload={loadAll}
            />
          )}
          {subTab === "exams" && (
            <ExamsManagerTab
              exams={bundle.exams}
              questions={bundle.questions}
              courses={bundle.courses}
              cycles={bundle.cycles}
              sections={bundle.sections}
              currentUserId={currentUserId}
              onReload={loadAll}
            />
          )}
          {subTab === "ranking" && (
            <ExamResultsRankingTab
              exams={bundle.exams}
              attempts={bundle.attempts}
            />
          )}
        </>
      )}
    </div>
  );
}
