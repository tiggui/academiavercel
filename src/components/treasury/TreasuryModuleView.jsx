import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildIncomeReport,
  fetchTreasuryBundle,
  formatMoney,
} from "../../services/treasuryService";
import ChargesDebtsTab from "./ChargesDebtsTab";
import PaymentsHistoryTab from "./PaymentsHistoryTab";
import DiscountsScholarshipsTab from "./DiscountsScholarshipsTab";
import IncomeReportsTab from "./IncomeReportsTab";

export default function TreasuryModuleView({ currentUserId }) {
  const [subTab, setSubTab] = useState("charges");
  const [bundle, setBundle] = useState({
    charges: [],
    payments: [],
    discounts: [],
    students: [],
    enrollments: [],
    cycles: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchTreasuryBundle();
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

  const summary = useMemo(
    () => buildIncomeReport(bundle.payments, bundle.charges),
    [bundle.payments, bundle.charges]
  );

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Ingresos totales</span>
          <strong className="kpi-value">
            {formatMoney(summary.totalIncome)}
          </strong>
          <span className="kpi-meta">
            {summary.operationsCount} pagos confirmados
          </span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Deudas pendientes</span>
          <strong className="kpi-value">
            {formatMoney(summary.totalPendingDebt)}
          </strong>
          <span className="kpi-meta">Matrículas y pensiones por cobrar</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Cartera vencida</span>
          <strong className="kpi-value">
            {formatMoney(summary.overdueDebt)}
          </strong>
          <span className="kpi-meta">Cuotas vencidas al día de hoy</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Descuentos y becas</span>
          <strong className="kpi-value">
            {bundle.discounts.filter((d) => d.is_active).length}
          </strong>
          <span className="kpi-meta">Beneficios activos en catálogo</span>
        </article>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${subTab === "charges" ? "is-active" : ""}`}
          onClick={() => setSubTab("charges")}
        >
          Matrículas, pensiones y deudas ({bundle.charges.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "payments" ? "is-active" : ""}`}
          onClick={() => setSubTab("payments")}
        >
          Historial de pagos ({bundle.payments.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "discounts" ? "is-active" : ""}`}
          onClick={() => setSubTab("discounts")}
        >
          Descuentos y becas ({bundle.discounts.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "reports" ? "is-active" : ""}`}
          onClick={() => setSubTab("reports")}
        >
          Reportes de ingresos
        </button>
      </div>

      {loading ? (
        <div className="panel panel-state">Cargando Caja y Pagos...</div>
      ) : (
        <>
          {subTab === "charges" && (
            <ChargesDebtsTab
              charges={bundle.charges}
              discounts={bundle.discounts}
              students={bundle.students}
              enrollments={bundle.enrollments}
              cycles={bundle.cycles}
              currentUserId={currentUserId}
              onReload={loadAll}
            />
          )}

          {subTab === "payments" && (
            <PaymentsHistoryTab
              payments={bundle.payments}
              onReload={loadAll}
            />
          )}

          {subTab === "discounts" && (
            <DiscountsScholarshipsTab
              discounts={bundle.discounts}
              onReload={loadAll}
            />
          )}

          {subTab === "reports" && (
            <IncomeReportsTab
              payments={bundle.payments}
              charges={bundle.charges}
            />
          )}
        </>
      )}
    </div>
  );
}
