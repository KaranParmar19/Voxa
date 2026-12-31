import { useId, useState } from "react";
import { useFirstView } from "../hooks/useFirstView";
import { AudioLines, Code2, Pencil } from "lucide-react";
import TextMotion from "./TextMotion";
import "./collaboration-sketch.css";

const team = [
  { id: "mina", name: "Mina", tool: "Board", Icon: Pencil, motion: "explode", intensity: 0.32,
    work: "Mina draws the path from Join to Room on the shared canvas." },
  { id: "lee", name: "Lee", tool: "Code", Icon: Code2, motion: "type", intensity: 1,
    work: "Lee adds a capacity check before letting someone into the room." },
  { id: "sam", name: "Sam", tool: "Voice + Chat", Icon: AudioLines, motion: "vortex", intensity: 0.22,
    work: "Sam asks on the call and in chat, “What if the room’s full?”" },
];

function Headset() {
  return (
    <g transform="translate(125 334)" stroke="#101012" strokeLinejoin="round">
      <path fill="#101012" d="M-72-29 -96-62 -51-56 -57-95 -20-72 -8-111 13-76 45-101 43-62 83-76 68-39 104-34 76-8 101 17 67 25 86 57 48 52 50 88 17 64 0 101 -17 67 -58 87 -47 51 -87 62 -69 26 -104 21 -78-6 -108-30Z"/>
      <g transform="rotate(-10)">
        {[-12, 28].map(x => (
          <g key={x}>
            <ellipse cx={x} cy="-9" rx="19" ry="36" fill="#fff7e7" />
            <ellipse cx={x+9} cy="-13" rx="8" ry="17" />
          </g>
        ))}
      </g>
      <path d="M-79 6C-108-146 74-159 80-17" fill="none" strokeWidth="16"/>
      <path d="M-79 6C-108-146 74-159 80-17" fill="none" stroke="#ffe600" strokeWidth="7"/>
      {[-1,1].map(side => (
        <g key={side} transform={`translate(${side*78} ${-side*12}) rotate(-9)`} strokeWidth="4">
          <rect x="-19" y="-30" width="38" height="63" rx="16" fill="#ffe600"/>
          <path d="M-6-19V21M3-19V21" strokeWidth="3"/>
        </g>
      ))}
      <path d="M-75 32Q-78 73 0 50" fill="none" strokeWidth="11"/>
      <path d="M-75 32Q-78 73 0 50" fill="none" stroke="#fff7e7" strokeWidth="4"/>
      <rect x="-7" y="36" width="35" height="20" rx="10" fill="#f23b13" strokeWidth="3" />
    </g>
  );
}

