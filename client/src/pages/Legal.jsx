import { Printer } from "lucide-react";
import Library from "./Library";
import "./legal.css";

export default function Legal({
  sections,
  privacy = false,
  meta,
  summaryCards,
}) {
  const effectiveDate = meta?.effective || "January 2027";
  const version = meta?.version || "2.0";
  const scope = meta?.scope || "Web app, real-time rooms, and APIs";

  const policy = {
    id: privacy ? "privacy" : "terms",
    title: privacy ? "Privacy Policy" : "Terms of Service",
    next: privacy ? ["/terms", "Terms of Service"] : ["/privacy", "Privacy Policy"],
    actions: (
      <button type="button" className="legal-print" onClick={() => window.print()}>
        <Printer size={17} aria-hidden="true" /> Print or save PDF
      </button>
    ),
  };

  const headerSlot = (
    <section className="legal-header-block" aria-label="Document metadata and key terms">
      <div className="legal-meta-bar">
        <div className="legal-meta-pill">
          <span>EFFECTIVE</span>
          <strong>{effectiveDate}</strong>
        </div>
        <div className="legal-meta-pill">
          <span>VERSION</span>
          <strong>{version}</strong>
        </div>
        <div className="legal-meta-pill">
          <span>APPLIES TO</span>
          <strong>{scope}</strong>
        </div>
      </div>

      {summaryCards?.length > 0 && (
        <div className="legal-summary-box">
          <div className="legal-summary-head">
            <span className="legal-summary-eyebrow">Plain-English Summary</span>
            <p>
              A short guide to the core commitments below. The numbered clauses that follow govern your use of Voxa Studio.
            </p>
          </div>
          <div className="legal-summary-grid">
            {summaryCards.map(([tag, title, text]) => (
              <div className="legal-summary-card" key={title}>
                <span className="legal-summary-tag">{tag}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );

  return (
    <Library entries={sections} policy={policy} headerSlot={headerSlot}>
      {(visibleSections) =>
        visibleSections.map(({ id, heading, body, paragraphs, bullets, table, callout }) => {
          const num = String(sections.findIndex((s) => s.id === id) + 1).padStart(2, "0");
          return (
            <section className="library-entry" key={id} id={id} tabIndex={-1} aria-labelledby={`${id}-heading`}>
              <div className="chapter-heading">
                <span aria-hidden="true">{num}</span>
                <h2 id={`${id}-heading`}>{heading}</h2>
              </div>

              {body && <p>{body}</p>}

              {paragraphs?.map((paragraph, index) => (
                <p key={index} className="legal-paragraph">
                  {paragraph}
                </p>
              ))}

              {bullets?.length > 0 && (
                <ul className="legal-list">
                  {bullets.map(([lead, detail]) => (
                    <li key={lead}>
                      <strong>{lead}:</strong> {detail}
                    </li>
                  ))}
                </ul>
              )}

              {table && (
                <div className="legal-table-wrap">
                  <table className="legal-table">
                    <thead>
                      <tr>
                        {table.headers.map((header) => (
                          <th key={header} scope="col">{header}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row) => (
                        <tr key={row[0]}>
                          {row.map((cell, cellIdx) => (
                            <td key={cellIdx}>
                              {cellIdx === 0 ? <strong>{cell}</strong> : cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {callout && (
                <aside className={`legal-callout${callout.tone === "warn" ? " is-warn" : ""}`}>
                  <strong>{callout.title}</strong>
                  <p>{callout.body}</p>
                </aside>
              )}
            </section>
          );
        })
      }
    </Library>
  );
}
