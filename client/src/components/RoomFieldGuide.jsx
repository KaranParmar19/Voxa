import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Layers, Layers2, Link2, Pencil, Code2, AudioLines } from "lucide-react";
import { BrutalistMark } from "./Logo";

const ink = "#151512";
const paper = "#faf4e8";
const red = "#f23b13";
const yellow = "#ffe600";

// Each surface uses the same axonometric projection. Moving a layer vertically
// preserves the alignment of the registration holes in both views.
function DrawingPlate({ surface, color, children }) {
  return (
    <g className={`cutaway-plate plate-${surface}`}>
      <g transform="matrix(.94 .35 -.71 .49 226 22)" stroke={ink} strokeWidth="3" strokeLinejoin="round">
        <path d="M10 250H520V267H10Z" fill={ink} />
        <path d="M520 6L529 15V258L520 267Z" fill={ink} />
        <rect x="6" y="5" width="514" height="248" rx="10" fill={color} />
        <g stroke="none">{children}</g>
        {[20, 505].flatMap(x => [18, 241].map(y =>
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" fill={paper} strokeWidth="1.5" />
        ))}
      </g>
    </g>
  );
}

function Cutaway({ stacked }) {
  return (
    <svg viewBox="0 0 776 626" className="cutaway" data-stacked={stacked} role="img" aria-label={`${stacked ? "Stacked" : "Exploded"} drawing of the whiteboard, shared code editor, and voice channel`}>
      <defs>
        <pattern id="cut-print-dots" patternUnits="userSpaceOnUse" width="8" height="8"><circle cx="2" cy="2" r="1.1" fill="#8b806c" /></pattern>
        <pattern id="cut-hatch" patternUnits="userSpaceOnUse" width="6" height="6"><path d="M-1 1 1-1 M0 6 6 0 M5 7 7 5" stroke={ink} strokeWidth="1" /></pattern>
      </defs>
      <g className="cutaway-guides" fill="none" stroke="#867e6e" strokeWidth="1.2" strokeDasharray="5 6">
        <path d="M235 38V341 M688 210V515 M70 153V459 M527 326V600" />
      </g>
      <DrawingPlate surface="voice" color={red}>
        <rect x="27" y="30" width="469" height="172" rx="6" fill="none" stroke={ink} strokeWidth="2" />
        <g stroke={ink} strokeWidth="5" strokeLinecap="round">
          {Array.from({ length: 56 }, (_, i) => {
            const height = 5 + 47 * Math.abs(Math.sin(i * .42) * Math.cos(i * .14));
            return <path key={i} d={`M${43 + i * 8} ${131 - height}v${height * 2}`} />;
          })}
        </g>
        <text x="31" y="230" className="plate-type">Voice channel</text>
        <circle cx="459" cy="221" r="8" fill={yellow} stroke={ink} strokeWidth="2" /><circle cx="482" cy="221" r="8" fill={paper} stroke={ink} strokeWidth="2" />
      </DrawingPlate>
      <DrawingPlate surface="code" color={ink}>
        <rect x="20" y="20" width="485" height="216" fill="none" stroke="#d6cec0" rx="6" />
        <g fill={paper} fontFamily="monospace" fontSize="15">
          <text x="35" y="77" fill={yellow}>function joinRoom(id) &#123;</text>
          <text x="65" y="107">const room = rooms.get(id);</text>
          <text x="65" y="137" fill="#ff8f70">return room.connect();</text>
          <text x="35" y="165">&#125;</text>
        </g>
        <path d="M338 94v27" stroke={yellow} strokeWidth="3" />
        <path d="M28 182H497" stroke="#817e74" />
        <text x="32" y="220" fill={paper} className="plate-type">Code editor</text>
        <text x="446" y="222" fontFamily="monospace" fontSize="23" fill={yellow}>&lt;/&gt;</text>
      </DrawingPlate>
      <DrawingPlate surface="board" color={paper}>
        <rect x="16" y="14" width="495" height="228" rx="6" fill="url(#cut-print-dots)" />
        <path d="M18 48H509" stroke={ink} strokeWidth="2" />
        <text x="33" y="38" className="plate-type" fontSize="18">Shared whiteboard</text>
        <g fill="none" stroke={ink} strokeWidth="3">
          <path d="M153 122h52q10 0 10-11V99q0-10 10-10h56m-9-7 10 7-10 7" />
          <path d="M214 123v45q0 7 9 7h101m-11-7 11 7-11 7" />
          <rect x="42" y="88" width="110" height="68" rx="3" fill={yellow} />
          <rect x="285" y="61" width="117" height="53" rx="26" fill={paper} />
          <rect x="327" y="145" width="129" height="61" rx="3" fill={red} />
        </g>
        <g className="diagram-writing" textAnchor="middle"><text x="97" y="132">Client</text><text x="345" y="96">Sync</text><text x="391" y="183">Room</text></g>
        <g fill={paper} stroke={ink} strokeWidth="2">{[[42,88],[152,88],[42,156],[152,156]].map(([x,y]) => <rect key={x+":"+y} x={x-4} y={y-4} width="8" height="8" />)}</g>
        <path d="m145 148 7 25 5-10 10-2z" fill={ink} /><rect x="160" y="167" width="59" height="25" rx="3" fill={ink} /><text x="167" y="185" fill={paper} fontSize="16">Mina</text>
        <rect x="32" y="213" width="116" height="15" fill="url(#cut-hatch)" />
      </DrawingPlate>
    </svg>
  );
}

