const ink = "#101012";
const paper = "#fffdf7";
const yellow = "#ffe600";
const red = "#f23b13";

function Pointer({ x, y, color, name }) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M0 0 9 33 15 19 30 14Z" fill={color} stroke={ink} strokeWidth="3"/>
    <rect x="20" y="23" width="75" height="33" rx="3" fill={color} stroke={ink} strokeWidth="2"/>
    <text x="57" y="46" fontSize="21" textAnchor="middle" fill={ink}>{name}</text>
  </g>;
}

// The three scraps stay in place so a reader can compare the drawing with the edit.
export default function RoomScene({ step }) {
  return (
    <svg viewBox="0 0 700 520" className="room-scene" data-step={step} aria-hidden="true"
      fontFamily="var(--font-sans)" fontWeight="750" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <pattern id="story-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <path d="M0 0V7" stroke={ink} strokeWidth="2"/>
        </pattern>
        <pattern id="story-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" stroke="#ded8cd" fill="none" strokeWidth="1.6"/>
        </pattern>
      </defs>
      <g transform="rotate(-5 268 180)">
        <path d="M41 63H533V358H41Z" fill="url(#story-hatch)"/>
        <path d="M22 46H514V340H22Z" fill={paper} stroke={ink} strokeWidth="3"/>
        <path d="M22 46H514V340H22Z" fill="url(#story-grid)"/>
        <path d="M168 25 374 30 369 39 376 47 370 55 375 66 166 61 173 51 166 42 173 35Z" fill={yellow} opacity=".86"/>
        <g fontFamily="var(--font-script)" fontSize="40" textAnchor="middle" fill={ink}>
          <path d="M65 109Q134 104 202 111L199 177 64 174Z" fill={yellow} stroke={ink} strokeWidth="3"/>
          <text x="132" y="155">Save</text>
          <path d="M212 143Q238 138 270 142M256 132L271 142 257 151" fill="none" stroke={ink} strokeWidth="4"/>
          <ellipse cx="383" cy="143" rx="99" ry="40" fill={paper} stroke={ink} strokeWidth="3"/>
          <text x="383" y="154">Offline?</text>
          <text x="160" y="266" fill="#b52706">Try again</text>
        </g>
        <path className="scene-retry" pathLength="1"
          d="M342 188C316 220 295 229 250 227S125 246 125 188L113 203M125 188L137 204" fill="none" stroke={red} strokeWidth="5"/>
        <Pointer x={197} y={269} name="Mina" color={yellow}/>
      </g>
      <g transform="rotate(5 477 304)">
        <rect x="301" y="211" width="372" height="213" fill={red} stroke={ink} strokeWidth="3"/>
        <rect x="292" y="201" width="372" height="213" fill={ink}/>
        <g fontFamily="var(--font-mono)" fontSize="22" fill={paper}>
          <text x="315" y="239" fontSize="18">save.ts</text>
          <path d="M312 255H644" stroke="#746f66"/>
          <text x="315" y="292"><tspan fill="#ff947e">catch</tspan> {"{"}</text>
          {step === "board" ? <text x="342" y="326" fill="#d7cec0">// What now?</text> : <>
            <text x="342" y="326">keepDraft();</text>
            <text x="342" y="362">label = <tspan fill={yellow}>"Try again"</tspan>;</text>
          </>}
          <text x="315" y="394">{"}"}</text>
          {step === "code" && <path className="scene-caret" d="M606 340V368" stroke={yellow} strokeWidth="4"/>}
        </g>
        <Pointer x={548} y={372} name="Lee" color={paper}/>
      </g>
      <g transform="rotate(-3 200 421)">
        <path d="M56 368H374Q399 368 399 394V446Q399 468 376 468H133L85 500 91 468H56Q31 468 31 444V392Q31 368 56 368Z"
          fill={ink} transform="translate(5 6)"/>
        <path d="M56 368H374Q399 368 399 394V446Q399 468 376 468H133L85 500 91 468H56Q31 468 31 444V392Q31 368 56 368Z"
          fill={yellow} stroke={ink} strokeWidth="3"/>
        <text x="56" y="407" fontSize="24">Sam</text>
        {[6,11,5,13,17,7,4,9,13,6,4,11,6,3,7,4].map((h,i) =>
          <path key={i} className="scene-wave" style={{ animationDelay: i*36+"ms" }}
            d={`M${130+i*14} ${398-h}v${h*2}`} stroke={ink} strokeWidth="6"/>)}
        <text x="56" y="446" fontSize="25">{step === "voice" ? "“My draft’s still here!”" : "“Is my draft still there?”"}</text>
      </g>
      <path d="M544 134l22-42m-2 58 57-27m-46 50 34 2" stroke={ink} fill="none" strokeWidth="6"/>
    </svg>
  );
}
