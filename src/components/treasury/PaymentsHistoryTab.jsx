import { useMemo, useState } from "react";
import {
  PAYMENT_METHOD_OPTIONS,
  formatMoney,
  voidPaymentOperation,
} from "../../services/treasuryService";

export default function PaymentsHistoryTab({ payments, onReload }) {
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      const matchSearch =
        !q ||
        (p.receipt_number || "").toLowerCase().includes(q) ||
        (p.operation_reference || "").toLowerCase().includes(q) ||
        (p.students?.full_name || "").toLowerCase().includes(q) ||
        (p.student_charges?.charge_code || "").toLowerCase().includes(q);
      const matchMethod =
        methodFilter === "all" || p.payment_method === methodFilter;
      return matchSearch && matchMethod;
    });
  }, [payments, search, methodFilter]);

  async function handleVoid(payment) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await voidPaymentOperation(payment.id);
      await onReload();
      setFeedback(
        `Comprobante ${payment.receipt_number} anulado y saldo restaurado.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Registro de operaciones e historial de pagos</h3>
          <p className="subtitle">
            Comprobantes emitidos (`REC-...`), métodos de pago y anulaciones con recálculo automático.
          </p>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-filters">
          <input
            type="search"
            placeholder="Buscar por recibo REC, referencia, cargo o estudiante..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
          >
            <option value="all">Todos los métodos</option>
            {PAYMENT_METHOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Recibo / Fecha</th>
              <th>Estudiante</th>
              <th>Cargo cancelado</th>
              <th>Método / Referencia</th>
              <th>Caja</th>
              <th>Monto</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredPayments.map((p) => (
              <tr key={p.id}>
                <td>
                  <code>{p.receipt_number}</code>
                  <div className="cell-sub">
                    {new Date(p.payment_date).toLocaleString("es-CO")}
                  </div>
                </td>
                <td>
                  <strong>{p.students?.full_name}</strong>
                  <div className="cell-sub">
                    <code>{p.students?.student_code}</code>
                  </div>
                </td>
                <td>
                  <strong>{p.student_charges?.title}</strong>
                  <div className="cell-sub">
                    <code>{p.student_charges?.charge_code}</code>
                  </div>
                </td>
                <td>
                  <div>
                    {PAYMENT_METHOD_OPTIONS.find(
                      (m) => m.value === p.payment_method
                    )?.label || p.payment_method}
                  </div>
                  {p.operation_reference && (
                    <div className="cell-sub">
                      Ref: <code>{p.operation_reference}</code>
                    </div>
                  )}
                </td>
                <td>{p.cash_register_box}</td>
                <td>
                  <strong>{formatMoney(p.amount)}</strong>
                </td>
                <td>
                  <span
                    className={`badge ${
                      p.operation_status === "confirmado"
                        ? "badge-active"
                        : "badge-suspended"
                    }`}
                  >
                    {p.operation_status}
                  </span>
                </td>
                <td>
                  {p.operation_status === "confirmado" && (
                    <button
                      type="button"
                      className="btn-danger btn-xs"
                      disabled={saving}
                      onClick={() => handleVoid(p)}
                    >
                      Anular
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {filteredPayments.length === 0 && (
              <tr>
                <td colSpan={8} className="empty-cell">
                  No hay operaciones de pago registradas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
