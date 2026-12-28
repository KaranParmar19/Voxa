import { useEffect, useState } from 'react';
import { Trash2, BringToFront, SendToBack, Copy } from 'lucide-react';

/* ──────────────────────────────────────────────
   CONTEXTUAL TOOLBAR COMPONENT
   ──────────────────────────────────────────────
   Automatically positions itself above the active
   Fabric.js selection, offering quick inline actions.
*/

const CTX_SWATCHES = ['#F23B13', '#D97706', '#059669', '#0284C7', '#0C0C0E', '#FAF4EC'];

const IconBtn = ({ children, onClick, title, danger }) => (
    <button
        type="button"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick(); }}
        title={title}
        aria-label={title}
        className={`ctx-tb-btn ${danger ? 'ctx-tb-danger' : ''}`}
    >
        {children}
    </button>
);

export default function ContextualToolbar({ canvas, isDarkMode, onDelete, onCopy, onBringForward, onSendBackward, onColorChange }) {
    const [position, setPosition] = useState(null);
    const [activeObject, setActiveObject] = useState(null);

    useEffect(() => {
        if (!canvas) return;

        const handleSelection = () => {
            const active = canvas.getActiveObject();
            if (!active) {
                setPosition(null);
                setActiveObject(null);
                return;
            }

            const br = active.getBoundingRect(true, true);
            const zoom = canvas.getZoom();
            const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];

            const screenTop = (br.top * zoom) + vpt[5];
            const screenLeft = (br.left * zoom) + vpt[4];
            const screenWidth = br.width * zoom;
            const canvasWidth = typeof canvas.getWidth === 'function' ? canvas.getWidth() : 1000;

            setPosition({
                top: Math.max(12, screenTop - 58),
                left: Math.max(150, Math.min(canvasWidth - 150, screenLeft + (screenWidth / 2))),
            });
            setActiveObject(active);
        };

        const handleClear = () => {
            setPosition(null);
            setActiveObject(null);
        };

        const handleMove = () => {
            if (canvas.isDragging) handleSelection();
        };

        canvas.on('selection:created', handleSelection);
        canvas.on('selection:updated', handleSelection);
        canvas.on('selection:cleared', handleClear);
        canvas.on('object:moving', handleSelection);
        canvas.on('object:scaling', handleSelection);
        canvas.on('object:rotating', handleSelection);
        canvas.on('mouse:move', handleMove);
        canvas.on('mouse:wheel', handleSelection);

        return () => {
            canvas.off('selection:created', handleSelection);
            canvas.off('selection:updated', handleSelection);
            canvas.off('selection:cleared', handleClear);
            canvas.off('object:moving', handleSelection);
            canvas.off('object:scaling', handleSelection);
            canvas.off('object:rotating', handleSelection);
            canvas.off('mouse:move', handleMove);
            canvas.off('mouse:wheel', handleSelection);
        };
    }, [canvas]);

    if (!position || !activeObject) return null;

    const dm = isDarkMode;

    return (
        <div
            className="studio-ctx-toolbar"
            data-dark={dm}
            style={{
                top: position.top,
                left: position.left,
            }}
        >
            <IconBtn onClick={onCopy} title="Duplicate (Ctrl+C)"><Copy size={15} /></IconBtn>

            <div className="ctx-tb-sep" />

            <IconBtn onClick={onBringForward} title="Bring Forward (])"><BringToFront size={15} /></IconBtn>
            <IconBtn onClick={onSendBackward} title="Send Backward ([)"><SendToBack size={15} /></IconBtn>

            <div className="ctx-tb-sep" />

            <div style={{ display: 'flex', gap: '5px', padding: '0 4px', alignItems: 'center' }}>
                {CTX_SWATCHES.map(c => (
                    <button
                        key={c}
                        type="button"
                        aria-label={`Color ${c}`}
                        onClick={(e) => { e.stopPropagation(); onColorChange(c); }}
                        className="ctx-tb-swatch"
                        style={{ backgroundColor: c }}
                    />
                ))}
            </div>

            <div className="ctx-tb-sep" />

            <IconBtn onClick={onDelete} title="Delete (Del)" danger><Trash2 size={15} /></IconBtn>
        </div>
    );
}
