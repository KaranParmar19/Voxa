import { memo } from "react";

// Project the circular cross-sections of a trefoil onto the poster.
// Sorting by depth keeps the crossings continuous without a WebGL runtime.
function sections(count) {
  const point = t => [
    74 * (Math.sin(t) + 2 * Math.sin(2*t)),
    74 * (Math.cos(t) - 2 * Math.cos(2*t)),
    108 * Math.sin(3*t)
  ];
  return Array.from({ length: count }, (_, i) => {
    const t = i * 2 * Math.PI / count;
    const [x,y,z] = point(t);
    const [a,b,c] = point(t + .001);
    const angle = Math.atan2(b-y,a-x) * 180 / Math.PI;
    const radius = 66 + z * .085;
    const width = radius * Math.abs(c-z) / Math.hypot(a-x,b-y,c-z);
    return { x,y,z,angle,radius,width };
  }).sort((a,b) => a.z-b.z);
}

const rings = sections(320);
export const SyncMark = memo(function SyncMark({ className = "" }) {
  return (
    <svg className={"sync-mark " + className} viewBox="-300 -310 600 585" aria-hidden="true">
      <g transform="rotate(-16)" stroke="var(--rib, #faf4ec)" fill="var(--core, #0c0c0e)" strokeWidth="1.6">
        {rings.map(({ x,y,angle,radius,width }, index) => (
          <ellipse key={index} transform={`translate(${x} ${y}) rotate(${angle})`}
            rx={Math.max(3,width)} ry={radius} />
        ))}
      </g>
    </svg>
  );
});