function Sketch() {
  const id = useId();
  return (
    <svg className="jam-art" viewBox="0 0 620 486"
      role="img" aria-label="Mina sketches Join to Room. Sam asks what happens if the room is full. Lee adds a check to the join handler.">
      <defs>
        <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
          <circle cx="3" cy="3" r="1.45" fill="#111" />
        </pattern>
      </defs>
      <circle cx="313" cy="243" r="219" fill={`url(#${id})`}/>
      <circle cx="298" cy="231" r="212" fill="#f23b13"/>
      <g transform="rotate(-6 284 119)">
        <path d="M52 40H501V198H52Z" />
        <path d="M46 34H495V192H46Z" fill="#fffdf7" stroke="#111" strokeWidth="3"/>
        <path d="M197 13L338 21 333 30 339 37 334 52 193 45 198 37 192 30Z" fill="#ffe600" opacity=".89"/>
        <g className="jam-board" stroke="#111" strokeWidth="3" fill="none">
          <rect x="75" y="79" width="126" height="73" rx="36" fill="#ffe600"/>
          <path className="jam-line" pathLength="1" d="M210 118Q258 83 315 112M293 91 316 112 290 121"/>
          <path d="M328 72 462 74 459 151 326 149Z"/>
          {[[328,72],[462,74],[459,151],[326,149]].map(([x,y]) =>
            <rect key={x} x={x-5} y={y-5} width="10" height="10" fill="white" strokeWidth="2"/>)}
        </g>
        <g className="jam-hand" fontSize="44" textAnchor="middle">
          <text x="137" y="128">Join</text><text x="394" y="125">Room</text>
        </g>
        <g className="jam-pencil">
          <path d="M307 117 321 76 402 1Q416-9 431 15L348 98Z" fill="#f23b13" stroke="#111" strokeWidth="3"/>
          <path d="M307 117 321 76 336 82 348 98Z" fill="#fff1d4" stroke="#111" strokeWidth="3"/>
          <path d="M307 117 314 98 325 109Z"/>
          <path d="M336 82 415 7M391 12 416 30" stroke="#111" strokeWidth="4"/>
        </g>
      </g>
      <g className="jam-code" transform="rotate(3 412 268)">
        <path d="M231 186H605L597 203 607 219 598 239 606 260 597 284 606 307 599 333 606 345H230L238 323 227 298 237 275 229 248 236 227 226 202Z" fill="#101012"/>
        <g fontFamily="var(--font-mono,monospace)" fontSize="24" fontWeight="700" fill="#fff8ec">
          <text x="254" y="231"><tspan fill="#ff8263">function</tspan> join() {"{"}</text>
          <rect className="jam-selection" x="273" y="244" width="266" height="32" rx="3" fill="#70402d"/>
          <g className="jam-edit">
            <text x="277" y="269"><tspan fill="#ffe600">if</tspan> (full) return;</text>
          </g>
          <path className="jam-caret" d="M536 247V274" stroke="#ffe600" strokeWidth="4"/>
          <text x="277" y="306">enter(room);</text>
          <text x="254" y="332">{"}"}</text>
        </g>
      </g>
      <Headset />
      <g className="jam-speech">
        <path d="M246 370Q252 355 277 355H550Q591 355 591 398V423Q591 461 551 461H275Q243 461 243 428V409L202 379 243 385Z" fill="#ffe600" stroke="#111" strokeWidth="3"/>
        <text x="414" y="406" textAnchor="middle" className="jam-hand" fontSize="39">What if it’s full?</text>
        {Array.from({length:35}, (_,i) => {
          const height = [6,12,22,13,7,16,29,20,9,6,12,19][i%12];
          return <rect key={i} className="jam-sound" style={{"--beat": `${i*17}ms`}}
            x={277+i*8} y={432-height/2} width="4" height={height} rx="2"/>;
        })}
      </g>
      <g fill="none" stroke="#111" strokeWidth="5" strokeLinecap="round">
        <path d="M508 76 542 42M518 94 566 84M509 112 540 126"/>
      </g>
    </svg>
  );
}

export default function CollaborationSketch() {
  const [root, visible] = useFirstView(0.3);
  const [peer, setPeer] = useState(team[0]);
  const [take, setTake] = useState(0);
  const play = take ? "solo" : visible ? "intro" : "waiting";

  return (
    <div className="jam">
      <div ref={root} className="jam-scene" data-play={play} data-focus={peer.id}>
        <div key={take}>
          <Sketch />
          {team.map(person => (
            <span key={person.id} aria-hidden="true" className={`jam-pointer jam-${person.id}`}>
              <b>{person.name}</b>
            </span>
          ))}
        </div>
      </div>
      <div className="jam-team" role="group" aria-label="Highlight active collaborator">
        {team.map(person => (
          <button key={person.id} type="button" aria-pressed={person === peer}
            onClick={() => {
              setPeer(person);
              setTake(value => value + 1);
            }}>
            <person.Icon size={18} aria-hidden="true" />
            <span>{person.name}</span>
            <small>{person.tool}</small>
          </button>
        ))}
      </div>
      <div className="jam-caption" aria-live="polite" key={peer.id}>
        <TextMotion
          text={peer.work}
          preset={peer.motion}
          intensity={peer.intensity}
          trigger="onMount"
          duration={0.5}
          stagger={peer.motion === "type" ? 0.015 : 0.01}
        />
      </div>
    </div>
  );
}
