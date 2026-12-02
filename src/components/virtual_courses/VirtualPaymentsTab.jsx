import { useMemo, useState } from "react";
import {
  VIRTUAL_PAYMENT_METHOD_OPTIONS,
  submitVirtualPayment,
  updateVirtualEnrollmentAccess,
  updateVirtualPaymentStatus,
} from "../../services/virtualCoursesService";

export default function VirtualPaymentsTab({
  payments,
  enrollments,
  canManageTreasury,
  onReload,
}) {
  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("yape");
  const [amount, setAmount] = useState("");
  const [operationReference, setOperationReference] = useState("");
  const [notes, setNotes] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredPayments = useMemo(
    () =>
      payments.filter(
        (p) => statusFilter === "all" || p.payment_status === statusFilter
      ),
    [payments, statusFilter]
  );

  const selectedEnrollment = enrollments.find(
    (e) => e.id === selectedEnrollmentId
  );

  async function handleRegisterPayment(e) {
    e.preventDefault();
    if (!selectedEnrollment) return;
    setBusyId("create");
    setError("");
    setFeedback("");
    try {
      await submitVirtualPayment({
        enrollmentId: selectedEnrollment.id,
        courseId: selectedEnrollment.course_id,
        studentId: selectedEnrollment.student_id,
        amount:
          amount !== ""
            ? Number(amount)
            : Number(selectedEnrollment.virtual_courses?.price || 0),
        currency: selectedEnrollment.virtual_courses?.currency || "PEN",
        paymentMethod,
        operationReference,
        notes,
        autoVerify: canManageTreasury,
      });
      setOperationReference("");
      setNotes("");
      setFeedback(
        "Pago virtual registrado y acceso al aula virtual habilitado."
      );
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleVerify(payment, nextStatus) {
    setBusyId(payment.id);
    setError("");
    setFeedback("");
    try {
      await updateVirtualPaymentStatus(payment.id, nextStatus);
      setFeedback(
        nextStatus === "verificado"
          ? `Pago ${payment.payment_code} verificado y acceso desbloqueado automáticamente.`
          : `Pago ${payment.payment_code} marcado como ${nextStatus}.`
      );
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="admin-stack">
      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      {canManageTreasury && (
        <form onSubmit={handleRegisterPayment} className="panel">
          <h3>Registrar pago virtual y habilitar acceso</h3>
          <p className="subtitle">
            Registra un abono verificado para desbloquear automáticamente el
            acceso del estudiante al Aula virtual.
          </p>
          <div className="form-grid" style={{ marginTop: "0.75rem" }}>
            <label>
              <span>Inscripción virtual *</span>
              <select
                required
                value={selectedEnrollmentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedEnrollmentId(id);
                  const found = enrollments.find((x) => x.id === id);
                  if (found) {
                    setAmount(String(found.virtual_courses?.price ?? 0));
                  }
                }}
              >
                <option value="">Seleccionar inscripción...</option>
                {enrollments.map((enr) => (
                  <option key={enr.id} value={enr.id}>
                    {enr.enrollment_code} · {enr.students?.full_name} →{" "}
                    {enr.virtual_courses?.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Método de pago *</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                {VIRTUAL_PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Monto (PEN) *</span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <label>
              <span>N.° de operación / Voucher</span>
              <input
                value={operationReference}
                onChange={(e) => setOperationReference(e.target.value)}
                placeholder="OP-987654"
              />
            </label>
            <label className="full-span">
              <span>Observaciones</span>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          </div>
          <div className="modal-actions" style={{ marginTop: "0.75rem" }}>
            <button
              type="submit"
              className="btn-primary btn-compact"
              disabled={busyId === "create"}
            >
              {busyId === "create"
                ? "Registrando..."
                : "Registrar y verificar pago"}
            </button>
          </div>
        </form>
      )}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Control de pagos virtuales y acceso ({filteredPayments.length})</h3>
            <p className="subtitle">
              Verifica comprobantes enviados por estudiantes para habilitar su
              acceso o revocarlo en caso de reembolso.
            </p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Todos los pagos</option>
            <option value="pendiente_verificacion">Pendientes de verificación</option>
            <option value="verificado">Verificados</option>
            <option value="rechazado">Rechazados</option>
            <option value="reembolsado">Reembolsados</option>
          </select>
        </div>

        <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Pago</th>
                <th>Estudiante / Inscripción</th>
                <th>Curso</th>
                <th>Método y ref.</th>
                <th>Monto</th>
                <th>Estado</th>
                <th>Control de acceso</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.payment_code}</strong>
                  </td>
                  <td>
                    <div>{p.students?.full_name || "Estudiante"}</div>
                    <small className="subtitle">
                      {p.virtual_enrollments?.enrollment_code}
                    </small>
                  </td>
                  <td>{p.virtual_courses?.title}</td>
                  <td>
                    <div>{p.payment_method}</div>
                    <small className="subtitle">
                      {p.operation_reference || "Sin referencia"}
                    </small>
                    {p.receipt_url && (
                      <div>
                        <a
                          href={p.receipt_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Ver comprobante
                        </a>
                      </div>
                    )}
                  </td>
                  <td>
                    <strong>
                      {p.currency} {Number(p.amount).toFixed(2)}
                    </strong>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        p.payment_status === "verificado"
                          ? "badge-active"
                          : p.payment_status === "pendiente_verificacion"
                            ? "badge-pending"
                            : "badge-danger"
                      }`}
                    >
                      {p.payment_status}
                    </span>
                  </td>
                  <td>
                    {canManageTreasury && (
                      <div className="row-actions">
                        {p.payment_status !== "verificado" && (
                          <button
                            type="button"
                            className="btn-primary btn-xs"
                            disabled={busyId === p.id}
                            onClick={() => handleVerify(p, "verificado")}
                          >
                            Verificar y dar acceso
                          </button>
                        )}
                        {p.payment_status === "pendiente_verificacion" && (
                          <button
                            type="button"
                            className="btn-danger btn-xs"
                            disabled={busyId === p.id}
                            onClick={() => handleVerify(p, "rechazado")}
                          >
                            Rechazar
                          </button>
                        )}
                        {p.payment_status === "verificado" && (
                          <button
                            type="button"
                            className="btn-secondary btn-xs"
                            disabled={busyId === p.id}
                            onClick={async () => {
                              setBusyId(p.id);
                              try {
                                await updateVirtualEnrollmentAccess(
                                  p.enrollment_id,
                                  {
                                    accessGranted:
                                      !p.virtual_enrollments?.access_granted,
                                  }
                                );
                                await onReload();
                              } catch (err) {
                                setError(err.message);
                              } finally {
                                setBusyId("");
                              }
                            }}
                          >
                            {p.virtual_enrollments?.access_granted
                              ? "Pausar acceso"
                              : "Restaurar acceso"}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No hay pagos virtuales registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
