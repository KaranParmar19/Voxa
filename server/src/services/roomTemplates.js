// Fabric scene coordinates are independent of the creator's viewport.
// Persist the objects in the same insert as the room, never on subsequent joins.
const ink = '#171719';
const paper = '#faf4ec';
const lemon = '#ffe600';
const center = { originX: 'center', originY: 'center' };

function box(width, height, top, fill, radius = 8, stroke = null) {
    return { type: 'Rect', ...center, left: 0, top, width, height, rx: radius, ry: radius,
        fill, stroke, strokeWidth: stroke ? 2 : 0 };
}

function label(text, top, fontSize = 16, fill = ink) {
    return { type: 'IText', ...center, left: 0, top, text, fontSize, fontWeight: 700,
        fontFamily: 'DM Sans, sans-serif', fill, textAlign: 'center', styles: [] };
}

function stage(id, left, top, title, detail, links = [], fill = paper) {
    return { type: 'Group', ...center, id, left, top, width: 202, height: 86,
        subTargetCheck: true, isFlowNode: true, links,
        objects: [box(200, 84, 0, fill, 12, ink), label(title, -12, 18), label(detail, 14, 13)] };
}

function screen(id, left, title, field, action, links) {
    return { type: 'Group', ...center, id, left, top: 332, width: 202, height: 270,
        subTargetCheck: true, isWireframe: true, links,
        objects: [
            box(200, 268, 0, '#fff', 18, ink), box(48, 5, -117, ink),
            label(title, -84, 19), box(164, 100, -7, paper),
            label(field, -7, 15), box(164, 42, 86, ink, 21), label(action, 86, 15, lemon),
        ] };
}

export function roomTemplate(id) {
    switch (id) {
        case undefined: return {};
        case 'blank': return { templateId: id, whiteboardObjects: [] };
        case 'architecture': return { templateId: id, whiteboardObjects: [
            stage('client', 120, 200, 'Browser', 'HTTPS + WebSocket', ['gateway'], lemon),
            stage('gateway', 406, 200, 'API gateway', 'Verify session', ['rooms', 'relay']),
            stage('rooms', 690, 94, 'Room service', 'POST /rooms', ['store']),
            stage('relay', 690, 306, 'Sync relay', 'Broadcast edits', ['store']),
            stage('store', 980, 200, 'Database', 'Snapshots + history', [], '#ffad94'),
        ] };
        case 'wireframe': return { templateId: id, whiteboardObjects: [
            stage('plan', 120, 80, '01   Plan', 'Define the task', ['design'], lemon),
            stage('design', 408, 80, '02   Design', 'Map the happy path', ['review']),
            stage('review', 696, 80, '03   Review', 'Test with a teammate', [], '#ffad94'),
            screen('home', 120, 'My projects', 'Recent rooms', 'New project', ['form']),
            screen('form', 408, 'New project', 'Project name', 'Create', ['done']),
            screen('done', 696, 'Project ready', 'Invite teammates', 'Share link', []),
        ] };
        case 'pair-coding': return { templateId: id, whiteboardObjects: [
            stage('spec', 120, 100, 'Driver', 'Implement clamp', ['tests'], lemon),
            stage('tests', 410, 100, 'Navigator', 'Check both limits', ['swap']),
            stage('swap', 700, 100, 'Swap roles', 'Add a negative test', [], '#ffad94'),
        ], codeData: `#include <iostream>

// Driver: clamp the value to the inclusive range [low, high].
// Navigator: check the boundary cases, then swap roles.
int clampValue(int value, int low, int high) {
    return value; // TODO: handle values outside the range
}

int main() {
    for (int input : {-3, 0, 6, 10, 14}) {
        std::cout << input << " -> " << clampValue(input, 0, 10) << '\\n';
    }
}
` };
        default: return null;
    }
}
