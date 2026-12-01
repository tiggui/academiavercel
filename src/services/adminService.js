import { supabase } from "../lib/supabaseClient";
import { createEphemeralAuthClient } from "./authService";
import { mapSupabaseAuthError } from "./studentAuth";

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

// ============================================================================
// Dashboard general
// ============================================================================

export async function fetchDashboardOverview() {
  const client = ensureClient();

  const [users, roles, campuses, classrooms, periods, settings] =
    await Promise.all([
      unwrap(
        client
          .from("user_profiles")
          .select("id, full_name, email, role_code, status, campus_id, created_at")
          .order("created_at", { ascending: false })
      ),
      unwrap(client.from("roles").select("id, code, name")),
      unwrap(client.from("campuses").select("id, code, name, city, is_active")),
      unwrap(
        client
          .from("classrooms")
          .select("id, campus_id, capacity, room_type, is_active")
      ),
      unwrap(
        client
          .from("academic_periods")
          .select("id, code, name, start_date, end_date, status, is_current")
          .order("start_date", { ascending: false })
      ),
      unwrap(client.from("system_settings").select("key, label, value")),
    ]);

  const currentPeriod =
    periods.find((p) => p.is_current) ||
    periods.find((p) => p.status === "active") ||
    null;

  const activeUsersCount = users.filter((u) => u.status === "active").length;
  const studentsCount = users.filter((u) => u.role_code === "student").length;
  const activeCampusesCount = campuses.filter((c) => c.is_active).length;
  const activeClassrooms = classrooms.filter((r) => r.is_active);
  const totalCapacity = activeClassrooms.reduce(
    (sum, room) => sum + (Number(room.capacity) || 0),
    0
  );

  const usersByRole = roles.map((role) => ({
    code: role.code,
    name: role.name,
    count: users.filter((u) => u.role_code === role.code).length,
  }));

  const campusSummary = campuses.map((campus) => {
    const rooms = classrooms.filter((r) => r.campus_id === campus.id);
    return {
      ...campus,
      classroomCount: rooms.length,
      totalCapacity: rooms.reduce((sum, r) => sum + (Number(r.capacity) || 0), 0),
    };
  });

  return {
    metrics: {
      totalUsers: users.length,
      activeUsers: activeUsersCount,
      totalStudents: studentsCount,
      totalRoles: roles.length,
      totalCampuses: campuses.length,
      activeCampuses: activeCampusesCount,
      totalClassrooms: classrooms.length,
      activeClassrooms: activeClassrooms.length,
      totalCapacity,
      totalSettings: settings.length,
    },
    currentPeriod,
    periods,
    usersByRole,
    campusSummary,
    recentUsers: users.slice(0, 6),
  };
}

// ============================================================================
// Gestión de usuarios
// ============================================================================

export async function fetchUsers() {
  const client = ensureClient();
  return unwrap(
    client
      .from("user_profiles")
      .select(
        "id, full_name, email, phone, document_id, program, role_code, campus_id, status, created_at, updated_at, roles(code, name), campuses(id, name, code)"
      )
      .order("created_at", { ascending: false })
  );
}

export async function updateUserProfile(userId, payload) {
  const client = ensureClient();
  return unwrap(
    client
      .from("user_profiles")
      .update({
        full_name: payload.full_name.trim(),
        phone: payload.phone?.trim() || null,
        document_id: payload.document_id?.trim() || null,
        program: payload.program?.trim() || null,
        role_code: payload.role_code,
        campus_id: payload.campus_id || null,
        status: payload.status,
      })
      .eq("id", userId)
      .select(
        "id, full_name, email, phone, document_id, program, role_code, campus_id, status, created_at, updated_at, roles(code, name), campuses(id, name, code)"
      )
      .single()
  );
}

