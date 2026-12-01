import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CHARGE_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  fetchTreasuryBundle,
  formatMoney,
} from "../../services/treasuryService";

export default function StudentPaymentsSection({ studentId }) {
  const [bundle, setBundle] = useState({ charges: [], payments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchTreasuryBundle(studentId);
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

  const totals = useMemo(() => {
    const pending = bundle.charges
      .filter((c) => ["pendiente", "parcial"].includes(c.status))
      .reduce((sum, c) => sum + (Number(c.balance_amount) || 0), 0);
    const paid = bundle.payments
      .filter((p) => p.operation_status === "confirmado")
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    return { pending, paid };
  }, [bundle]);

  if (loading) {
    return (
      <div className="panel panel-state">
        Cargando mi estado de cuenta y pagos...
      </div>
    );
  }

  return (
    <div className="admin-stack">
      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Saldo pendiente por pagar</span>
          <strong className="kpi-value">{formatMoney(totals.pending)}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Total pagado</span>
          <strong className="kpi-value">{formatMoney(totals.paid)}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Cargos registrados</span>
          <strong className="kpi-value">{bundle.charges.length}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Comprobantes emitidos</span>
          <strong className="kpi-value">{bundle.payments.length}</strong>
        </article>
      </div>

      <section className="panel">
        <h3>Mis matrículas, pensiones y deudas pendientes</h3>
        <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Cargo</th>
                <th>Vencimiento</th>
                <th>Neto</th>
                <th>Pagado</th>
                <th>Saldo</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {bundle.charges.map((c) => (
                <tr key={c.id}>
                  <td>
                    <code>{c.charge_code}</code> · <strong>{c.title}</strong>
                  </td>
                  <td>{c.due_date}</td>
                  <td>{formatMoney(c.net_amount)}</td>
                  <td>{formatMoney(c.paid_amount)}</td>
                  <td>
                    <strong>{formatMoney(c.balance_amount)}</strong>
                  </td>
                  <td>
                    <span className="pill">
                      {CHARGE_STATUS_OPTIONS.find((s) => s.value === c.status)
                        ?.label || c.status}
                    </span>
                  </td>
                </tr>
              ))}
              {bundle.charges.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    No tienes cargos pendientes registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h3>Mi historial de pagos</h3>
        <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Recibo</th>
                <th>Fecha</th>
                <th>Concepto</th>
                <th>Método</th>
                <th>Monto</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {bundle.payments.map((p) => (
                <tr key={p.id}>
                  <td>
                    <code>{p.receipt_number}</code>
                  </td>
                  <td>{new Date(p.payment_date).toLocaleString("es-CO")}</td>
                  <td>{p.student_charges?.title}</td>
                  <td>
                    {PAYMENT_METHOD_OPTIONS.find(
                      (m) => m.value === p.payment_method
                    )?.label || p.payment_method}
                  </td>
                  <td>
                    <strong>{formatMoney(p.amount)}</strong>
                  </td>
                  <td>
                    <span className="pill">{p.operation_status}</span>
                  </td>
                </tr>
              ))}
              {bundle.payments.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    Sin comprobantes de pago registrados todavía.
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
