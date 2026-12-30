import { useEffect, useState } from 'react';
import { Trash2, BringToFront, SendToBack, Copy, MessageCirclePlus } from 'lucide-react';

/* ──────────────────────────────────────────────
   CONTEXTUAL TOOLBAR COMPONENT
   ──────────────────────────────────────────────
   Automatically positions itself above the active
   Fabric.js selection, offering quick inline actions.
*/

const CTX_SWATCHES = ['#F23B13', '#FFE600', '#059669', '#2563EB', '#0F172A', '#FAF4EC'];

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

export default function ContextualToolbar({ canvas, isDarkMode, onDelete, onCopy, onBringForward, onSendBackward, onColorChange, onThread }) {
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
            const canvasWidth = canvas.getWidth?.() ?? window.innerWidth;
            const canvasHeight = canvas.getHeight?.() ?? window.innerHeight;
            const bottom = screenTop + br.height * zoom;
            if (active.isEditing || screenTop > canvasHeight || bottom < 0 || screenLeft > canvasWidth || screenLeft + screenWidth < 0) {
                setPosition(null);
                return;
            }
            // Leave space for the rail and the zoom pill. Flip below selections near the top.
            const margin = canvasWidth > 500 ? 80 : 8;
            const half = Math.min(202, (canvasWidth - margin - 8) / 2);
            const left = Math.max(margin + half, Math.min(canvasWidth - half - 8, screenLeft + screenWidth / 2));
            const minTop = canvasWidth <= 1040 ? 58 : 10;
            const toolbarHeight = canvasWidth < 420 ? 88 : 48;
            const above = screenTop - toolbarHeight - 12;
            const top = Math.max(minTop, Math.min(above < minTop ? bottom + 12 : above, canvasHeight - toolbarHeight - 100));
            setPosition(prev => prev?.left === left && prev?.top === top ? prev : { left, top });
            setActiveObject(active);
        };

        const handleClear = () => {
            setPosition(null);
            setActiveObject(null);
        };

        const handleRender = () => {
            if (canvas.getActiveObject()) handleSelection();
        };

        canvas.on('selection:created', handleSelection);
        canvas.on('selection:updated', handleSelection);
        canvas.on('selection:cleared', handleClear);
        canvas.on('after:render', handleRender);
        canvas.on('mouse:wheel', handleRender);

        return () => {
            canvas.off('selection:created', handleSelection);
            canvas.off('selection:updated', handleSelection);
            canvas.off('selection:cleared', handleClear);
            canvas.off('after:render', handleRender);
            canvas.off('mouse:wheel', handleRender);
        };
    }, [canvas]);

    if (!position || !activeObject) return null;

    const dm = isDarkMode;

    return (
        <div
            className="studio-ctx-toolbar"
            role="group"
            aria-label="Selection actions"
            data-dark={dm}
            style={{
                top: position.top,
                left: position.left,
            }}
        >
            {activeObject.id && onThread && (
                <IconBtn onClick={() => onThread(activeObject)} title="Discuss this object">
                    <MessageCirclePlus size={17} />
                </IconBtn>
            )}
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
