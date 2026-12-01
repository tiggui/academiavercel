import { supabase } from "../lib/supabaseClient";
import { createEphemeralAuthClient } from "./authService";
import { mapSupabaseAuthError } from "./studentAuth";

export const STUDENT_STATUS_OPTIONS = [
  { value: "activo", label: "Activo" },
  { value: "retirado", label: "Retirado" },
  { value: "egresado", label: "Egresado" },
];

export const DOCUMENT_TYPE_OPTIONS = [
  { value: "CC", label: "Cédula de Ciudadanía (CC)" },
  { value: "TI", label: "Tarjeta de Identidad (TI)" },
  { value: "CE", label: "Cédula de Extranjería (CE)" },
  { value: "PASAPORTE", label: "Pasaporte" },
  { value: "DNI", label: "DNI" },
];

export const GENDER_OPTIONS = [
  { value: "", label: "Sin especificar" },
  { value: "femenino", label: "Femenino" },
  { value: "masculino", label: "Masculino" },
  { value: "otro", label: "Otro" },
  { value: "prefiero_no_decir", label: "Prefiero no decir" },
];

export const ACADEMIC_RESULT_OPTIONS = [
  { value: "en_curso", label: "En curso" },
  { value: "aprobado", label: "Aprobado" },
  { value: "reprobado", label: "Reprobado" },
  { value: "homologado", label: "Homologado" },
  { value: "retirado", label: "Retirado" },
];

export const ENROLLMENT_STATUS_OPTIONS = [
  { value: "preinscrito", label: "Preinscrito" },
  { value: "matriculado", label: "Matriculado" },
  { value: "en_curso", label: "En curso" },
  { value: "completado", label: "Completado" },
  { value: "retirado", label: "Retirado" },
  { value: "anulado", label: "Anulado" },
];

