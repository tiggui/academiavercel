import { supabase } from "../lib/supabaseClient";

export const CONCEPT_TYPE_OPTIONS = [
  { value: "matricula", label: "Matrícula" },
  { value: "pension", label: "Pensión" },
  { value: "derecho_examen", label: "Derecho de examen" },
  { value: "otro", label: "Otro concepto" },
];

export const PAYMENT_METHOD_OPTIONS = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "yape_plin", label: "Yape / Plin" },
  { value: "deposito", label: "Depósito" },
];

export const CHARGE_STATUS_OPTIONS = [
  { value: "pendiente", label: "Pendiente" },
  { value: "parcial", label: "Pago parcial" },
  { value: "pagado", label: "Pagado" },
  { value: "becado", label: "Becado 100%" },
  { value: "anulado", label: "Anulado" },
];

function ensureClient() {
  if (!supabase) {
    throw new Error("Supabase no está configurado.");
  }
  return supabase;
}

async function unwrap(queryPromise) {
  const { data, error } = await queryPromise;
  if (error) {
    throw new Error(error.message || "Error al consultar Supabase.");
  }
  return data;
}

export function formatMoney(amount) {
  const n = Number(amount) || 0;
  return `S/ ${n.toFixed(2)}`;
}

export function calculateDiscountAmount(baseAmount, discount) {
  const base = Number(baseAmount) || 0;
  if (!discount || base <= 0) return 0;
  const val = Number(discount.discount_value) || 0;
  const raw =
    discount.discount_mode === "porcentaje" ? (base * val) / 100 : val;
  return Number(Math.min(base, Math.max(0, raw)).toFixed(2));
}

export async function fetchTreasuryBundle(onlyStudentId = null) {
  const client = ensureClient();

  let chargesQuery = client
    .from("student_charges")
    .select(
      "*, students(id, student_code, full_name, email), student_enrollments(id, enrollment_code), academic_cycles(id, code, name), discounts_scholarships(id, code, name, benefit_type)"
    )
    .order("due_date", { ascending: true })
    .order("created_at", { ascending: false });

  let paymentsQuery = client
    .from("payment_transactions")
    .select(
      "*, students(id, student_code, full_name), student_charges(id, charge_code, title, concept_type)"
    )
    .order("payment_date", { ascending: false });

  if (onlyStudentId) {
    chargesQuery = chargesQuery.eq("student_id", onlyStudentId);
    paymentsQuery = paymentsQuery.eq("student_id", onlyStudentId);
  }

  const [charges, payments, discounts, students, enrollments, cycles] =
    await Promise.all([
      unwrap(chargesQuery),
      unwrap(paymentsQuery),
      unwrap(
        client
          .from("discounts_scholarships")
          .select("*")
          .order("name", { ascending: true })
      ),
      onlyStudentId
        ? Promise.resolve([])
        : unwrap(
            client
              .from("students")
              .select("id, student_code, full_name, email")
              .order("full_name", { ascending: true })
          ),
      onlyStudentId
        ? Promise.resolve([])
        : unwrap(
            client
              .from("student_enrollments")
              .select("id, enrollment_code, student_id, cycle_id, enrollment_status")
              .order("created_at", { ascending: false })
          ),
      onlyStudentId
        ? Promise.resolve([])
        : unwrap(
            client
              .from("academic_cycles")
              .select("id, code, name")
              .order("start_date", { ascending: false })
          ),
    ]);

  return {
    charges,
    payments,
    discounts,
    students,
    enrollments,
    cycles,
  };
}

export async function saveStudentCharge(payload, userId) {
  const client = ensureClient();
  const row = {
    student_id: payload.student_id,
    enrollment_id: payload.enrollment_id || null,
    cycle_id: payload.cycle_id || null,
    concept_type: payload.concept_type,
    title: payload.title.trim(),
    installment_number: payload.installment_number
      ? Number(payload.installment_number)
      : null,
    due_date: payload.due_date,
    base_amount: Number(payload.base_amount),
    discount_id: payload.discount_id || null,
    discount_amount: Number(payload.discount_amount) || 0,
    notes: payload.notes?.trim() || null,
    created_by: userId || null,
  };

  if (payload.id) {
    return unwrap(
      client
        .from("student_charges")
        .update(row)
        .eq("id", payload.id)
        .select()
        .single()
    );
  }
  return unwrap(client.from("student_charges").insert(row).select().single());
}