export function RoomAnatomy() {
  const [stacked, setStacked] = useState(false);
  return (
    <section className="vx-atlas" id="about" aria-labelledby="vx-about-title">
      <div className="wrap vx-wrap" id="why-voxa">
        <nav className="atlas-index" aria-label="Explore Voxa">
          <a href="#about"><BrutalistMark size={28} /> Inside Voxa</a>
          <div><a href="#the-room">Workbench</a><a href="#tools">Tools</a><a href="#how-it-works">Session guide</a></div>
        </nav>
        <div className="atlas-page">
          <div className="atlas-heading">
            <h2 id="vx-about-title">The room,<br /><em>in layers.</em></h2>
          </div>
          <div className="atlas-model">
            <Cutaway stacked={stacked} />
            <div className="atlas-switch" role="group" aria-label="Room drawing view">
              <button type="button" aria-pressed={!stacked} onClick={() => setStacked(false)}><Layers size={15} />Exploded</button>
              <button type="button" aria-pressed={stacked} onClick={() => setStacked(true)}><Layers2 size={15} />Stacked</button>
            </div>
          </div>
          <div className="atlas-notes">
            <p>A sketch on the board. A change in the code. A voice explaining why. In Voxa, they share a room.</p>
            <a className="vx-link" href="#the-room">Try the workbench <ArrowDownRight size={20} /></a>
          </div>
        </div>
      </div>
    </section>
  );
}

const tools = [
  { id: "board", title: "Whiteboard", verb: "Draw", description: "Sketch the system with freehand ink, shapes, and connectors." },
  { id: "wireframe", title: "Wireframes", verb: "Map", description: "Lay out an interface or trace a flow using stencils." },
  { id: "code", title: "Code editor", verb: "Build", description: "Share a buffer, follow each edit, and run the code." },
  { id: "chat", title: "Room chat", verb: "Discuss", description: "Keep decisions and questions beside the work." },
];

