import * as Y from 'yjs';

// Anchor to the first and last selected characters. Insertions outside the
// selection stay outside it, even when another editor types at a boundary.
export function captureRange(text, from, to, title) {
    if (!text || from < 0 || to <= from || to > text.length) return null;
    const start = Y.createRelativePositionFromTypeIndex(text, from, 0).item;
    const end = Y.createRelativePositionFromTypeIndex(text, to, -1).item;
    return start && end ? { start, end, title } : null;
}

export function resolveRange(text, code) {
    if (!text?.doc || !code?.start || !code?.end) return null;
    const resolve = (item, assoc) => Y.createAbsolutePositionFromRelativePosition(
        Y.createRelativePositionFromJSON({ item, assoc }), text.doc
    );
    const start = resolve(code.start, 0);
    const end = resolve(code.end, -1);
    if (start?.type !== text || end?.type !== text || start.index >= end.index) return null;
    return { from: start.index, to: end.index };
}
