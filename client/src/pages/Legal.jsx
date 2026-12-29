import { Printer } from "lucide-react";
import Library from "./Library";
import "./legal.css";

export default function Legal({ sections, privacy = false }) {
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

  const metaStamp = (
    <div className="legal-updated">
      <span>EFFECTIVE</span>
      <strong>December 2026</strong>
    </div>
  );

  return (
    <Library entries={sections} policy={policy} headerSlot={metaStamp}>
      {(visibleSections) =>
        visibleSections.map(({ id, heading, body }) => {
          const num = sections.findIndex((s) => s.id === id) + 1;
          return (
            <section className="library-entry" key={id} id={id} tabIndex={-1} aria-labelledby={id + "-heading"}>
              <div className="chapter-heading">
                <span aria-hidden="true">0{num}</span>
                <h2 id={id + "-heading"}>{heading}</h2>
              </div>
              <p>{body}</p>
            </section>
          );
        })
      }
    </Library>
  );
}