function ToolPrint({ id }) {
  return <svg className="tool-print" viewBox="0 0 190 104" aria-hidden="true">
    {id === "board" && <g stroke="currentColor" strokeWidth="2.5" fill="none">
      <path d="M22 86C36 47 56 22 88 26S48 83 50 65s36-51 55-46" strokeWidth="4" strokeLinecap="round" />
      <g transform="rotate(34 122 50)"><path d="M112 8h20v63l-10 21-10-21z" fill="#ffe600" /><path d="M112 18h20m-15 1v53m10-53v53m-15-1 10 5 10-5m-15 11 5 10 5-10" /></g>
    </g>}
    {id === "wireframe" && <g stroke="currentColor" strokeWidth="2.5" fill={paper}>
      <rect x="26" y="11" width="117" height="75" rx="3" /><path d="M26 27h117M36 19h18" /><rect x="36" y="35" width="44" height="40" fill="#f23b13" /><path d="m36 35 44 40m-44 0 44-40M90 43h36m-36 9h27" />
      <rect x="124" y="42" width="36" height="54" rx="3" fill={yellow} /><path d="M131 51h22m-22 7h22m-22 28h15" />
    </g>}
    {id === "code" && <g stroke="currentColor" strokeWidth="2.5" fill="none"><rect x="21" y="12" width="149" height="80" rx="3" fill={ink} /><path d="m55 38-19 15 19 13m19-32-10 37m18-32 19 14-19 13" stroke={yellow} strokeWidth="4" /><path d="M114 41h37m-37 12h24m-24 12h30" stroke={paper} strokeWidth="4" /></g>}
    {id === "chat" && <g stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"><path d="M22 14h104v46H52L35 74V60H22z" fill={paper} /><path d="M80 43h89v40h-16v15l-20-15H80z" fill={yellow} /><path d="M36 29h58m-58 10h34" fill="none" />{[102,124,146].map(x=><circle key={x} cx={x} cy="63" r="3" />)}</g>}
  </svg>;
}

export function ToolTray({ onSelect }) {
  return <section id="tools" className="vx-toolshop" aria-labelledby="vx-tools-title">
    <div className="wrap vx-wrap">
      <div className="toolshop-heading"><h2 id="vx-tools-title">The tool drawer<span>.</span></h2><p>Pick a tool to try it in the room.</p></div>
      <div className="tool-drawer">
        {tools.map(({ id, title, verb, description }) => <button key={id} type="button" className={`tool-key key-${id}`} onClick={() => onSelect(id)} aria-label={`Open ${title.toLowerCase()} in preview`}>
          <span className="key-cap"><span className="key-legend">{title}</span><ToolPrint id={id} /><strong>{verb}</strong><ArrowUpRight className="key-arrow" size={21} /></span>
          <span className="tool-explanation">{description}</span>
        </button>)}
      </div>
    </div>
  </section>;
}

const steps = [
  { title: "Invite the team", text: "Create a room and send the invite link to the people building with you.", tab: "board", action: "Explore the board" },
  { title: "Work side by side", text: "Map the interface while a teammate codes. Talk through the changes in the same room.", tab: "wireframe", action: "Explore the wireframe" },
  { title: "Pick it back up", text: "Return to the same link for the board, code, and discussion from your last session.", tab: "code", action: "Explore the editor" },
];

function NotebookSketch({ step }) {
  return <div className="notebook-sketch" aria-hidden="true">
    {step === 0 && <><span className="invite-slip"><Link2 /> Room invite</span><div className="invite-branches"><i/><i/><i/></div><div className="sketch-peers"><b>Mina</b><b>Lee</b><b>You</b></div></>}
    {step === 1 && <><div className="sketch-pair"><span><Pencil/>Board</span><i>↔</i><span><Code2/>Code</span></div><div className="sketch-call"><AudioLines/> Voice channel</div></>}
    {step === 2 && <><div className="sketch-files"><span>Whiteboard</span><span>Room chat</span><span>Code editor</span></div><span className="sketch-saved">✓ Room saved</span></>}
  </div>;
}

export function SessionNotebook({ onSelect }) {
  const [step, setStep] = useState(0);
  const selected = steps[step];
  return <section className="vx-notebook" id="how-it-works" aria-labelledby="vx-guide-title">
    <div className="wrap vx-wrap notebook-spread">
      <div className="notebook-index">
        <h2 id="vx-guide-title">Session<br/><em>notes.</em></h2>
        <div className="notebook-contents" role="group" aria-label="Session guide steps">
          {steps.map(({title}, i) => <button type="button" key={title} aria-pressed={step===i} aria-controls="notebook-page" onClick={() => setStep(i)}>
            <span>0{i+1}</span>{title}<ChevronRight size={18}/></button>)}
        </div>
      </div>
      <div id="notebook-page" className="notebook-page" aria-live="polite">
        <div className="paper-line"><span>Room session</span><span>{step+1} / 3</span></div>
        <NotebookSketch step={step}/>
        <h3>{selected.title}</h3><p>{selected.text}</p>
        <button className="vx-link" type="button" onClick={() => onSelect(selected.tab)}>{selected.action}<ArrowUpRight size={18}/></button>
      </div>
    </div>
  </section>;
}
