import { useMemo, useState } from "react";
import {
  CONCEPT_TYPE_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  buildIncomeReport,
  formatMoney,
} from "../../services/treasuryService";

export default function IncomeReportsTab({ payments, charges }) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const report = useMemo(
    () => buildIncomeReport(payments, charges, dateFrom, dateTo),
    [payments, charges, dateFrom, dateTo]
  );

  function handleExportCsv() {
    const rows = [
      ["Concepto", "Total Ingresos"],
      ...report.byConcept.map((c) => [
        CONCEPT_TYPE_OPTIONS.find((o) => o.value === c.concept)?.label ||
          c.concept,
        c.total.toFixed(2),
      ]),
      [],
      ["Método de Pago", "Total Ingresos"],
      ...report.byMethod.map((m) => [
        PAYMENT_METHOD_OPTIONS.find((o) => o.value === m.method)?.label ||
          m.method,
        m.total.toFixed(2),
      ]),
    ];

    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "reporte_ingresos_caja.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="admin-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Reportes de ingresos y cartera</h3>
            <p className="subtitle">
              Consolidado de ingresos confirmados por concepto, método de pago y día.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary btn-compact"
            onClick={handleExportCsv}
          >
            Exportar CSV
          </button>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <input
              type="date"
              aria-label="Desde"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <input
              type="date"
              aria-label="Hasta"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>

        <div className="kpi-grid">
          <article className="kpi-card">
            <span className="kpi-label">Ingresos cobrados</span>
            <strong className="kpi-value">
              {formatMoney(report.totalIncome)}
            </strong>
            <span className="kpi-meta">
              {report.operationsCount} operaciones confirmadas
            </span>
          </article>
          <article className="kpi-card">
            <span className="kpi-label">Deudas pendientes</span>
            <strong className="kpi-value">
              {formatMoney(report.totalPendingDebt)}
            </strong>
            <span className="kpi-meta">Cartera total por cobrar</span>
          </article>
          <article className="kpi-card">
            <span className="kpi-label">Deudas vencidas</span>
            <strong className="kpi-value">
              {formatMoney(report.overdueDebt)}
            </strong>
            <span className="kpi-meta">Fecha de vencimiento superada</span>
          </article>
          <article className="kpi-card">
            <span className="kpi-label">Días con movimiento</span>
            <strong className="kpi-value">{report.byDay.length}</strong>
            <span className="kpi-meta">Jornadas de caja registradas</span>
          </article>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <h3>Ingresos por concepto</h3>
          <div className="breakdown-list" style={{ marginTop: "0.85rem" }}>
            {report.byConcept.map((row) => (
              <div key={row.concept} className="breakdown-row">
                <strong>
                  {CONCEPT_TYPE_OPTIONS.find((o) => o.value === row.concept)
                    ?.label || row.concept}
                </strong>
                <span className="pill">{formatMoney(row.total)}</span>
              </div>
            ))}
            {report.byConcept.length === 0 && (
              <p className="subtitle">Sin ingresos en el rango seleccionado.</p>
            )}
          </div>
        </section>

        <section className="panel">
          <h3>Ingresos por método de pago</h3>
          <div className="breakdown-list" style={{ marginTop: "0.85rem" }}>
            {report.byMethod.map((row) => (
              <div key={row.method} className="breakdown-row">
                <strong>
                  {PAYMENT_METHOD_OPTIONS.find((o) => o.value === row.method)
                    ?.label || row.method}
                </strong>
                <span className="pill">{formatMoney(row.total)}</span>
              </div>
            ))}
            {report.byMethod.length === 0 && (
              <p className="subtitle">Sin ingresos en el rango seleccionado.</p>
            )}
          </div>
        </section>
      </div>

      <section className="panel">
        <h3>Ingresos diarios de caja</h3>
        <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Total recaudado</th>
              </tr>
            </thead>
            <tbody>
              {report.byDay.map((row) => (
                <tr key={row.day}>
                  <td>{row.day}</td>
                  <td>
                    <strong>{formatMoney(row.total)}</strong>
                  </td>
                </tr>
              ))}
              {report.byDay.length === 0 && (
                <tr>
                  <td colSpan={2} className="empty-cell">
                    Sin movimientos diarios registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