export const TUITION_STATUS_OPTIONS = [
  { value: "pendiente", label: "Pendiente" },
  { value: "pagado", label: "Pagado" },
  { value: "becado", label: "Becado" },
  { value: "en_mora", label: "En mora" },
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

export async function fetchStudentsDirectory() {
  const client = ensureClient();
  return unwrap(
    client
      .from("students")
      .select("*, campuses(id, code, name)")
      .order("created_at", { ascending: false })
  );
}

export async function fetchStudentFullProfile(studentId) {
  const client = ensureClient();

  const [student, guardians, academicRecords, enrollments, statusHistory] =
    await Promise.all([
      unwrap(
        client
          .from("students")
          .select("*, campuses(id, code, name)")
          .eq("id", studentId)
          .maybeSingle()
      ),
      unwrap(
        client
          .from("student_guardians")
          .select("*")
          .eq("student_id", studentId)
          .order("is_primary", { ascending: false })
          .order("created_at", { ascending: true })
      ),
      unwrap(
        client
          .from("student_academic_records")
          .select("*, academic_periods(id, code, name)")
          .eq("student_id", studentId)
          .order("recorded_at", { ascending: false })
      ),
      unwrap(
        client
          .from("student_enrollments")
          .select(
            "*, academic_periods(id, code, name), academic_cycles(id, code, name), academic_sections(id, code, name, shift), campuses(id, code, name)"
          )
          .eq("student_id", studentId)
          .order("enrollment_date", { ascending: false })
      ),
      unwrap(
        client
          .from("student_status_history")
          .select("*")
          .eq("student_id", studentId)
          .order("changed_at", { ascending: false })
      ),
    ]);

  return {
    student,
    guardians,
    academicRecords,
    enrollments,
    statusHistory,
  };
}

export async function registerStudentFromModule(payload, changedBy) {
  const client = ensureClient();
  const ephemeral = createEphemeralAuthClient();
  const normalizedEmail = payload.email.trim().toLowerCase();

  const { data, error } = await ephemeral.auth.signUp({
    email: normalizedEmail,
    password: payload.password,
    options: {
      data: {
        full_name: payload.full_name.trim(),
        phone: payload.phone?.trim() || null,
        document_id: payload.document_id?.trim() || null,
        program: payload.program,
      },
    },
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }

  if (
    data?.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    throw new Error("Ya existe un estudiante registrado con ese correo.");
  }

  const studentId = data?.user?.id;
  if (!studentId) {
    throw new Error("No se pudo crear el identificador del estudiante.");
  }

  const studentUpdate = {
    full_name: payload.full_name.trim(),
    document_type: payload.document_type || "CC",
    document_id: payload.document_id?.trim() || null,
    phone: payload.phone?.trim() || null,
    birth_date: payload.birth_date || null,
    gender: payload.gender || null,
    address: payload.address?.trim() || null,
    city: payload.city?.trim() || null,
    emergency_contact_name: payload.emergency_contact_name?.trim() || null,
    emergency_contact_phone: payload.emergency_contact_phone?.trim() || null,
    program: payload.program,
    campus_id: payload.campus_id || null,
    status: payload.status || "activo",
    admission_date:
      payload.admission_date || new Date().toISOString().slice(0, 10),
  };

  const savedStudent = await unwrap(
    client
      .from("students")
      .update(studentUpdate)
      .eq("id", studentId)
      .select("*, campuses(id, code, name)")
      .single()
  );

  await unwrap(
    client
      .from("user_profiles")
      .update({
        full_name: studentUpdate.full_name,
        phone: studentUpdate.phone,
        document_id: studentUpdate.document_id,
        program: studentUpdate.program,
        campus_id: studentUpdate.campus_id,
      })
      .eq("id", studentId)
  );

  if (payload.guardian_name?.trim() && payload.guardian_phone?.trim()) {
    await unwrap(
      client.from("student_guardians").insert({
        student_id: studentId,
        full_name: payload.guardian_name.trim(),
        relationship: payload.guardian_relationship?.trim() || "Acudiente",
        phone: payload.guardian_phone.trim(),
        email: payload.guardian_email?.trim() || null,
        is_primary: true,
        is_financial_responsible: true,
      })
    );
  }

  await unwrap(
    client.from("student_status_history").insert({
      student_id: studentId,
      previous_status: null,
      new_status: studentUpdate.status,
      reason: "Registro inicial en Módulo 2",
      changed_by: changedBy || null,
    })
  );

  return {
    student: savedStudent,
    needsEmailConfirmation: !data.session,
  };
}

export async function updateStudentPersonalData(studentId, payload) {
  const client = ensureClient();

  const studentPatch = {
    full_name: payload.full_name.trim(),
    document_type: payload.document_type || "CC",
    document_id: payload.document_id?.trim() || null,
    phone: payload.phone?.trim() || null,
    birth_date: payload.birth_date || null,
    gender: payload.gender || null,
    address: payload.address?.trim() || null,
    city: payload.city?.trim() || null,
    emergency_contact_name: payload.emergency_contact_name?.trim() || null,
    emergency_contact_phone: payload.emergency_contact_phone?.trim() || null,
    program: payload.program,
    campus_id: payload.campus_id || null,
    admission_date: payload.admission_date || undefined,
  };

  const updated = await unwrap(
    client
      .from("students")
      .update(studentPatch)
      .eq("id", studentId)
      .select("*, campuses(id, code, name)")
      .single()
  );

  await unwrap(
    client
      .from("user_profiles")
      .update({
        full_name: studentPatch.full_name,
        phone: studentPatch.phone,
        document_id: studentPatch.document_id,
        program: studentPatch.program,
        campus_id: studentPatch.campus_id,
      })
      .eq("id", studentId)
  );

  return updated;
}

export async function changeStudentStatus(
  studentId,
  { previousStatus, newStatus, reason, changedBy }
) {
  const client = ensureClient();

  const updated = await unwrap(
    client
      .from("students")
      .update({
        status: newStatus,
        status_notes: reason?.trim() || null,
        status_updated_at: new Date().toISOString(),
      })
      .eq("id", studentId)
      .select("*, campuses(id, code, name)")
      .single()
  );

  await unwrap(
    client.from("student_status_history").insert({
      student_id: studentId,
      previous_status: previousStatus || null,
      new_status: newStatus,
      reason: reason?.trim() || null,
      changed_by: changedBy || null,
    })
  );

  return updated;
}

// Apoderados
export async function saveStudentGuardian(studentId, guardian) {
  const client = ensureClient();
  const payload = {
    student_id: studentId,
    full_name: guardian.full_name.trim(),
    relationship: guardian.relationship.trim(),
    document_type: guardian.document_type || "CC",
    document_id: guardian.document_id?.trim() || null,
    phone: guardian.phone.trim(),
    email: guardian.email?.trim() || null,
    address: guardian.address?.trim() || null,
    occupation: guardian.occupation?.trim() || null,
    is_primary: Boolean(guardian.is_primary),
    is_financial_responsible: Boolean(guardian.is_financial_responsible),
    notes: guardian.notes?.trim() || null,
  };

  if (guardian.id) {
    return unwrap(
      client
        .from("student_guardians")
        .update(payload)
        .eq("id", guardian.id)
        .select()
        .single()
    );
  }

  return unwrap(
    client.from("student_guardians").insert(payload).select().single()
  );
}

export async function deleteStudentGuardian(guardianId) {
  const client = ensureClient();
  return unwrap(
    client.from("student_guardians").delete().eq("id", guardianId)
  );
}

// Historial académico
export async function saveStudentAcademicRecord(studentId, record) {
  const client = ensureClient();
  const payload = {
    student_id: studentId,
    academic_period_id: record.academic_period_id || null,
    period_label: record.period_label.trim(),
    subject_code: record.subject_code?.trim().toUpperCase() || null,
    subject_name: record.subject_name.trim(),
    credits: Number(record.credits ?? 3),
    final_grade:
      record.final_grade === "" || record.final_grade === null
        ? null
        : Number(record.final_grade),
    attendance_percent:
      record.attendance_percent === "" || record.attendance_percent === null
        ? null
        : Number(record.attendance_percent),
    result_status: record.result_status,
    observations: record.observations?.trim() || null,
  };

  if (record.id) {
    return unwrap(
      client
        .from("student_academic_records")
        .update(payload)
        .eq("id", record.id)
        .select("*, academic_periods(id, code, name)")
        .single()
    );
  }

  return unwrap(
    client
      .from("student_academic_records")
      .insert(payload)
      .select("*, academic_periods(id, code, name)")
      .single()
  );
}

export async function deleteStudentAcademicRecord(recordId) {
  const client = ensureClient();
  return unwrap(
    client.from("student_academic_records").delete().eq("id", recordId)
  );
}

// Historial de matrículas
export async function saveStudentEnrollment(studentId, enrollment) {
  const client = ensureClient();
  const payload = {
    student_id: studentId,
    academic_period_id: enrollment.academic_period_id || null,
    campus_id: enrollment.campus_id || null,
    program: enrollment.program.trim(),
    modality: enrollment.modality,
    schedule_shift: enrollment.schedule_shift,
    enrollment_date:
      enrollment.enrollment_date || new Date().toISOString().slice(0, 10),
    enrollment_status: enrollment.enrollment_status,
    tuition_status: enrollment.tuition_status,
    notes: enrollment.notes?.trim() || null,
  };

  if (enrollment.id) {
    return unwrap(
      client
        .from("student_enrollments")
        .update(payload)
        .eq("id", enrollment.id)
        .select("*, academic_periods(id, code, name), campuses(id, code, name)")
        .single()
    );
  }

  return unwrap(
    client
      .from("student_enrollments")
      .insert(payload)
      .select("*, academic_periods(id, code, name), campuses(id, code, name)")
      .single()
  );
}

export async function deleteStudentEnrollment(enrollmentId) {
  const client = ensureClient();
  return unwrap(
    client.from("student_enrollments").delete().eq("id", enrollmentId)
  );
}
