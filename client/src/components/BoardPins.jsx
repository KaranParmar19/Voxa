import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';

import { objectAnchor } from '../utils/objectAnchor';

export default function BoardPins({ canvas, threads }) {
    const [pins, setPins] = useState([]);
    const ids = threads.pins;
    useEffect(() => {
        if (!canvas || !ids.size) return;
        let frame;
        const measure = () => {
            frame = null;
            const [zoom, , , , dx, dy] = canvas.viewportTransform;
            const next = [];
            for (const object of canvas.getObjects()) {
                if (!ids.has(object.id)) continue;
                const box = object.getBoundingRect();
                const x = Math.round((box.left + box.width) * zoom + dx);
                const y = Math.round(box.top * zoom + dy);
                if (x < 0 || y > canvas.getHeight() || x - box.width * zoom > canvas.getWidth() || y + box.height * zoom < 0) continue;
                next.push({ ...objectAnchor(object), x: Math.min(canvas.getWidth() - 36, x + 3), y: Math.max(4, y - 22) });
            }
            setPins(prev => prev.length === next.length && next.every((pin, i) =>
                pin.objectId === prev[i].objectId && pin.x === prev[i].x && pin.y === prev[i].y && pin.label === prev[i].label
            ) ? prev : next);
        };
        const schedule = () => { if (frame == null) frame = requestAnimationFrame(measure); };
        canvas.on('after:render', schedule);
        schedule();
        return () => {
            canvas.off('after:render', schedule);
            cancelAnimationFrame(frame);
        };
    }, [canvas, ids]);

    return pins.map(pin => (
        <button key={pin.objectId} className="board-thread-pin" type="button"
            style={{ left: pin.x, top: pin.y }} onClick={() => threads.open(pin)}
            title={pin.label} aria-label={`Open discussion about ${pin.label}`}
            data-current={threads.thread?.objectId === pin.objectId}>
            <MessageCircle size={16} strokeWidth={2.4} />
        </button>
    ));
}
