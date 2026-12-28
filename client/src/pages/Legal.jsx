import { Printer } from "lucide-react";
import { BrutalistMark } from "../components/Logo";
import Library from "./Library";
import "./legal.css";

function Illustration({ privacy }) {
  return (
    <svg className="legal-art" viewBox="0 0 360 240" aria-hidden="true">
      <ellipse cx="180" cy="219" rx="107" ry="6" />
      <g stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M46 90q0 23-19 26 17 3 19 26 2-23 19-26-17-2-19-26ZM289 22q0 17-15 20 14 3 15 20 3-17 16-20-13-3-16-20Z" />
        <path d="M79 61 60 47m32 1-9-24m203 70 24-11m-19 24 34 4" fill="none" />
      </g>
      {privacy ? (
        <g transform="rotate(-9 180 120)">
          <path d="M121 126V84a59 59 0 0 1 118 0v42" fill="none" stroke="currentColor" strokeWidth="33" />
          <path d="M121 126V84a59 59 0 0 1 118 0v42" fill="none" stroke="#fff9ea" strokeWidth="23" />
          <rect x="86" y="94" width="199" height="118" rx="20" />
          <rect x="78" y="86" width="199" height="118" rx="20" fill="#ffe600" stroke="currentColor" strokeWidth="5" />
          <g transform="translate(126 92)"><BrutalistMark size={106} /></g>
          <path d="M100 111v21m0 9v4" stroke="#fff9ea" strokeWidth="8" strokeLinecap="round" />
        </g>
      ) : (
        <g stroke="currentColor" strokeWidth="4" strokeLinejoin="round">
          <g transform="rotate(-9 167 119)">
            <path d="M102 31h120l31 35v145H102Z" />
            <path d="M94 23h120l31 35v145H94Z" fill="#fff9ea" />
            <path d="M214 23v35h31" fill="#f23b13" />
            <path d="M116 54h66M116 77h103M116 92h87M116 107h103M116 122h55M116 179h103" />
            <path d="M117 166q41-48 21-12t16 2q-5 19 17 0l18 6" fill="none" />
          </g>
          <g transform="translate(260 64) rotate(39)">
            <rect x="-17" y="0" width="34" height="113" rx="8" fill="#f23b13" />
            <path d="M-17 105 0 140l17-35ZM-17 20h34v11h-34Z" fill="#fff9ea" />
            <path d="M-5 129h10L0 140ZM0 31v74" />
          </g>
        </g>
      )}
      {!privacy && <g transform="translate(58 103) rotate(-12 50 50)"><BrutalistMark size={100} /></g>}
    </svg>
  );
}

export default function Legal({ sections, privacy = false }) {
  const policy = {
    id: privacy ? "privacy" : "terms",
    title: privacy ? "Privacy Policy" : "Terms of Service",
    lead: privacy ? "Privacy" : "Terms",
    script: privacy ? "policy." : "of service.",
    art: <Illustration privacy={privacy} />,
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
