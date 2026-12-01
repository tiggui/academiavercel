import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildExecutiveDashboardData,
  fetchExecutiveReportsBundle,
} from "../../services/executiveReportsService";
import { formatMoney } from "../../services/treasuryService";

function exportExecutiveCsv(report) {
  const lines = [
    ["REPORTE EJECUTIVO DE DIRECCION - ACADEMIA VERCEL"],
    ["Estudiantes matriculados", report.kpis.enrolledStudentsCount],
    ["Docentes activos / total", `${report.kpis.activeTeachersCount}/${report.kpis.totalTeachers}`],
    ["Ingresos recaudados", report.kpis.totalIncome.toFixed(2)],
    ["Deudas pendientes", report.kpis.totalPendingDebt.toFixed(2)],
    ["Asistencia global (%)", `${report.kpis.studentAttendancePercent}%`],
    ["Promedio general (0-20)", report.kpis.overallAverage20],
    [],
    ["COMPARACION ENTRE CICLOS", "Periodo", "Matriculados", "Secciones", "Ingresos", "Deudas", "Asistencia %", "Promedio /20", "Simulacros %"],
    ...report.cycleComparison.map((c) => [
      c.name,
      c.period_code,
      c.enrolledStudents,
      c.sectionsCount,
      c.collectedIncome.toFixed(2),
      c.pendingDebt.toFixed(2),
      `${c.attendancePercent}%`,
      c.average20,
      `${c.simulacroAvgPercent}%`,
    ]),
  ];

  const csv = lines
    .map((row) =>
      row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
    )
    .join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "reporte_ejecutivo_direccion.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export default function ExecutiveReportsModuleView() {
  const [subTab, setSubTab] = useState("overview");
  const [selectedPeriodId, setSelectedPeriodId] = useState("all");
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchExecutiveReportsBundle();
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

  const report = useMemo(() => {
    if (!bundle) return null;
    return buildExecutiveDashboardData(bundle, selectedPeriodId);
  }, [bundle, selectedPeriodId]);

  if (loading) {
    return (
      <div className="panel panel-state">
        Consolidando estadísticas institucionales de los 12 módulos...
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="alert alert-error">
        {error || "No se pudo generar el reporte ejecutivo."}{" "}
        <button type="button" className="btn-link" onClick={loadAll}>
          Reintentar
        </button>
      </div>
    );
  }

  const { kpis } = report;

  return (
    <div className="admin-stack">
      <section className="panel">
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="toolbar-filters">
            <select
              value={selectedPeriodId}
              onChange={(e) => setSelectedPeriodId(e.target.value)}
              aria-label="Filtrar por periodo académico"
            >
              <option value="all">Todos los periodos académicos</option>
              {bundle.periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name} {p.is_current ? "(Actual)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="row-actions">
            <button
              type="button"
              className="btn-secondary btn-compact"
              onClick={loadAll}
            >
              Actualizar
            </button>
            <button
              type="button"
              className="btn-secondary btn-compact"
              onClick={() => exportExecutiveCsv(report)}
            >
              Exportar CSV
            </button>
            <button
              type="button"
              className="btn-primary btn-compact"
              onClick={() => window.print()}
            >
              Imprimir / PDF
            </button>
          </div>
        </div>
      </section>

      <div className="kpi-grid-3">
        <article className="kpi-card">
          <span className="kpi-label">Estudiantes matriculados</span>
          <strong className="kpi-value">{kpis.enrolledStudentsCount}</strong>
          <span className="kpi-meta">
            {kpis.activeEnrollmentsCount} matrículas activas ·{" "}
            {kpis.totalStudentsRegistered} registrados
          </span>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Cantidad de docentes</span>
          <strong className="kpi-value">
            {kpis.activeTeachersCount} / {kpis.totalTeachers}
          </strong>
          <span className="kpi-meta">
            {kpis.totalTeacherWeeklyHours} h/sem asignadas
          </span>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Ingresos del periodo</span>
          <strong className="kpi-value">{formatMoney(kpis.totalIncome)}</strong>
          <span className="kpi-meta">Operaciones confirmadas en caja</span>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Deudas pendientes</span>
          <strong className="kpi-value">
            {formatMoney(kpis.totalPendingDebt)}
          </strong>
          <span className="kpi-meta">
            {kpis.pendingChargesCount} cargos · Vencido:{" "}
            {formatMoney(kpis.overdueDebt)}
          </span>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Asistencia general</span>
          <strong className="kpi-value">{kpis.studentAttendancePercent}%</strong>
          <span className="kpi-meta">
            {kpis.attendanceRecordsCount} registros evaluados
          </span>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Promedios generales</span>
          <strong className="kpi-value">{kpis.overallAverage20} / 20</strong>
          <span className="kpi-meta">
            Prácticas: {kpis.practicesAverage20} · Exámenes:{" "}
            {kpis.examsAverage20}
          </span>
        </article>
      </div>

      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${subTab === "overview" ? "is-active" : ""}`}
          onClick={() => setSubTab("overview")}
        >
          Ingresos, deudas y asistencia
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "academic" ? "is-active" : ""}`}
          onClick={() => setSubTab("academic")}
        >
          Mejores estudiantes, simulacros y asignaturas
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "cycles" ? "is-active" : ""}`}
          onClick={() => setSubTab("cycles")}
        >
          Comparación entre ciclos ({report.cycleComparison.length})
        </button>
      </div>

      {subTab === "overview" && (
        <div className="admin-stack">
          <div className="dashboard-grid">
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h3>Ingresos por periodo académico</h3>
                  <p className="subtitle">
                    Recaudación confirmada frente a cartera pendiente por periodo.
                  </p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Periodo</th>
                      <th>Operaciones</th>
                      <th>Ingresos</th>
                      <th>Por cobrar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.periodIncomeRows.map((p) => (
                      <tr key={p.period_id}>
                        <td>
                          <strong>{p.name}</strong>
                          <div className="cell-sub">
                            <code>{p.code}</code>
                            {p.is_current ? " · Actual" : ""}
                          </div>
                        </td>
                        <td>{p.operationsCount}</td>
                        <td>
                          <strong>{formatMoney(p.collected)}</strong>
                        </td>
                        <td>{formatMoney(p.pendingDebt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel">
              <div className="panel-header">
                <div>
                  <h3>Asistencia por sección</h3>
                  <p className="subtitle">
                    Porcentaje de asistencia estudiantil consolidado.
                  </p>
                </div>
              </div>
              <div className="breakdown-list">
                {report.sectionAttendance.map((sec) => (
                  <div key={sec.section_id} className="subject-bar-card">
                    <div className="subject-bar-head">
                      <strong>
                        {sec.section_name} ({sec.shift})
                      </strong>
                      <span>
                        <strong>{sec.attendancePercent}%</strong> ({sec.sessionsCount}{" "}
                        sesiones)
                      </span>
                    </div>
                    <div className="workload-bar-track">
                      <div
                        className={`workload-bar-fill ${
                          sec.attendancePercent < 80 ? "is-over" : ""
                        }`}
                        style={{
                          width: `${Math.min(100, sec.attendancePercent)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
                {report.sectionAttendance.length === 0 && (
                  <p className="subtitle">
                    Aún no hay sesiones de asistencia registradas.
                  </p>
                )}
              </div>
            </section>
          </div>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h3>Deudas pendientes priorizadas</h3>
                <p className="subtitle">
                  Cargos por matrícula y pensión con saldo pendiente por cobrar.
                </p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cargo</th>
                    <th>Estudiante</th>
                    <th>Concepto</th>
                    <th>Vencimiento</th>
                    <th>Saldo pendiente</th>
                  </tr>
                </thead>
                <tbody>
                  {report.pendingCharges.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <code>{c.charge_code}</code>
                      </td>
                      <td>
                        <strong>{c.students?.full_name}</strong>
                        <div className="cell-sub">
                          <code>{c.students?.student_code}</code>
                        </div>
                      </td>
                      <td>{c.title}</td>
                      <td>{c.due_date}</td>
                      <td>
                        <strong>{formatMoney(c.balance_amount)}</strong>
                      </td>
                    </tr>
                  ))}
                  {report.pendingCharges.length === 0 && (
                    <tr>
                      <td colSpan={5} className="empty-cell">
                        No hay deudas pendientes registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {subTab === "academic" && (
        <div className="admin-stack">
          <div className="dashboard-grid">
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h3>Mejores estudiantes</h3>
                  <p className="subtitle">
                    Top 10 según promedio ponderado general (0–20).
                  </p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Puesto</th>
                      <th>Estudiante</th>
                      <th>Sección</th>
                      <th>Prom. General</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.topStudents.map((st) => (
                      <tr key={st.student_id}>
                        <td>
                          <span
                            className={`badge ${
                              st.rank === 1
                                ? "badge-current"
                                : st.rank <= 3
                                ? "badge-active"
                                : "badge-planned"
                            }`}
                          >
                            #{st.rank}
                          </span>
                        </td>
                        <td>
                          <strong>{st.full_name}</strong>
                          <div className="cell-sub">
                            <code>{st.student_code}</code>
                          </div>
                        </td>
                        <td>{st.section_name}</td>
                        <td>
                          <strong>{st.overallAvg} / 20</strong> ({st.overallPercent}
                          %)
                        </td>
                      </tr>
                    ))}
                    {report.topStudents.length === 0 && (
                      <tr>
                        <td colSpan={4} className="empty-cell">
                          Sin calificaciones suficientes todavía.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel">
              <div className="panel-header">
                <div>
                  <h3>Rendimiento por asignatura</h3>
                  <p className="subtitle">
                    Promedio institucional y precisión en evaluaciones.
                  </p>
                </div>
              </div>
              <div className="breakdown-list">
                {report.subjectPerformance.map((sub) => (
                  <div key={sub.course_id} className="subject-bar-card">
                    <div className="subject-bar-head">
                      <strong>{sub.course_name}</strong>
                      <span>
                        <strong>{sub.avg20} / 20</strong> ({sub.accuracyPercent}%)
                      </span>
                    </div>
                    <div className="workload-bar-track">
                      <div
                        className={`workload-bar-fill ${
                          sub.accuracyPercent < 65 ? "is-over" : ""
                        }`}
                        style={{
                          width: `${Math.min(100, sub.accuracyPercent)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
                {report.subjectPerformance.length === 0 && (
                  <p className="subtitle">
                    Sin evaluaciones por asignatura registradas.
                  </p>
                )}
              </div>
            </section>
          </div>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h3>Resultados de simulacros y evaluaciones</h3>
                <p className="subtitle">
                  Participación, puntaje promedio y primer puesto por examen.
                </p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Examen / Simulacro</th>
                    <th>Ciclo</th>
                    <th>Intentos</th>
                    <th>Puntaje promedio</th>
                    <th>% Logro promedio</th>
                    <th>Mejor estudiante</th>
                  </tr>
                </thead>
                <tbody>
                  {report.simulacroResults.map((sim) => (
                    <tr key={sim.exam_id}>
                      <td>
                        <strong>{sim.title}</strong>
                        <div className="cell-sub">{sim.exam_type}</div>
                      </td>
                      <td>{sim.cycle_name}</td>
                      <td>{sim.attemptsCount}</td>
                      <td>
                        {sim.attemptsCount > 0
                          ? `${sim.avgScore} / ${sim.maxPossible}`
                          : "—"}
                      </td>
                      <td>
                        <span className="pill">{sim.avgPercent}%</span>
                      </td>
                      <td>{sim.topStudent}</td>
                    </tr>
                  ))}
                  {report.simulacroResults.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty-cell">
                        No hay simulacros registrados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {subTab === "cycles" && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Comparación entre ciclos académicos</h3>
              <p className="subtitle">
                Evolución comparativa de matrícula, ingresos, cartera, asistencia y rendimiento académico.
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ciclo académico</th>
                  <th>Periodo</th>
                  <th>Matriculados</th>
                  <th>Secciones</th>
                  <th>Ingresos</th>
                  <th>Deudas pendientes</th>
                  <th>Asistencia</th>
                  <th>Promedio /20</th>
                  <th>Simulacros %</th>
                </tr>
              </thead>
              <tbody>
                {report.cycleComparison.map((cyc) => (
                  <tr key={cyc.cycle_id}>
                    <td>
                      <strong>{cyc.name}</strong>
                      <div className="cell-sub">
                        <code>{cyc.code}</code> · {cyc.status}
                      </div>
                    </td>
                    <td>{cyc.period_code}</td>
                    <td>
                      <strong>{cyc.enrolledStudents}</strong>
                    </td>
                    <td>{cyc.sectionsCount}</td>
                    <td>
                      <strong>{formatMoney(cyc.collectedIncome)}</strong>
                    </td>
                    <td>{formatMoney(cyc.pendingDebt)}</td>
                    <td>{cyc.attendancePercent}%</td>
                    <td>
                      <strong>{cyc.average20}</strong>
                    </td>
                    <td>
                      <span className="pill">{cyc.simulacroAvgPercent}%</span>
                    </td>
                  </tr>
                ))}
                {report.cycleComparison.length === 0 && (
                  <tr>
                    <td colSpan={9} className="empty-cell">
                      No hay ciclos académicos configurados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
