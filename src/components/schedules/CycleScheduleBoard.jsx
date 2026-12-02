import { DAYS_OF_WEEK } from "../../services/teacherManagementService";

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export default function CycleScheduleBoard({
  schedules = [],
  compact = false,
  showMeetingLinks = false,
  emptyMessage = "Aún no hay bloques horarios asignados para este ciclo o sección.",
}) {
  if (!schedules || schedules.length === 0) {
    return (
      <p className="subtitle" style={{ margin: 0 }}>
        {emptyMessage}
      </p>
    );
  }

  const dayMap = new Map();
  for (const item of schedules) {
    const dayNum = Number(item.day_of_week);
    if (!dayMap.has(dayNum)) {
      dayMap.set(dayNum, []);
    }
    dayMap.get(dayNum).push(item);
  }

  const orderedDays = DAYS_OF_WEEK.filter((d) => dayMap.has(d.value));

  if (compact) {
    return (
      <div className="schedule-compact-list">
        {orderedDays.map((day) => (
          <div key={day.value} className="schedule-compact-day">
            <span className="schedule-day-tag">{day.label.slice(0, 3)}</span>
            <div className="schedule-compact-slots">
              {dayMap.get(day.value).map((slot) => (
                <span key={slot.id} className="schedule-slot-chip">
                  <strong>
                    {slot.start_time?.slice(0, 5)}–{slot.end_time?.slice(0, 5)}
                  </strong>{" "}
                  {slot.academic_courses?.name || "Clase"}
                  {slot.classrooms?.name ? ` · ${slot.classrooms.name}` : ""}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="schedule-week-grid">
      {orderedDays.map((day) => (
        <article key={day.value} className="entity-card schedule-day-card">
          <div className="title-with-badge">
            <span className="pill">{day.label}</span>
            <span className="chip">
              {dayMap.get(day.value).length} clase(s)
            </span>
          </div>
          <div className="admin-stack">
            {dayMap.get(day.value).map((slot) => {
              const isVirtual = slot.modality === "virtual";
              const rawLink = slot.meeting_link || slot.fallback_meeting_url;
              const validLink = isSafeExternalUrl(rawLink)
                ? rawLink.trim()
                : "";

              return (
                <div key={slot.id} className="list-row-card schedule-slot-row">
                  <div className="admin-stack" style={{ gap: "0.35rem", width: "100%" }}>
                    <div className="entity-card-top">
                      <div>
                        <strong>
                          {slot.academic_courses?.name || "Asignatura"}
                        </strong>
                        <div className="cell-sub">
                          {slot.start_time?.slice(0, 5)} –{" "}
                          {slot.end_time?.slice(0, 5)} · {slot.modality}
                          {slot.classrooms?.name
                            ? ` · ${slot.classrooms.name}`
                            : ""}
                          {slot.teachers?.full_name
                            ? ` · Prof. ${slot.teachers.full_name}`
                            : ""}
                        </div>
                        {slot.academic_sections?.name && (
                          <div className="cell-sub">
                            {slot.academic_sections.name}
                            {slot.academic_sections.academic_cycles?.name
                              ? ` (${slot.academic_sections.academic_cycles.name})`
                              : ""}
                          </div>
                        )}
                      </div>
                      <span
                        className={`badge ${isVirtual ? "badge-planned" : "badge-current"
                          }`}
                      >
                        {isVirtual ? "Virtual" : "Presencial"}
                      </span>
                    </div>

                    {showMeetingLinks && isVirtual && (
                      <div className="row-actions" style={{ marginTop: "0.2rem" }}>
                        {validLink ? (
                          <a
                            href={validLink}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-primary btn-xs btn-link-btn"
                          >
                            Acceder a la clase virtual
                          </a>
                        ) : (
                          <span className="badge badge-pending">
                            Enlace de acceso pendiente
                          </span>
                        )}
                      </div>
                    )}

                    {showMeetingLinks &&
                      Array.isArray(slot.resources) &&
                      slot.resources.length > 0 && (
                        <div className="chips-wrap" style={{ marginTop: "0.25rem" }}>
                          {slot.resources
                            .filter((r) => isSafeExternalUrl(r.url))
                            .map((r, rIdx) => (
                              <a
                                key={`${slot.id}-res-${rIdx}`}
                                href={r.url.trim()}
                                target="_blank"
                                rel="noreferrer"
                                className="chip"
                                style={{ textDecoration: "none" }}
                              >
                                {r.title} ({r.type})
                              </a>
                            ))}
                        </div>
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      ))}
    </div>
  );
}
