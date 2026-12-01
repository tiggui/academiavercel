import { useMemo, useState } from "react";
import {
  CHARGE_STATUS_OPTIONS,
  CONCEPT_TYPE_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  calculateDiscountAmount,
  cancelStudentCharge,
  formatMoney,
  generateInstallmentCharges,
  recordPaymentOperation,
  saveStudentCharge,
} from "../../services/treasuryService";

const STATUS_BADGE = {
  pendiente: "badge-current",
  parcial: "badge-planned",
  pagado: "badge-active",
  becado: "badge-active",
  anulado: "badge-inactive",
};

export default function ChargesDebtsTab({
  charges,
  discounts,
  students,
  enrollments,
  cycles,
  currentUserId,
  onReload,
}) {
  const [search, setSearch] = useState("");
  const [conceptFilter, setConceptFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [onlyPending, setOnlyPending] = useState(false);

  const [chargeModal, setChargeModal] = useState(null);
  const [planModal, setPlanModal] = useState(null);
  const [payModal, setPayModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const today = new Date().toISOString().slice(0, 10);

  const filteredCharges = useMemo(() => {
    const q = search.trim().toLowerCase();
    return charges.filter((c) => {
      const matchSearch =
        !q ||
        (c.charge_code || "").toLowerCase().includes(q) ||
        (c.title || "").toLowerCase().includes(q) ||
        (c.students?.full_name || "").toLowerCase().includes(q) ||
        (c.students?.student_code || "").toLowerCase().includes(q);
      const matchConcept =
        conceptFilter === "all" || c.concept_type === conceptFilter;
      const matchStatus =
        statusFilter === "all" || c.status === statusFilter;
      const matchPending =
        !onlyPending || ["pendiente", "parcial"].includes(c.status);
      return matchSearch && matchConcept && matchStatus && matchPending;
    });
  }, [charges, search, conceptFilter, statusFilter, onlyPending]);

  function openNewChargeModal() {
    const firstStudent = students[0];
    setError("");
    setFeedback("");
    setChargeModal({
      id: null,
      student_id: firstStudent?.id || "",
      enrollment_id: "",
      cycle_id: cycles[0]?.id || "",
      concept_type: "pension",
      title: "",
      installment_number: "",
      due_date: today,
      base_amount: 300,
      discount_id: "",
      discount_amount: 0,
      notes: "",
    });
  }

  function openPlanModal() {
    const firstStudent = students[0];
    const studentEnrollment = enrollments.find(
      (e) => e.student_id === firstStudent?.id
    );
    setError("");
    setFeedback("");
    setPlanModal({
      student_id: firstStudent?.id || "",
      enrollment_id: studentEnrollment?.id || "",
      cycle_id: studentEnrollment?.cycle_id || cycles[0]?.id || "",
      includeMatricula: true,
      matriculaAmount: 200,
      pensionCount: 4,
      pensionAmount: 350,
      firstDueDate: today,
      discount_id: "",
    });
  }

  async function handleSaveCharge(event) {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (!chargeModal.student_id || !chargeModal.title.trim()) {
      setError("Estudiante y concepto son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveStudentCharge(chargeModal, currentUserId);
      setChargeModal(null);
      await onReload();
      setFeedback(`Cargo ${saved.charge_code} guardado correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleGeneratePlan(event) {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (!planModal.student_id) {
      setError("Selecciona un estudiante.");
      return;
    }

    const chosenDiscount =
      discounts.find((d) => d.id === planModal.discount_id) || null;

    setSaving(true);
    try {
      const created = await generateInstallmentCharges(
        { ...planModal, discount: chosenDiscount },
        currentUserId
      );
      setPlanModal(null);
      await onReload();
      setFeedback(`Se generaron ${created.length} cargos en el cronograma.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordPayment(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    const amt = Number(payModal.amount);
    if (!amt || amt <= 0) {
      setError("El monto a pagar debe ser mayor a 0.");
      return;
    }
    if (amt > Number(payModal.balanceAmount)) {
      setError(
        `El monto supera el saldo pendiente (${formatMoney(payModal.balanceAmount)}).`
      );
      return;
    }

    setSaving(true);
    try {
      const tx = await recordPaymentOperation(payModal, currentUserId);
      setPayModal(null);
      await onReload();
      setFeedback(
        `Operación ${tx.receipt_number} registrada por ${formatMoney(tx.amount)}.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelCharge(charge) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await cancelStudentCharge(charge.id);
      await onReload();
      setFeedback(`Cargo ${charge.charge_code} anulado.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Matrículas, pensiones y deudas pendientes</h3>
            <p className="subtitle">
              Emite cargos con descuentos/becas y registra pagos completos o parciales.
            </p>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="btn-secondary btn-compact"
              disabled={students.length === 0}
              onClick={openPlanModal}
            >
              + Generar plan de cuotas
            </button>
            <button
              type="button"
              className="btn-primary btn-compact"
              disabled={students.length === 0}
              onClick={openNewChargeModal}
            >
              + Cargo individual
            </button>
          </div>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <input
              type="search"
              placeholder="Buscar por código CAR, estudiante o concepto..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={conceptFilter}
              onChange={(e) => setConceptFilter(e.target.value)}
            >
              <option value="all">Todos los conceptos</option>
              {CONCEPT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Todos los estados</option>
              {CHARGE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <label className="checkbox-label" style={{ alignSelf: "center" }}>
              <input
                type="checkbox"
                checked={onlyPending}
                onChange={(e) => setOnlyPending(e.target.checked)}
              />
              <span>Solo deudas pendientes</span>
            </label>
          </div>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Cargo</th>
                <th>Estudiante</th>
                <th>Concepto / Vencimiento</th>
                <th>Base / Descuento</th>
                <th>Neto / Pagado</th>
                <th>Saldo pendiente</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredCharges.map((c) => {
                const isOverdue =
                  ["pendiente", "parcial"].includes(c.status) &&
                  c.due_date < today;
                return (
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
                    <td>
                      <strong>{c.title}</strong>
                      <div className="cell-sub">
                        {CONCEPT_TYPE_OPTIONS.find(
                          (o) => o.value === c.concept_type
                        )?.label || c.concept_type}{" "}
                        · Vence: {c.due_date}
                        {isOverdue && (
                          <span className="overdue-tag"> · Vencido</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div>{formatMoney(c.base_amount)}</div>
                      {Number(c.discount_amount) > 0 && (
                        <div className="cell-sub">
                          −{formatMoney(c.discount_amount)}{" "}
                          {c.discounts_scholarships?.code
                            ? `(${c.discounts_scholarships.code})`
                            : ""}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>{formatMoney(c.net_amount)}</strong>
                      <div className="cell-sub">
                        Pagado: {formatMoney(c.paid_amount)}
                      </div>
                    </td>
                    <td>
                      <strong>{formatMoney(c.balance_amount)}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          STATUS_BADGE[c.status] || "badge-planned"
                        }`}
                      >
                        {CHARGE_STATUS_OPTIONS.find((s) => s.value === c.status)
                          ?.label || c.status}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        {["pendiente", "parcial"].includes(c.status) && (
                          <button
                            type="button"
                            className="btn-primary btn-xs"
                            onClick={() => {
                              setError("");
                              setFeedback("");
                              setPayModal({
                                charge_id: c.id,
                                student_id: c.student_id,
                                studentName: c.students?.full_name,
                                chargeTitle: `${c.charge_code} · ${c.title}`,
                                balanceAmount: c.balance_amount,
                                amount: c.balance_amount,
                                payment_method: "efectivo",
                                operation_reference: "",
                                cash_register_box: "Caja Principal",
                                notes: "",
                              });
                            }}
                          >
                            Cobrar
                          </button>
                        )}
                        {c.status !== "anulado" &&
                          Number(c.paid_amount) === 0 && (
                            <button
                              type="button"
                              className="btn-danger btn-xs"
                              disabled={saving}
                              onClick={() => handleCancelCharge(c)}
                            >
                              Anular
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredCharges.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty-cell">
                    No hay cargos registrados con los filtros actuales.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {chargeModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <h3>Nuevo cargo económico</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setChargeModal(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSaveCharge}>
              <div className="field-row">
                <div className="field">
                  <label>Estudiante *</label>
                  <select
                    value={chargeModal.student_id}
                    onChange={(e) =>
                      setChargeModal((p) => ({
                        ...p,
                        student_id: e.target.value,
                      }))
                    }
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student_code} · {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Concepto *</label>
                  <select
                    value={chargeModal.concept_type}
                    onChange={(e) =>
                      setChargeModal((p) => ({
                        ...p,
                        concept_type: e.target.value,
                      }))
                    }
                  >
                    {CONCEPT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Descripción / Título *</label>
                  <input
                    type="text"
                    placeholder="Ej. Pensión Octubre 2026"
                    value={chargeModal.title}
                    onChange={(e) =>
                      setChargeModal((p) => ({ ...p, title: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Fecha de vencimiento *</label>
                  <input
                    type="date"
                    value={chargeModal.due_date}
                    onChange={(e) =>
                      setChargeModal((p) => ({
                        ...p,
                        due_date: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Monto base *</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={chargeModal.base_amount}
                    onChange={(e) => {
                      const nextBase = e.target.value;
                      const disc = discounts.find(
                        (d) => d.id === chargeModal.discount_id
                      );
                      setChargeModal((p) => ({
                        ...p,
                        base_amount: nextBase,
                        discount_amount: disc
                          ? calculateDiscountAmount(nextBase, disc)
                          : p.discount_amount,
                      }));
                    }}
                  />
                </div>
                <div className="field">
                  <label>Descuento o beca</label>
                  <select
                    value={chargeModal.discount_id}
                    onChange={(e) => {
                      const disc = discounts.find(
                        (d) => d.id === e.target.value
                      );
                      setChargeModal((p) => ({
                        ...p,
                        discount_id: e.target.value,
                        discount_amount: disc
                          ? calculateDiscountAmount(p.base_amount, disc)
                          : 0,
                      }));
                    }}
                  >
                    <option value="">Sin descuento / beca</option>
                    {discounts
                      .filter((d) => d.is_active)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} (
                          {d.discount_mode === "porcentaje"
                            ? `${d.discount_value}%`
                            : formatMoney(d.discount_value)}
                          )
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Monto de descuento</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={chargeModal.discount_amount}
                    onChange={(e) =>
                      setChargeModal((p) => ({
                        ...p,
                        discount_amount: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Neto a cobrar</label>
                  <input
                    type="text"
                    disabled
                    value={formatMoney(
                      Math.max(
                        0,
                        Number(chargeModal.base_amount || 0) -
                          Number(chargeModal.discount_amount || 0)
                      )
                    )}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setChargeModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Crear cargo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {planModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <div>
                <h3>Generar plan de matrícula y pensiones</h3>
                <p className="subtitle">
                  Crea automáticamente el cargo de matrícula y las cuotas mensuales.
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setPlanModal(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleGeneratePlan}>
              <div className="field-row">
                <div className="field">
                  <label>Estudiante *</label>
                  <select
                    value={planModal.student_id}
                    onChange={(e) => {
                      const stId = e.target.value;
                      const enr = enrollments.find(
                        (item) => item.student_id === stId
                      );
                      setPlanModal((p) => ({
                        ...p,
                        student_id: stId,
                        enrollment_id: enr?.id || "",
                        cycle_id: enr?.cycle_id || p.cycle_id,
                      }));
                    }}
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student_code} · {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Ciclo académico</label>
                  <select
                    value={planModal.cycle_id}
                    onChange={(e) =>
                      setPlanModal((p) => ({ ...p, cycle_id: e.target.value }))
                    }
                  >
                    <option value="">General</option>
                    {cycles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Monto de matrícula</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={!planModal.includeMatricula}
                    value={planModal.matriculaAmount}
                    onChange={(e) =>
                      setPlanModal((p) => ({
                        ...p,
                        matriculaAmount: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Primer vencimiento</label>
                  <input
                    type="date"
                    value={planModal.firstDueDate}
                    onChange={(e) =>
                      setPlanModal((p) => ({
                        ...p,
                        firstDueDate: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={planModal.includeMatricula}
                  onChange={(e) =>
                    setPlanModal((p) => ({
                      ...p,
                      includeMatricula: e.target.checked,
                    }))
                  }
                />
                <span>Incluir cargo de matrícula</span>
              </label>

              <div className="field-row">
                <div className="field">
                  <label>Número de pensiones (cuotas)</label>
                  <input
                    type="number"
                    min={0}
                    max={12}
                    value={planModal.pensionCount}
                    onChange={(e) =>
                      setPlanModal((p) => ({
                        ...p,
                        pensionCount: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Monto por pensión</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={planModal.pensionAmount}
                    onChange={(e) =>
                      setPlanModal((p) => ({
                        ...p,
                        pensionAmount: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Aplicar beca o descuento</label>
                <select
                  value={planModal.discount_id}
                  onChange={(e) =>
                    setPlanModal((p) => ({ ...p, discount_id: e.target.value }))
                  }
                >
                  <option value="">Sin beneficio</option>
                  {discounts
                    .filter((d) => d.is_active)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.applies_to})
                      </option>
                    ))}
                </select>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPlanModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Generando..." : "Generar cronograma"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <div>
                <h3>Registrar operación de caja</h3>
                <p className="subtitle">
                  {payModal.studentName} · {payModal.chargeTitle}
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setPayModal(null)}
              >
                Cerrar
              </button>
            </header>

            <div className="alert alert-info">
              Saldo pendiente actual:{" "}
              <strong>{formatMoney(payModal.balanceAmount)}</strong>. Puedes
              ingresar un monto menor para registrar un{" "}
              <strong>pago parcial</strong>.
            </div>

            <form className="registration-form" onSubmit={handleRecordPayment}>
              <div className="field-row">
                <div className="field">
                  <label>Monto a cobrar *</label>
                  <input
                    type="number"
                    min={0.01}
                    max={payModal.balanceAmount}
                    step="0.01"
                    value={payModal.amount}
                    onChange={(e) =>
                      setPayModal((p) => ({ ...p, amount: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Método de pago *</label>
                  <select
                    value={payModal.payment_method}
                    onChange={(e) =>
                      setPayModal((p) => ({
                        ...p,
                        payment_method: e.target.value,
                      }))
                    }
                  >
                    {PAYMENT_METHOD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>N° de operación / referencia</label>
                  <input
                    type="text"
                    placeholder="Ej. OP-994812"
                    value={payModal.operation_reference}
                    onChange={(e) =>
                      setPayModal((p) => ({
                        ...p,
                        operation_reference: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Caja</label>
                  <input
                    type="text"
                    value={payModal.cash_register_box}
                    onChange={(e) =>
                      setPayModal((p) => ({
                        ...p,
                        cash_register_box: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Observaciones</label>
                <textarea
                  rows={2}
                  value={payModal.notes}
                  onChange={(e) =>
                    setPayModal((p) => ({ ...p, notes: e.target.value }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPayModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Procesando..." : "Confirmar pago"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