export async function generateInstallmentCharges(
  {
    student_id,
    enrollment_id,
    cycle_id,
    includeMatricula,
    matriculaAmount,
    pensionCount,
    pensionAmount,
    firstDueDate,
    discount,
  },
  userId
) {
  const client = ensureClient();
  const rows = [];
  const startDate = new Date(`${firstDueDate}T12:00:00`);

  if (includeMatricula && Number(matriculaAmount) >= 0) {
    const appliesMat =
      discount && ["matricula", "ambos"].includes(discount.applies_to);
    rows.push({
      student_id,
      enrollment_id: enrollment_id || null,
      cycle_id: cycle_id || null,
      concept_type: "matricula",
      title: "Matrícula de ciclo",
      installment_number: null,
      due_date: firstDueDate,
      base_amount: Number(matriculaAmount),
      discount_id: appliesMat ? discount.id : null,
      discount_amount: appliesMat
        ? calculateDiscountAmount(matriculaAmount, discount)
        : 0,
      created_by: userId || null,
    });
  }

  const totalPensions = Number(pensionCount) || 0;
  for (let i = 0; i < totalPensions; i += 1) {
    const due = new Date(startDate);
    due.setMonth(due.getMonth() + i);
    const dueStr = due.toISOString().slice(0, 10);
    const appliesPen =
      discount && ["pension", "ambos"].includes(discount.applies_to);

    rows.push({
      student_id,
      enrollment_id: enrollment_id || null,
      cycle_id: cycle_id || null,
      concept_type: "pension",
      title: `Pensión Cuota ${i + 1}`,
      installment_number: i + 1,
      due_date: dueStr,
      base_amount: Number(pensionAmount),
      discount_id: appliesPen ? discount.id : null,
      discount_amount: appliesPen
        ? calculateDiscountAmount(pensionAmount, discount)
        : 0,
      created_by: userId || null,
    });
  }

  if (rows.length === 0) return [];
  return unwrap(client.from("student_charges").insert(rows).select());
}

export async function cancelStudentCharge(chargeId) {
  const client = ensureClient();
  return unwrap(
    client
      .from("student_charges")
      .update({ status: "anulado" })
      .eq("id", chargeId)
      .select()
      .single()
  );
}

export async function recordPaymentOperation(payload, userId) {
  const client = ensureClient();
  return unwrap(
    client
      .from("payment_transactions")
      .insert({
        charge_id: payload.charge_id,
        student_id: payload.student_id,
        amount: Number(payload.amount),
        payment_method: payload.payment_method,
        operation_reference: payload.operation_reference?.trim() || null,
        payment_date: payload.payment_date || new Date().toISOString(),
        cash_register_box:
          payload.cash_register_box?.trim() || "Caja Principal",
        operation_status: "confirmado",
        notes: payload.notes?.trim() || null,
        recorded_by: userId || null,
      })
      .select()
      .single()
  );
}

export async function voidPaymentOperation(paymentId) {
  const client = ensureClient();
  return unwrap(
    client
      .from("payment_transactions")
      .update({ operation_status: "anulado" })
      .eq("id", paymentId)
      .select()
      .single()
  );
}

export async function saveDiscountScholarship(payload) {
  const client = ensureClient();
  const row = {
    code: payload.code.trim().toUpperCase(),
    name: payload.name.trim(),
    benefit_type: payload.benefit_type,
    discount_mode: payload.discount_mode,
    discount_value: Number(payload.discount_value),
    applies_to: payload.applies_to,
    description: payload.description?.trim() || null,
    is_active: Boolean(payload.is_active),
  };

  if (payload.id) {
    return unwrap(
      client
        .from("discounts_scholarships")
        .update(row)
        .eq("id", payload.id)
        .select()
        .single()
    );
  }
  return unwrap(
    client.from("discounts_scholarships").insert(row).select().single()
  );
}

export async function deleteDiscountScholarship(id) {
  const client = ensureClient();
  return unwrap(
    client.from("discounts_scholarships").delete().eq("id", id)
  );
}

export function buildIncomeReport(
  payments = [],
  charges = [],
  dateFrom = "",
  dateTo = ""
) {
  const confirmedPayments = payments.filter((p) => {
    if (p.operation_status !== "confirmado") return false;
    const d = (p.payment_date || "").slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  });

  const totalIncome = confirmedPayments.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0
  );

  const byConcept = {};
  const byMethod = {};
  const byDay = {};

  for (const p of confirmedPayments) {
    const concept = p.student_charges?.concept_type || "otro";
    byConcept[concept] = (byConcept[concept] || 0) + (Number(p.amount) || 0);

    const method = p.payment_method || "efectivo";
    byMethod[method] = (byMethod[method] || 0) + (Number(p.amount) || 0);

    const day = (p.payment_date || "").slice(0, 10);
    if (day) {
      byDay[day] = (byDay[day] || 0) + (Number(p.amount) || 0);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const pendingCharges = charges.filter((c) =>
    ["pendiente", "parcial"].includes(c.status)
  );
  const totalPendingDebt = pendingCharges.reduce(
    (sum, c) => sum + (Number(c.balance_amount) || 0),
    0
  );
  const overdueDebt = pendingCharges
    .filter((c) => c.due_date < today)
    .reduce((sum, c) => sum + (Number(c.balance_amount) || 0), 0);

  return {
    operationsCount: confirmedPayments.length,
    totalIncome: Number(totalIncome.toFixed(2)),
    totalPendingDebt: Number(totalPendingDebt.toFixed(2)),
    overdueDebt: Number(overdueDebt.toFixed(2)),
    byConcept: Object.entries(byConcept).map(([concept, total]) => ({
      concept,
      total: Number(total.toFixed(2)),
    })),
    byMethod: Object.entries(byMethod).map(([method, total]) => ({
      method,
      total: Number(total.toFixed(2)),
    })),
    byDay: Object.entries(byDay)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([day, total]) => ({ day, total: Number(total.toFixed(2)) })),
  };
}