export async function createUserAccount(payload) {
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
        program: payload.program?.trim() || null,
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
    throw new Error("Ya existe un usuario registrado con ese correo.");
  }

  const createdUserId = data?.user?.id;
  if (!createdUserId) {
    throw new Error("No se pudo obtener el identificador del nuevo usuario.");
  }

  // Actualiza rol, sede y estado asignados por el administrador en user_profiles
  const updatedProfile = await unwrap(
    client
      .from("user_profiles")
      .update({
        full_name: payload.full_name.trim(),
        phone: payload.phone?.trim() || null,
        document_id: payload.document_id?.trim() || null,
        program: payload.program?.trim() || null,
        role_code: payload.role_code || "student",
        campus_id: payload.campus_id || null,
        status: payload.status || "active",
      })
      .eq("id", createdUserId)
      .select(
        "id, full_name, email, phone, document_id, program, role_code, campus_id, status, created_at, updated_at, roles(code, name), campuses(id, name, code)"
      )
      .single()
  );

  return {
    profile: updatedProfile,
    needsEmailConfirmation: !data.session,
  };
}

// ============================================================================
// Gestión de roles y permisos
// ============================================================================

export async function fetchRolesAndPermissions() {
  const client = ensureClient();

  const [roles, permissions, rolePermissions] = await Promise.all([
    unwrap(
      client
        .from("roles")
        .select("id, code, name, description, is_system, created_at")
        .order("is_system", { ascending: false })
        .order("name", { ascending: true })
    ),
    unwrap(
      client
        .from("permissions")
        .select("id, code, module, name, description")
        .order("module", { ascending: true })
        .order("name", { ascending: true })
    ),
    unwrap(client.from("role_permissions").select("role_id, permission_id")),
  ]);

  return { roles, permissions, rolePermissions };
}

export async function saveRole(role) {
  const client = ensureClient();
  const payload = {
    code: role.code
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_"),
    name: role.name.trim(),
    description: role.description?.trim() || null,
  };

  if (role.id) {
    return unwrap(
      client
        .from("roles")
        .update({
          name: payload.name,
          description: payload.description,
        })
        .eq("id", role.id)
        .select()
        .single()
    );
  }

  return unwrap(
    client.from("roles").insert(payload).select().single()
  );
}

export async function deleteRole(roleId) {
  const client = ensureClient();
  return unwrap(client.from("roles").delete().eq("id", roleId));
}

export async function updateRolePermissions(roleId, permissionIds) {
  const client = ensureClient();

  await unwrap(
    client.from("role_permissions").delete().eq("role_id", roleId)
  );

  if (permissionIds.length > 0) {
    const rows = permissionIds.map((permissionId) => ({
      role_id: roleId,
      permission_id: permissionId,
    }));
    await unwrap(client.from("role_permissions").insert(rows));
  }
}

// ============================================================================
// Periodos académicos
// ============================================================================

export async function fetchAcademicPeriods() {
  const client = ensureClient();
  return unwrap(
    client
      .from("academic_periods")
      .select("*")
      .order("start_date", { ascending: false })
  );
}

export async function saveAcademicPeriod(period) {
  const client = ensureClient();
  const payload = {
    code: period.code.trim().toUpperCase(),
    name: period.name.trim(),
    start_date: period.start_date,
    end_date: period.end_date,
    enrollment_start: period.enrollment_start || null,
    enrollment_end: period.enrollment_end || null,
    status: period.status,
    notes: period.notes?.trim() || null,
  };

  let saved;
  if (period.id) {
    saved = await unwrap(
      client
        .from("academic_periods")
        .update(payload)
        .eq("id", period.id)
        .select()
        .single()
    );
  } else {
    saved = await unwrap(
      client
        .from("academic_periods")
        .insert({ ...payload, is_current: false })
        .select()
        .single()
    );
  }

  if (period.is_current && !saved.is_current) {
    await setCurrentAcademicPeriod(saved.id);
    saved.is_current = true;
  }

  return saved;
}

export async function setCurrentAcademicPeriod(periodId) {
  const client = ensureClient();
  return unwrap(
    client.rpc("set_current_academic_period", { p_period_id: periodId })
  );
}

