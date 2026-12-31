import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Scan } from 'lucide-react';
import { objectAnchor } from '../utils/objectAnchor';
import { fitBoard } from '../utils/boardLinks';

function collectStops(canvas) {
    const objects = canvas.getObjects().filter(item => item.id && item.type !== 'path');
    const labeled = objects.filter(item => item.isFlowNode || item.isWireframe || item.isSticky ||
        item.text || item.getObjects?.().some(child => child.text));
    // Keep ink and background shapes in the overview, not as individual slides.
    return (labeled.length ? labeled : objects).map(item => {
        const box = item.getBoundingRect();
        return { id: item.id, label: objectAnchor(item).label, box };
    }).sort((a, b) => a.box.top - b.box.top || a.box.left - b.box.left);
}

export default function BoardTour({ canvas, show, restore }) {
    const [stops, setStops] = useState(() => collectStops(canvas));
    const [current, setCurrent] = useState(null);
    const index = stops.findIndex(stop => stop.id === current);
    const stop = stops[index];

    useEffect(() => {
        let frame;
        const refresh = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const next = collectStops(canvas);
                setStops(next);
                setCurrent(id => next.some(s => s.id === id) ? id : null);
            });
        };
        const events = ['object:added', 'object:removed', 'object:modified', 'text:changed'];
        events.forEach(name => canvas.on(name, refresh));
        return () => {
            cancelAnimationFrame(frame);
            events.forEach(name => canvas.off(name, refresh));
            restore();
        };
    }, [canvas, restore]);

    const frameStop = useCallback(() => {
        if (!stop) {
            show(canvas.getObjects().length ? fitBoard(canvas) : { zoom: 1, offsetX: 0, offsetY: 0 });
            return;
        }
        const { width, height, left, top } = stop.box;
        const zoom = Math.max(.1, Math.min(2.5, canvas.getWidth() * .7 / Math.max(width, 1),
            canvas.getHeight() * .58 / Math.max(height, 1)));
        show({ zoom, offsetX: canvas.getWidth() / 2 - zoom * (left + width / 2),
            offsetY: canvas.getHeight() / 2 - 26 - zoom * (top + height / 2) });
    }, [canvas, show, stop]);

    useEffect(() => {
        const frame = requestAnimationFrame(frameStop);
        const resize = new ResizeObserver(frameStop);
        if (canvas.upperCanvasEl) resize.observe(canvas.upperCanvasEl);
        return () => { cancelAnimationFrame(frame); resize.disconnect(); };
    }, [frameStop, canvas]);

    useEffect(() => {
        const press = event => {
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
                document.querySelector('dialog[open], .studio-shortcuts-backdrop') ||
                event.target.closest?.('input,textarea,select,[contenteditable]')) return;
            if (event.key === 'ArrowRight' && index < stops.length - 1) setCurrent(stops[index + 1].id);
            else if (event.key === 'ArrowLeft' && index >= 0) setCurrent(stops[index - 1]?.id ?? null);
            else if (event.key === 'Home') {
                if (stop) setCurrent(null);
                else frameStop();
            }
            else return;
            event.preventDefault();
        };
        window.addEventListener('keydown', press);
        return () => window.removeEventListener('keydown', press);
    }, [index, stops, stop, frameStop]);

    return <div className="board-tour" role="group" aria-label="Presentation controls">
        <button type="button" title="Show the whole board" aria-label="Show the whole board"
            onClick={() => stop ? setCurrent(null) : frameStop()}><Scan size={18} /></button>
        <button type="button" disabled={!stop} aria-label="Previous stop"
            onClick={() => setCurrent(stops[index - 1]?.id ?? null)}><ArrowLeft size={18} /></button>
        <div aria-live="polite" aria-atomic="true">
            <small>{stop ? `${index + 1} / ${stops.length}` : 'Overview'}</small>
            <strong title={stop?.label}>{stop?.label || 'Whole board'}</strong>
        </div>
        <button type="button" disabled={index >= stops.length - 1} aria-label="Next stop"
            onClick={() => setCurrent(stops[index + 1].id)}><ArrowRight size={18} /></button>
    </div>;
}
