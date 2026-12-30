export const validObjectId = value => typeof value === 'string' && /^[a-zA-Z0-9_.:-]{1,128}$/.test(value);

function position(value) {
    const { client, clock } = value || {};
    if (![client, clock].every(n => Number.isSafeInteger(n) && n >= 0)) return null;
    return { client, clock };
}

export function readAnchor(input) {
    if (!validObjectId(input?.objectId) || typeof input.label !== 'string') return null;
    const label = input.label.trim();
    if (!label || label.length > 80) return null;
    const anchor = { objectId: input.objectId, label };
    if (input.code != null) {
        const start = position(input.code.start);
        const end = position(input.code.end);
        const title = input.code.title;
        if (!start || !end || typeof title !== 'string' || !title.trim() || title.length > 80) return null;
        anchor.code = { start, end, title };
    }
    return anchor;
}
