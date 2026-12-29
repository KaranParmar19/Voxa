// Only endpoint ids are persisted. Resolve the intersection in local coordinates
// so rotation, scale and an active multi-selection all use the current transform.
function distance(node, dx, dy) {
    const [a, b, c, d] = node.calcTransformMatrix();
    const det = Math.abs(a*d - b*c);
    const x = Math.abs(d*dx - c*dy);
    const y = Math.abs(a*dy - b*dx);
    return det / (2 * Math.max(x / node.width, y / node.height));
}

export function linkPath(source, target) {
    const a = source.getCenterPoint();
    const b = target.getCenterPoint();
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (!length) return '';
    const dx = (b.x - a.x) / length;
    const dy = (b.y - a.y) / length;
    const start = distance(source, dx, dy) + 4;
    const end = distance(target, dx, dy) + 5;
    if (!(length > start + end)) return '';
    const x = b.x - dx*end;
    const y = b.y - dy*end;
    const size = Math.min(10, (length - start - end) / 2);
    const wing = side => [x - size*(dx + side*dy*.55), y - size*(dy - side*dx*.55)].join(' ');
    return `M${a.x + start*dx} ${a.y + start*dy} L${x} ${y} M${wing(1)} L${x} ${y} L${wing(-1)}`;
}

export function boardPaths(objects) {
    const sources = objects.filter(obj => Array.isArray(obj.links) && obj.links.length);
    if (!sources.length) return '';
    const byId = new Map(objects.map(node => [node.id, node]));
    return sources.flatMap(node => node.links.map(id => {
        const target = byId.get(id);
        return target ? linkPath(node, target) : '';
    })).join(' ');
}

export function paintLinks(board, ctx) {
    const path = boardPaths(board.getObjects());
    if (!path) return;
    ctx.save();
    ctx.transform(...board.viewportTransform);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#252529';
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.stroke(new Path2D(path));
    ctx.restore();
}

export function fitBoard(board, objects = board.getObjects()) {
    const width = board.getWidth(), height = board.getHeight();
    const bounds = objects.map(o => o.getBoundingRect());
    const x = Math.min(...bounds.map(b => b.left));
    const y = Math.min(...bounds.map(b => b.top));
    const w = Math.max(...bounds.map(b => b.left + b.width)) - x;
    const h = Math.max(...bounds.map(b => b.top + b.height)) - y;
    const zoom = Math.max(.1, Math.min(1, (width - 118) / Math.max(1,w), (height - 156) / Math.max(1,h)));
    return { zoom, offsetX: width/2 + 30 - (x + w/2)*zoom, offsetY: height/2 - 24 - (y + h/2)*zoom };
}
