// Two-ink miniature illustrations. The rail supplies the paper and ink for each state.
const drawings = {
    select: <path d="M4 3 22 11 14 13 11 21Z" fill="var(--paint)" />,
    pencil: <g transform="rotate(42 12 12)">
        <path d="M8 16V4Q8 2 10 2H14Q16 2 16 4V16L12 22Z" fill="var(--paint)" />
        <path d="M8 16 12 15 16 16 12 22Z" fill="var(--paper)" />
        <path d="M8 6H16M12 6V15M11 20H13" />
    </g>,
    eraser: <><path d="M7 20 2 15 14 3Q15 2 16 3L21 8Q22 9 21 10L11 20H7Z" fill="var(--paper)" />
        <path d="M7 10 14 3Q15 2 16 3L21 8Q22 9 21 10L14 17Z" fill="var(--paint)" /><path d="M10 20H22" /></>,
    hand: <path fill="var(--paper)" d="M7 12V6a1.7 1.7 0 0 1 3.4 0v4-6a1.7 1.7 0 0 1 3.4 0v6-5a1.7 1.7 0 0 1 3.4 0v6-3a1.7 1.7 0 0 1 3.4 0v6Q20 22 13 22Q8 22 5 16L2 11Q3 8 7 12Z" />,
    square: <><rect x="4" y="5" width="16" height="14" rx="1" /><path d="M2 3H6V7H2ZM18 17H22V21H18Z" fill="var(--paint)" /></>,
    circle: <><circle cx="12" cy="12" r="9" /><path d="M7 12Q7 8 11 7" stroke="var(--accent)" /></>,
    triangle: <><path d="M12 3 22 20H2Z" /><path d="M12 10 9 16" stroke="var(--accent)" /></>,
    arrow: <><path d="M4 19V12Q4 7 9 7H21M16 2 21 7 16 12" /><circle cx="4" cy="19" r="2.5" fill="var(--paint)" /></>,
    text: <><path d="M4 8V4H20V8M12 4V20M8 20H16" strokeWidth="2.6" /><path d="M16 12H21" stroke="var(--accent)" /></>,
    sticky: <><path d="M3 3H21V14L15 21H3Z" fill="var(--paint)" /><path d="M15 21V14H21" fill="var(--paper)" /><path d="M7 8H16M7 11H12" /></>,
    flowchart: <><path d="M6 9V18H14M11 15 14 18 11 21" /><rect x="2" y="3" width="10" height="6" rx="1" fill="var(--paint)" /><rect x="15" y="14" width="7" height="7" rx="1" /></>,
    wireframe: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M2 9H22M10 9V20" /><path d="M14 13H18V16H14Z" fill="var(--paint)" stroke="none" /></>,
    comment: <><path d="M3 4H21V17H11L5 22V17H3Z" fill="var(--paper)" /><path d="M9 10H15M12 7V13" stroke="var(--accent)" strokeWidth="2.5" /></>,
};

export default function StudioGlyph({ tool }) {
    return (
        <svg className="studio-glyph" aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"
            fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {drawings[tool]}
        </svg>
    );
}