export async function deleteAcademicPeriod(periodId) {
  const client = ensureClient();
  return unwrap(client.from("academic_periods").delete().eq("id", periodId));
}

// ============================================================================
// Sedes
// ============================================================================

export async function fetchCampuses() {
  const client = ensureClient();
  return unwrap(
    client
      .from("campuses")
      .select("*, classrooms(id, capacity, is_active)")
      .order("name", { ascending: true })
  );
}

export async function saveCampus(campus) {
  const client = ensureClient();
  const payload = {
    code: campus.code.trim().toUpperCase(),
    name: campus.name.trim(),
    city: campus.city.trim(),
    address: campus.address.trim(),
    phone: campus.phone?.trim() || null,
    email: campus.email?.trim() || null,
    manager_name: campus.manager_name?.trim() || null,
    is_active: Boolean(campus.is_active),
  };

  if (campus.id) {
    return unwrap(
      client
        .from("campuses")
        .update(payload)
        .eq("id", campus.id)
        .select()
        .single()
    );
  }

  return unwrap(client.from("campuses").insert(payload).select().single());
}

export async function deleteCampus(campusId) {
  const client = ensureClient();
  return unwrap(client.from("campuses").delete().eq("id", campusId));
}

// ============================================================================
// Aulas
// ============================================================================

export async function fetchClassrooms() {
  const client = ensureClient();
  return unwrap(
    client
      .from("classrooms")
      .select("*, campuses(id, code, name)")
      .order("name", { ascending: true })
  );
}

export async function saveClassroom(classroom) {
  const client = ensureClient();
  const resources = Array.isArray(classroom.resources)
    ? classroom.resources
    : String(classroom.resources || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

  const payload = {
    campus_id: classroom.campus_id,
    code: classroom.code.trim().toUpperCase(),
    name: classroom.name.trim(),
    floor: classroom.floor?.trim() || null,
    capacity: Number(classroom.capacity),
    room_type: classroom.room_type,
    resources,
    is_active: Boolean(classroom.is_active),
  };

  if (classroom.id) {
    return unwrap(
      client
        .from("classrooms")
        .update(payload)
        .eq("id", classroom.id)
        .select("*, campuses(id, code, name)")
        .single()
    );
  }

  return unwrap(
    client
      .from("classrooms")
      .insert(payload)
      .select("*, campuses(id, code, name)")
      .single()
  );
}

export async function deleteClassroom(classroomId) {
  const client = ensureClient();
  return unwrap(client.from("classrooms").delete().eq("id", classroomId));
}

// ============================================================================
// Parámetros del sistema
// ============================================================================

export async function fetchSystemSettings() {
  const client = ensureClient();
  return unwrap(
    client
      .from("system_settings")
      .select("*")
      .order("category", { ascending: true })
      .order("key", { ascending: true })
  );
}

export async function updateSystemSetting(key, value, updatedBy) {
  const client = ensureClient();
  return unwrap(
    client
      .from("system_settings")
      .update({
        value: String(value),
        updated_by: updatedBy || null,
      })
      .eq("key", key)
      .select()
      .single()
  );
}

export async function saveSystemSettingsBatch(entries, updatedBy) {
  const client = ensureClient();
  const results = await Promise.all(
    entries.map(({ key, value }) =>
      unwrap(
        client
          .from("system_settings")
          .update({
            value: String(value),
            updated_by: updatedBy || null,
          })
          .eq("key", key)
          .select()
          .single()
      )
    )
  );
  return results;
}

export async function createSystemSetting(setting, updatedBy) {
  const client = ensureClient();
  const normalizedKey = setting.key
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_");

  return unwrap(
    client
      .from("system_settings")
      .insert({
        key: normalizedKey,
        category: setting.category,
        label: setting.label.trim(),
        value: String(setting.value ?? ""),
        value_type: setting.value_type,
        description: setting.description?.trim() || null,
        updated_by: updatedBy || null,
      })
      .select()
      .single()
  );
}
