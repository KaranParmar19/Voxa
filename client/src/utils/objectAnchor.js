export function objectAnchor(object) {
    const text = object.text || object.getObjects?.().find(child => child.text)?.text;
    const type = object.isSticky ? 'Sticky note' : object.isWireframe ? 'Wireframe' :
        object.isFlowNode ? 'Flow step' : ({ path: 'Sketch', rect: 'Rectangle', circle: 'Circle',
            triangle: 'Triangle', image: 'Image' })[object.type] || 'Board object';
    const name = text?.replace(/\s+/g, ' ').trim().slice(0, 60);
    return { objectId: object.id, label: name || type + ' · ' + String(object.id).slice(-5) };
}
