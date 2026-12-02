export default function VirtualCertificateModal({ certificate, onClose }) {
  if (!certificate) return null;

  const issuedDate = certificate.issued_at
    ? new Date(certificate.issued_at).toLocaleDateString("es-PE", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header no-print">
          <div>
            <span className="eyebrow">Certificado oficial</span>
            <h3>{certificate.certificate_code}</h3>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="btn-primary btn-xs"
              onClick={() => window.print()}
            >
              Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={onClose}
            >
              Cerrar
            </button>
          </div>
        </div>

        <article className="certificate-sheet">
          <div className="certificate-border">
            <span className="eyebrow">Academia Vercel · Educación Virtual</span>
            <h2 className="certificate-heading">CERTIFICADO DE APROBACIÓN</h2>
            <p className="certificate-subtitle">Se otorga el presente reconocimiento a:</p>
            <h1 className="certificate-recipient">
              {certificate.student_name_snapshot}
            </h1>
            <p className="certificate-body">
              Por haber culminado y aprobado satisfactoriamente el curso virtual{" "}
              <strong>“{certificate.course_title_snapshot}”</strong>, con una
              duración equivalente a{" "}
              <strong>{certificate.hours_certified} horas académicas</strong>,
              alcanzando un avance del{" "}
              <strong>{certificate.completion_pct}%</strong> y una calificación
              final de <strong>{Number(certificate.final_score).toFixed(2)} / 20</strong>.
            </p>
            <div className="certificate-footer">
              <div>
                <span className="subtitle">Código de registro</span>
                <strong>{certificate.certificate_code}</strong>
              </div>
              <div>
                <span className="subtitle">Hash de verificación</span>
                <strong>{certificate.verification_hash}</strong>
              </div>
              <div>
                <span className="subtitle">Fecha de emisión</span>
                <strong>{issuedDate}</strong>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
