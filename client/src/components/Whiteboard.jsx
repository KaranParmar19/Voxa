import { useEffect, useRef, useState, useCallback } from 'react';
import * as fabric from 'fabric';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
    Pencil, Eraser, Trash2, Moon, Sun, Hand, Minus, Plus, MousePointer2,
    Square, Circle, Triangle, Type, Copy, Clipboard, ArrowUp, ArrowDown,
    ArrowUpRight, StickyNote, Workflow, Layout, MessageSquarePlus,
    Undo2, Redo2, Play, Sparkles, X, Grid3X3, Download, Keyboard,
    Maximize2, RotateCcw, FileImage, FileCode2
} from 'lucide-react';
import socket from '../services/socket';
import { initSnapping } from '../utils/snapping';
import { useAuth } from '../context/AuthContext';
import LiveCursors from './LiveCursors';
import ContextualToolbar from './ContextualToolbar';
import useImageUpload from '../hooks/useImageUpload';

/* ──────────────────────────────────────────────
   DESIGN TOKENS
   ────────────────────────────────────────────── */
const PALETTE = [
    '#0f172a', '#334155', '#64748b',
    '#2563eb', '#0284c7', '#059669',
    '#d97706', '#dc2626', '#7c3aed',
    '#db2777', '#f1f5f9', '#ffffff',
];


const STICKY_COLORS = [
    { id: 'yellow', label: 'Yellow', bg: '#FEF08A', border: '#FDE047', text: '#713F12' },
    { id: 'blue',   label: 'Blue',   bg: '#BAE6FD', border: '#7DD3FC', text: '#0369A1' },
    { id: 'pink',   label: 'Pink',   bg: '#FBCFE8', border: '#F472B6', text: '#9D174D' },
    { id: 'green',  label: 'Green',  bg: '#BBF7D0', border: '#86EFAC', text: '#15803D' },
    { id: 'orange', label: 'Orange', bg: '#FED7AA', border: '#FDBA74', text: '#9A3412' },
];

const FLOWCHART_PRESETS = [
    { id: 'start',       label: 'Start',       bg: '#0F172A', border: '#0F172A', text: '#FFFFFF' },
    { id: 'planning',    label: 'Planning',    bg: '#F97316', border: '#EA580C', text: '#FFFFFF' },
    { id: 'design',      label: 'Design',      bg: '#FACC15', border: '#EAB308', text: '#0F172A' },
    { id: 'development', label: 'Development', bg: '#10B981', border: '#059669', text: '#FFFFFF' },
    { id: 'review',      label: 'Review',      bg: '#EC4899', border: '#DB2777', text: '#FFFFFF' },
    { id: 'api',         label: 'API',         bg: '#3B82F6', border: '#2563EB', text: '#FFFFFF' },
    { id: 'launch',      label: 'Launch',      bg: '#0F172A', border: '#0F172A', text: '#FFFFFF' },
];

const WIREFRAME_PRESETS = [
    { id: 'mobile',  label: 'Mobile App',  desc: 'Header, Content & Nav' },
    { id: 'browser', label: 'Browser App', desc: 'Window & Bento Grid' },
    { id: 'schema',  label: 'DB Schema',   desc: 'Table & Typed Fields' },
    { id: 'card',    label: 'UI Card',     desc: 'Modal & Action CTA' },
];

const BRUSH_SIZES = [
    { value: 2, label: 'S' },
    { value: 4, label: 'M' },
    { value: 8, label: 'L' },
    { value: 14, label: 'XL' },
];

/* ──────────────────────────────────────────────
   WHITEBOARD COMPONENT
   ────────────────────────────────────────────── */
const ToolBtn = ({ active, disabled = false, onClick, title, children, className = '' }) => (
    <Motion.button
        type="button"
        whileHover={disabled ? undefined : { scale: 1.06 }}
        whileTap={disabled ? undefined : { scale: 0.92 }}
        disabled={disabled}
        onClick={onClick}
        title={title}
        aria-label={title}
        aria-pressed={active}
        className={`wb-tool-btn ${className}`}
        style={{
            width: '36px', height: '36px', borderRadius: '10px', border: 'none',
            cursor: disabled ? 'not-allowed' : 'pointer',
            opacity: disabled ? 0.35 : 1,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'background-color 0.15s ease, color 0.15s ease',
            background: 'transparent', color: 'var(--ink, #0C0C0E)',
        }}
    >
        {children}
    </Motion.button>
);

const Separator = ({ vertical = false }) => (
    <div style={{
        width: vertical ? '24px' : '1px',
        height: vertical ? '1px' : '24px',
        backgroundColor: 'var(--rule, #ddd)', flexShrink: 0, margin: vertical ? '4px 0' : '0 4px'
    }} />
);

const CUSTOM_PROPS = ['id', 'isSticky', 'stickyColor', 'isFlowNode', 'isWireframe', 'isCommentPin'];
const GRID_MODES = [
    { id: 'plain', label: 'Plain White' },
    { id: 'dot', label: 'Subtle Dot' },
    { id: 'blueprint', label: 'Blueprint Grid' },
];

const readInitialGridMode = () => {
    try {
        const direct = localStorage.getItem('voxa-canvas-grid');
        if (direct && GRID_MODES.some(g => g.id === direct)) return direct;
        const prefsRaw = localStorage.getItem('voxa:studio-prefs') || localStorage.getItem('voxa-prefs');
        if (prefsRaw) {
            const prefs = JSON.parse(prefsRaw);
            const style = prefs?.canvasStyle || prefs?.gridType;
            if (style === 'dots' || style === 'dot') return 'dot';
            if (style === 'lines' || style === 'blueprint' || style === 'grid') return 'blueprint';
            if (style === 'blank' || style === 'plain') return 'plain';
        }
    } catch {
        // Ignore storage errors
    }
    return 'plain';
};

export default function Whiteboard({ roomId, onError, active = true, readOnly = false, followingId, initialData, isDarkMode, onToggleTheme, onOpenShortcuts }) {
    const { user } = useAuth();
    const canvasRef = useRef(null);
    const wrapperRef = useRef(null);
    const activeCanvasRef = useRef(null);
    const activeCtxRef = useRef(null);
    const [canvas, setCanvas] = useState(null);
    const isDrawingRef = useRef(false);

    // Add ref to track followingId without dependency loops in socket effects
    const followingIdRef = useRef(followingId);
    useEffect(() => { followingIdRef.current = followingId; }, [followingId]);

    // Viewport state
    const viewportRef = useRef({ zoom: 1, offsetX: 0, offsetY: 0 });
    const isPanningRef = useRef(false);
    const panStartRef = useRef({ x: 0, y: 0 });
    const [vp, setViewport] = useState({ zoom: 1, offsetX: 0, offsetY: 0 });

    // Toolbar state
    const [color, setColor] = useState('#0f172a');
    const [width, setWidth] = useState(3);
    const [selectedTool, setTool] = useState('pencil');
    const tool = readOnly ? 'hand' : selectedTool;
    const [stickyColor, setStickyColor] = useState('yellow');
    const stickyColorRef = useRef(stickyColor);
    useEffect(() => { stickyColorRef.current = stickyColor; }, [stickyColor]);
    const [flowPreset, setFlowPreset] = useState('planning');
    const flowPresetRef = useRef(flowPreset);
    useEffect(() => { flowPresetRef.current = flowPreset; }, [flowPreset]);
    const [wireframePreset, setWireframePreset] = useState('mobile');
    const wireframePresetRef = useRef(wireframePreset);
    useEffect(() => { wireframePresetRef.current = wireframePreset; }, [wireframePreset]);
    const [isPresenting, setIsPresenting] = useState(false);
    const undoStackRef = useRef([]);
    const redoStackRef = useRef([]);
    const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });
    const syncHistory = useCallback(() => {
        setHistoryCounts({ undo: undoStackRef.current.length, redo: redoStackRef.current.length });
    }, []);
    const darkMode = isDarkMode;
    const [showPalette, setShowPalette] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [showClearConfirm, setShowClearConfirm] = useState(false);
    const [gridMode, setGridMode] = useState(readInitialGridMode);

    const cycleGridMode = useCallback(() => {
        setGridMode(prev => {
            const idx = GRID_MODES.findIndex(g => g.id === prev);
            const next = GRID_MODES[(idx + 1) % GRID_MODES.length].id;
            try { localStorage.setItem('voxa-canvas-grid', next); } catch { /* ignore */ }
            return next;
        });
    }, []);

    // Refs for event handlers to access latest state without re-binding
    const toolRef = useRef(tool);
    const colorRef = useRef(color);
    const widthRef = useRef(width);
    const isErasingRef = useRef(false);
    const erasingMapRef = useRef(new Map());

    useEffect(() => { toolRef.current = tool; }, [tool]);
    useEffect(() => { colorRef.current = color; }, [color]);
    useEffect(() => { widthRef.current = width; }, [width]);


    // Remote drawing
    const remotePathsRef = useRef({});

    // Live Cursors
    const [, setCursors] = useState({});
    const remoteSelectionsRef = useRef({});
    // Invalidate unfinished Fabric image/group loads when a newer mutation arrives.
    const loadingObjects = useRef(new Map());
    const applyVp = (c, vp) => {
        if (!c || c.disposed || c.destroyed) return;
        c.setViewportTransform([vp.zoom, 0, 0, vp.zoom, vp.offsetX, vp.offsetY]);
        c.calcOffset();
        c.requestRenderAll();
        setViewport(vp);

    };

    const vpEmitTimer = useRef(0);
    const emitVp = useCallback((vp) => {
        const now = Date.now();
        if (now - vpEmitTimer.current < 30) return;
        vpEmitTimer.current = now;
        socket.emit('viewport-change', { roomId, viewport: vp });
    }, [roomId]);

    const resetBoard = useCallback(() => {
        loadingObjects.current.clear();
        if (!canvas || canvas.disposed) return;
        canvas.clear();
        canvas.set('backgroundColor', 'transparent');
        remotePathsRef.current = {};
        undoStackRef.current = [];
        redoStackRef.current = [];
        setHistoryCounts({ undo: 0, redo: 0 });
        canvas.renderAll();
    }, [canvas]);

    const onErrorRef = useRef(onError);
    useEffect(() => { onErrorRef.current = onError; }, [onError]);

    const restoreObjects = useCallback((board, entries, frame = false) => {
        const loads = loadingObjects.current;
        const tasks = entries.map(async entry => {
            const data = entry.object || entry;
            const token = Symbol();
            loads.set(data.id, token);
            try {
                const [object] = await fabric.util.enlivenObjects([data]);
                return { object, token, id: data.id };
            } catch {
                if (loads.get(data.id) === token) {
                    loads.delete(data.id);
                    onErrorRef.current?.('A board item could not be loaded.');
                }
            }
        });
        Promise.all(tasks).then(items => {
            if (board.disposed || board.destroyed) return;
            for (const item of items) {
                if (!item || !item.object || loads.get(item.id) !== item.token) continue;
                loads.delete(item.id);
                const existing = board.getObjects().find(o => o.id === item.id);
                if (existing) {
                    const index = board.getObjects().indexOf(existing);
                    board.remove(existing);
                    board.insertAt(index, item.object);
                } else board.add(item.object);
            }
            if (frame && board.getWidth() < 700 && board.getObjects().length) {
                const bounds = board.getObjects().map(o => o.getBoundingRect());
                const x = Math.min(...bounds.map(b => b.left));
                const y = Math.min(...bounds.map(b => b.top));
                const width = Math.max(...bounds.map(b => b.left + b.width)) - x;
                const height = Math.max(...bounds.map(b => b.top + b.height)) - y;
                const zoom = Math.max(.1, Math.min(1, (board.getWidth() - 120) / Math.max(1, width),
                    (board.getHeight() - 160) / Math.max(1, height)));
                viewportRef.current = {
                    zoom, offsetX: board.getWidth() / 2 + 22 - (x + width / 2) * zoom,
                    offsetY: board.getHeight() / 2 - (y + height / 2) * zoom,
                };
                applyVp(board, viewportRef.current);
            }
            board.requestRenderAll();
        });
    }, []);

    // Context Menu
    const [contextMenu, setContextMenu] = useState(null);
    const clipboardRef = useRef(null);

    const [hasInteracted, setHasInteracted] = useState(initialData?.whiteboardObjects?.length > 0);
    const [isLost, setIsLost] = useState(false);


    const initialObjectsRef = useRef(initialData?.whiteboardObjects);

    /* ═══════════════════════════════════════════
       CANVAS INITIALIZATION
       ═══════════════════════════════════════════ */
    useEffect(() => {
        if (!canvasRef.current || !wrapperRef.current) return;
        const loads = loadingObjects.current;
        const newCanvas = new fabric.Canvas(canvasRef.current, {
            isDrawingMode: false,
            width: wrapperRef.current.clientWidth || 800,
            height: wrapperRef.current.clientHeight || 600,
            backgroundColor: 'transparent',
        });

        // Ensure stroke width doesn't scale when objects are resized
        fabric.Object.prototype.strokeUniform = true;

        // Listen for interactions to hide empty state
        newCanvas.on('mouse:down', () => setHasInteracted(true));

        const brush = new fabric.PencilBrush(newCanvas);
        brush.color = '#0f172a';
        brush.width = 3;
        newCanvas.freeDrawingBrush = brush;
        setCanvas(newCanvas);

        // Initialize snapping behavior
        initSnapping(newCanvas);

        if (initialObjectsRef.current?.length) restoreObjects(newCanvas, initialObjectsRef.current, true);

        return () => {
            loads.clear();
            newCanvas.dispose();
            setCanvas(null);
        };
    }, [roomId, restoreObjects]);

    /* ═══════════════════════════════════════════
       ACTIVE CANVAS INITIALIZATION & DRAWING
       ═══════════════════════════════════════════ */
    useEffect(() => {
        if (!activeCanvasRef.current || !wrapperRef.current) return;
        const resizeActiveCanvas = () => {
            if (!activeCanvasRef.current || !wrapperRef.current) return;
            const dpr = window.devicePixelRatio || 1;
            activeCanvasRef.current.width = wrapperRef.current.clientWidth * dpr;
            activeCanvasRef.current.height = wrapperRef.current.clientHeight * dpr;
            activeCanvasRef.current.style.width = `${wrapperRef.current.clientWidth}px`;
            activeCanvasRef.current.style.height = `${wrapperRef.current.clientHeight}px`;
            const ctx = activeCanvasRef.current.getContext('2d', { desynchronized: true });
            activeCtxRef.current = ctx;
        };
        resizeActiveCanvas();
        const ro = new ResizeObserver(resizeActiveCanvas);
        ro.observe(wrapperRef.current);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        const activeLayer = activeCanvasRef.current;
        if (!activeLayer || !canvas) return;

        let points = [];
        let isDrawing = false;
        let rAFId = null;
        let needsRender = false;
        let lastEmitTime = 0;

        const renderStroke = () => {
            if (!needsRender) {
                rAFId = window.requestAnimationFrame(renderStroke);
                return;
            }
            needsRender = false;
            const ctx = activeCtxRef.current;
            if (!ctx) return;

            const dpr = window.devicePixelRatio || 1;
            ctx.clearRect(0, 0, activeLayer.width, activeLayer.height);
            if (points.length === 0) {
                rAFId = window.requestAnimationFrame(renderStroke);
                return;
            }

            const vp = viewportRef.current;
            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.translate(vp.offsetX, vp.offsetY);
            ctx.scale(vp.zoom, vp.zoom);

            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = colorRef.current;
            ctx.lineWidth = widthRef.current;

            ctx.beginPath();
            if (points.length < 3) {
                ctx.moveTo(points[0].x, points[0].y);
                ctx.lineTo(points[0].x, points[0].y + 0.001);
            } else {
                ctx.moveTo(points[0].x, points[0].y);
                for (let i = 1; i < points.length - 1; i++) {
                    const xc = (points[i].x + points[i + 1].x) / 2;
                    const yc = (points[i].y + points[i + 1].y) / 2;
                    ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
                }
                ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
            }
            ctx.stroke();
            ctx.restore();

            rAFId = window.requestAnimationFrame(renderStroke);
        };

        const getCanvasPoint = (e) => {
            const rect = activeLayer.getBoundingClientRect();
            const screenX = e.clientX - rect.left;
            const screenY = e.clientY - rect.top;
            const vp = viewportRef.current;
            return {
                x: (screenX - vp.offsetX) / vp.zoom,
                y: (screenY - vp.offsetY) / vp.zoom
            };
        };

        const onPointerDown = (e) => {
            if (toolRef.current !== 'pencil' || e.button !== 0) return;
            isDrawing = true;
            setHasInteracted(true);
            points = [getCanvasPoint(e)];
            needsRender = true;
            activeLayer.setPointerCapture(e.pointerId);

            socket.emit('interaction-start', {
                roomId,
                data: { x: points[0].x, y: points[0].y, color: colorRef.current, width: widthRef.current }
            });
        };

        const onPointerMove = (e) => {
            if (!isDrawing) return;
            const pt = getCanvasPoint(e);
            const lastPt = points[points.length - 1];

            // Distance-based thinning
            if (Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) > 2 / viewportRef.current.zoom) {
                points.push(pt);
                needsRender = true;

                const now = Date.now();
                if (now - lastEmitTime > 25) {
                    lastEmitTime = now;
                    socket.emit('interaction-update', { roomId, data: { x: pt.x, y: pt.y } });
                }
            }
        };

        const onPointerUp = (e) => {
            if (!isDrawing) return;
            isDrawing = false;
            activeLayer.releasePointerCapture(e.pointerId);

            const ctx = activeCtxRef.current;
            if (ctx) ctx.clearRect(0, 0, activeLayer.width, activeLayer.height);
            needsRender = false;

            if (points.length > 0) {
                let pathString = '';
                if (points.length < 3) {
                    pathString = `M ${points[0].x} ${points[0].y} L ${points[0].x} ${points[0].y + 0.001}`;
                } else {
                    pathString = `M ${points[0].x} ${points[0].y}`;
                    for (let i = 1; i < points.length - 1; i++) {
                        const xc = (points[i].x + points[i + 1].x) / 2;
                        const yc = (points[i].y + points[i + 1].y) / 2;
                        pathString += ` Q ${points[i].x} ${points[i].y}, ${xc} ${yc}`;
                    }
                    pathString += ` L ${points[points.length - 1].x} ${points[points.length - 1].y}`;
                }

                const path = new fabric.Path(pathString, {
                    fill: '',
                    stroke: colorRef.current,
                    strokeWidth: widthRef.current,
                    strokeLineCap: 'round',
                    strokeLineJoin: 'round',
                    id: Date.now().toString(36) + Math.random().toString(36).substring(2),
                    selectable: true,
                    evented: true
                });

                canvas.add(path);
                canvas.requestRenderAll();
                const serialized = path.toObject(CUSTOM_PROPS);
                undoStackRef.current.push({ type: 'add', id: path.id, objData: serialized });
                redoStackRef.current = [];
                syncHistory();
                socket.emit('draw-data', { roomId, data: serialized });

                // Trigger canvas mouse:up so the checkLost effect registers the new object bounds
                canvas.fire('mouse:up');
            }
            points = [];
            socket.emit('interaction-end', { roomId });
        };

        activeLayer.addEventListener('pointerdown', onPointerDown);
        activeLayer.addEventListener('pointermove', onPointerMove);
        activeLayer.addEventListener('pointerup', onPointerUp);
        activeLayer.addEventListener('pointercancel', onPointerUp);
        rAFId = window.requestAnimationFrame(renderStroke);

        return () => {
            activeLayer.removeEventListener('pointerdown', onPointerDown);
            activeLayer.removeEventListener('pointermove', onPointerMove);
            activeLayer.removeEventListener('pointerup', onPointerUp);
            activeLayer.removeEventListener('pointercancel', onPointerUp);
            if (rAFId) window.cancelAnimationFrame(rAFId);
        };
    }, [canvas, roomId, syncHistory]);

    // Viewport Lost Check Effect
    useEffect(() => {
        if (!canvas) return;
        const checkLost = () => {
            const objects = canvas.getObjects();
            if (objects.length === 0) {
                setIsLost(false);
                return;
            }
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            objects.forEach(obj => {
                const br = obj.getBoundingRect(true, true);
                if (br.left < minX) minX = br.left;
                if (br.top < minY) minY = br.top;
                if (br.left + br.width > maxX) maxX = br.left + br.width;
                if (br.top + br.height > maxY) maxY = br.top + br.height;
            });

            const vpt = canvas.viewportTransform;
            const zoom = canvas.getZoom();
            const cvsW = canvas.getWidth();
            const cvsH = canvas.getHeight();

            const viewMinX = -vpt[4] / zoom;
            const viewMinY = -vpt[5] / zoom;
            const viewMaxX = viewMinX + cvsW / zoom;
            const viewMaxY = viewMinY + cvsH / zoom;

            // Margin threshold for considering the user "lost" (half screen away)
            const marginX = cvsW / zoom * 0.5;
            const marginY = cvsH / zoom * 0.5;
            const isOutside = viewMaxX < minX - marginX ||
                viewMinX > maxX + marginX ||
                viewMaxY < minY - marginY ||
                viewMinY > maxY + marginY;

            setIsLost(isOutside);
        };

        canvas.on('mouse:up', checkLost);
        canvas.on('mouse:wheel', checkLost);
        return () => {
            canvas.off('mouse:up', checkLost);
            canvas.off('mouse:wheel', checkLost);
        };
    }, [canvas]);

    const handleReturnToContent = useCallback(() => {
        if (!canvas) return;
        const objects = canvas.getObjects();
        let targetZoom = 1;
        let targetOffsetX = 0;
        let targetOffsetY = 0;

        if (objects.length > 0) {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            objects.forEach(obj => {
                const br = obj.getBoundingRect(true, true);
                if (br.left < minX) minX = br.left;
                if (br.top < minY) minY = br.top;
                if (br.left + br.width > maxX) maxX = br.left + br.width;
                if (br.top + br.height > maxY) maxY = br.top + br.height;
            });
            const contentCenterX = minX + (maxX - minX) / 2;
            const contentCenterY = minY + (maxY - minY) / 2;
            const canvasWidth = canvas.getWidth();
            const canvasHeight = canvas.getHeight();
            targetZoom = Math.max(0.1, Math.min(1,
                (canvasWidth - 120) / Math.max(1, maxX - minX),
                (canvasHeight - 160) / Math.max(1, maxY - minY)));
            targetOffsetX = (canvasWidth / 2) - (contentCenterX * targetZoom);
            targetOffsetY = (canvasHeight / 2) - (contentCenterY * targetZoom);
        }

        const startZoom = viewportRef.current.zoom;
        const startOffsetX = viewportRef.current.offsetX;
        const startOffsetY = viewportRef.current.offsetY;
        const duration = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 1 : 380;
        const startTime = performance.now();
        const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

        const animateVp = (now) => {
            if (canvas.disposed || canvas.destroyed) return;
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const ease = easeOutQuart(progress);

            const nv = {
                zoom: startZoom + (targetZoom - startZoom) * ease,
                offsetX: startOffsetX + (targetOffsetX - startOffsetX) * ease,
                offsetY: startOffsetY + (targetOffsetY - startOffsetY) * ease
            };

            viewportRef.current = nv;
            applyVp(canvas, nv);
            emitVp(nv);

            if (progress < 1) {
                requestAnimationFrame(animateVp);
            } else {
                setIsLost(false);
            }
        };
        requestAnimationFrame(animateVp);
    }, [canvas, emitVp]);

    /* ═══════════════════════════════════════════
       FABRIC STENCIL, FLOWCHART & COMMENT BUILDERS
       ═══════════════════════════════════════════ */
    const genId = () => Date.now().toString(36) + Math.random().toString(36).substring(2, 7);

    const createStickyNoteObj = useCallback((cx, cy, colorId = 'yellow', labelText = 'Sprint Goals', angleOverride = null) => {
        const colorConfig = STICKY_COLORS.find(c => c.id === colorId) || STICKY_COLORS[0];
        const rect = new fabric.Rect({
            left: 0, top: 0, originX: 'center', originY: 'center',
            width: 150, height: 150, rx: 10, ry: 10,
            fill: colorConfig.bg, stroke: colorConfig.border, strokeWidth: 1.5,
            shadow: new fabric.Shadow({ color: 'rgba(15, 23, 42, 0.12)', blur: 14, offsetX: 2, offsetY: 6 }),
        });
        const text = new fabric.IText(labelText, {
            left: 0, top: 0, originX: 'center', originY: 'center',
            fontSize: 18, fontFamily: "'Caveat', 'DM Sans', cursive, sans-serif",
            fontWeight: 'bold', fill: colorConfig.text, textAlign: 'center',
        });
        const tilt = angleOverride !== null ? angleOverride : parseFloat((Math.random() * 4 - 2).toFixed(1));
        return new fabric.Group([rect, text], {
            left: cx - 75, top: cy - 75, angle: tilt,
            id: genId(), subTargetCheck: true, isSticky: true, stickyColor: colorConfig.id,
        });
    }, []);

    const createFlowchartNodeObj = useCallback((cx, cy, presetId = 'planning', customLabel = null) => {
        const preset = FLOWCHART_PRESETS.find(p => p.id === presetId) || FLOWCHART_PRESETS[1];
        const rect = new fabric.Rect({
            left: 0, top: 0, originX: 'center', originY: 'center',
            width: 136, height: 44, rx: 22, ry: 22,
            fill: preset.bg, stroke: preset.border, strokeWidth: 1.5,
            shadow: new fabric.Shadow({ color: 'rgba(15, 23, 42, 0.14)', blur: 10, offsetX: 0, offsetY: 4 }),
        });
        const text = new fabric.IText(customLabel || preset.label, {
            left: 0, top: 0, originX: 'center', originY: 'center',
            fontSize: 13, fontFamily: "'DM Sans', sans-serif",
            fontWeight: '700', fill: preset.text, textAlign: 'center',
        });
        return new fabric.Group([rect, text], {
            left: cx - 68, top: cy - 22,
            id: genId(), subTargetCheck: true, isFlowNode: true,
        });
    }, []);

    const createArrowConnectorObj = useCallback((x1, y1, x2, y2, strokeColor = '#475569') => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const angleRad = Math.atan2(dy, dx);
        const angleDeg = (angleRad * 180) / Math.PI;
        const len = Math.max(24, Math.hypot(dx, dy));
        const half = len / 2;
        const line = new fabric.Line([-half, 0, half - 8, 0], {
            stroke: strokeColor, strokeWidth: 2, originX: 'center', originY: 'center',
        });
        const head = new fabric.Triangle({
            width: 10, height: 12, fill: strokeColor,
            left: half - 4, top: 0, originX: 'center', originY: 'center', angle: 90,
        });
        return new fabric.Group([line, head], {
            left: (x1 + x2) / 2, top: (y1 + y2) / 2, originX: 'center', originY: 'center',
            angle: angleDeg, id: genId(),
        });
    }, []);

    const createCommentPinObj = useCallback((cx, cy, authorName = 'Teammate', commentText = 'Need clarification here', accentColor = '#2563EB') => {
        const card = new fabric.Rect({
            left: 0, top: 0, originX: 'center', originY: 'center',
            width: 216, height: 64, rx: 12, ry: 12,
            fill: '#FFFFFF', stroke: '#CBD5E1', strokeWidth: 1.5,
            shadow: new fabric.Shadow({ color: 'rgba(15, 23, 42, 0.12)', blur: 16, offsetX: 0, offsetY: 6 }),
        });
        const avatar = new fabric.Circle({
            left: -78, top: 0, originX: 'center', originY: 'center',
            radius: 15, fill: accentColor,
        });
        const initial = new fabric.IText((authorName[0] || 'U').toUpperCase(), {
            left: -78, top: 0, originX: 'center', originY: 'center',
            fontSize: 12, fontFamily: "'DM Sans', sans-serif", fontWeight: '700', fill: '#FFFFFF',
        });
        const author = new fabric.IText(authorName, {
            left: -54, top: -11, originX: 'left', originY: 'center',
            fontSize: 12, fontFamily: "'DM Sans', sans-serif", fontWeight: '700', fill: '#0F172A',
        });
        const body = new fabric.IText(commentText, {
            left: -54, top: 10, originX: 'left', originY: 'center',
            fontSize: 11.5, fontFamily: "'DM Sans', sans-serif", fill: '#475569',
        });
        return new fabric.Group([card, avatar, initial, author, body], {
            left: cx - 108, top: cy - 32,
            id: genId(), subTargetCheck: true, isCommentPin: true,
        });
    }, []);

    const createWireframeStencilObj = useCallback((cx, cy, presetId = 'mobile') => {
        const id = genId();
        if (presetId === 'browser') {
            const win = new fabric.Rect({ left: 0, top: 0, originX: 'center', originY: 'center', width: 260, height: 176, rx: 10, ry: 10, fill: '#FFFFFF', stroke: '#64748B', strokeWidth: 1.5, shadow: new fabric.Shadow({ color: 'rgba(15, 23, 42, 0.1)', blur: 12, offsetY: 4 }) });
            const bar = new fabric.Rect({ left: 0, top: -72, originX: 'center', originY: 'center', width: 256, height: 28, rx: 4, ry: 4, fill: '#F1F5F9', stroke: '#E2E8F0', strokeWidth: 1 });
            const d1 = new fabric.Circle({ left: -112, top: -72, originX: 'center', originY: 'center', radius: 4, fill: '#EF4444' });
            const d2 = new fabric.Circle({ left: -100, top: -72, originX: 'center', originY: 'center', radius: 4, fill: '#F59E0B' });
            const d3 = new fabric.Circle({ left: -88, top: -72, originX: 'center', originY: 'center', radius: 4, fill: '#10B981' });
            const barLabel = new fabric.IText('voxa.studio/app', { left: 0, top: -72, originX: 'center', originY: 'center', fontSize: 11, fontFamily: "'JetBrains Mono', monospace", fill: '#475569' });
            const side = new fabric.Rect({ left: -82, top: 14, originX: 'center', originY: 'center', width: 72, height: 124, rx: 6, ry: 6, fill: '#F1F5F9', stroke: '#CBD5E1', strokeWidth: 1 });
            const heroBox = new fabric.Rect({ left: 40, top: -18, originX: 'center', originY: 'center', width: 152, height: 58, rx: 6, ry: 6, fill: '#EFF6FF', stroke: '#BFDBFE', strokeWidth: 1 });
            const heroTxt = new fabric.IText('Hero Canvas', { left: 40, top: -18, originX: 'center', originY: 'center', fontSize: 11, fontWeight: '600', fontFamily: "'DM Sans', sans-serif", fill: '#1D4ED8' });
            const gridBox = new fabric.Rect({ left: 40, top: 48, originX: 'center', originY: 'center', width: 152, height: 56, rx: 6, ry: 6, fill: '#F8FAFC', stroke: '#CBD5E1', strokeWidth: 1 });
            const gridTxt = new fabric.IText('Bento Modules', { left: 40, top: 48, originX: 'center', originY: 'center', fontSize: 11, fontFamily: "'DM Sans', sans-serif", fill: '#475569' });
            return new fabric.Group([win, bar, d1, d2, d3, barLabel, side, heroBox, heroTxt, gridBox, gridTxt], {
                left: cx - 130, top: cy - 88, id, subTargetCheck: true, isWireframe: true,
            });
        }
        if (presetId === 'schema') {
            const box = new fabric.Rect({ left: 0, top: 0, originX: 'center', originY: 'center', width: 184, height: 136, rx: 8, ry: 8, fill: '#FFFFFF', stroke: '#3B82F6', strokeWidth: 1.5, shadow: new fabric.Shadow({ color: 'rgba(37, 99, 235, 0.12)', blur: 12, offsetY: 4 }) });
            const hdr = new fabric.Rect({ left: 0, top: -48, originX: 'center', originY: 'center', width: 180, height: 36, rx: 6, ry: 6, fill: '#EFF6FF' });
            const title = new fabric.IText('Database Schema', { left: 0, top: -48, originX: 'center', originY: 'center', fontSize: 12, fontWeight: '700', fontFamily: "'DM Sans', sans-serif", fill: '#1D4ED8' });
            const f1 = new fabric.IText('id        UUID (PK)', { left: -74, top: -12, originX: 'left', originY: 'center', fontSize: 11, fontFamily: "'JetBrains Mono', monospace", fill: '#334155' });
            const f2 = new fabric.IText('room_id   String', { left: -74, top: 14, originX: 'left', originY: 'center', fontSize: 11, fontFamily: "'JetBrains Mono', monospace", fill: '#334155' });
            const f3 = new fabric.IText('objects   JSONB[]', { left: -74, top: 40, originX: 'left', originY: 'center', fontSize: 11, fontFamily: "'JetBrains Mono', monospace", fill: '#334155' });
            return new fabric.Group([box, hdr, title, f1, f2, f3], {
                left: cx - 92, top: cy - 68, id, subTargetCheck: true, isWireframe: true,
            });
        }
        if (presetId === 'card') {
            const box = new fabric.Rect({ left: 0, top: 0, originX: 'center', originY: 'center', width: 190, height: 124, rx: 12, ry: 12, fill: '#FFFFFF', stroke: '#CBD5E1', strokeWidth: 1.5, shadow: new fabric.Shadow({ color: 'rgba(15, 23, 42, 0.1)', blur: 14, offsetY: 4 }) });
            const title = new fabric.IText('Feature Card', { left: 0, top: -32, originX: 'center', originY: 'center', fontSize: 14, fontWeight: '700', fontFamily: "'DM Sans', sans-serif", fill: '#0F172A' });
            const sub = new fabric.IText('Double-click text to edit', { left: 0, top: -8, originX: 'center', originY: 'center', fontSize: 11, fontFamily: "'DM Sans', sans-serif", fill: '#64748B' });
            const btn = new fabric.Rect({ left: 0, top: 30, originX: 'center', originY: 'center', width: 144, height: 30, rx: 15, ry: 15, fill: '#2563EB' });
            const btnTxt = new fabric.IText('Continue →', { left: 0, top: 30, originX: 'center', originY: 'center', fontSize: 11.5, fontWeight: '600', fontFamily: "'DM Sans', sans-serif", fill: '#FFFFFF' });
            return new fabric.Group([box, title, sub, btn, btnTxt], {
                left: cx - 95, top: cy - 62, id, subTargetCheck: true, isWireframe: true,
            });
        }
        // Default: 'mobile' wireframe phone frame matching mockup
        const outer = new fabric.Rect({ left: 0, top: 0, originX: 'center', originY: 'center', width: 168, height: 296, rx: 22, ry: 22, fill: '#FFFFFF', stroke: '#475569', strokeWidth: 2, shadow: new fabric.Shadow({ color: 'rgba(15, 23, 42, 0.12)', blur: 16, offsetY: 6 }) });
        const screen = new fabric.Rect({ left: 0, top: 0, originX: 'center', originY: 'center', width: 152, height: 274, rx: 14, ry: 14, fill: '#F8FAFC', stroke: '#CBD5E1', strokeWidth: 1 });
        const hdrBox = new fabric.Rect({ left: 0, top: -106, originX: 'center', originY: 'center', width: 134, height: 38, rx: 6, ry: 6, fill: '#E2E8F0', stroke: '#94A3B8', strokeWidth: 1 });
        const hdrTxt = new fabric.IText('Header', { left: 0, top: -106, originX: 'center', originY: 'center', fontSize: 12, fontWeight: '600', fontFamily: "'DM Sans', sans-serif", fill: '#334155' });
        const cntBox = new fabric.Rect({ left: 0, top: -4, originX: 'center', originY: 'center', width: 134, height: 146, rx: 6, ry: 6, fill: '#E2E8F0', stroke: '#94A3B8', strokeWidth: 1 });
        const cntTxt = new fabric.IText('Content', { left: 0, top: -4, originX: 'center', originY: 'center', fontSize: 13, fontWeight: '600', fontFamily: "'DM Sans', sans-serif", fill: '#475569' });
        const navBox = new fabric.Rect({ left: 0, top: 102, originX: 'center', originY: 'center', width: 134, height: 38, rx: 6, ry: 6, fill: '#E2E8F0', stroke: '#94A3B8', strokeWidth: 1 });
        const navTxt = new fabric.IText('Nav Bar', { left: 0, top: 102, originX: 'center', originY: 'center', fontSize: 12, fontWeight: '600', fontFamily: "'DM Sans', sans-serif", fill: '#334155' });
        return new fabric.Group([outer, screen, hdrBox, hdrTxt, cntBox, cntTxt, navBox, navTxt], {
            left: cx - 84, top: cy - 148, id, subTargetCheck: true, isWireframe: true,
        });
    }, []);

    const loadSprintTemplate = useCallback(() => {
        if (!canvas) return;
        const w = canvas.getWidth() || 1200;
        const h = canvas.getHeight() || 720;
        const ox = Math.max(80, w / 2 - 560);
        const oy = Math.max(90, h / 2 - 260);

        const items = [
            // Flowchart horizontal pipeline
            createFlowchartNodeObj(ox + 120, oy + 210, 'start', 'Start'),
            createArrowConnectorObj(ox + 194, oy + 210, ox + 266, oy + 210),
            createFlowchartNodeObj(ox + 340, oy + 210, 'planning', 'Planning'),
            createArrowConnectorObj(ox + 414, oy + 210, ox + 486, oy + 210),
            createFlowchartNodeObj(ox + 560, oy + 210, 'design', 'Design'),
            createArrowConnectorObj(ox + 634, oy + 210, ox + 706, oy + 210),
            createFlowchartNodeObj(ox + 780, oy + 210, 'development', 'Development'),
            createArrowConnectorObj(ox + 854, oy + 210, ox + 926, oy + 210),
            createFlowchartNodeObj(ox + 1000, oy + 210, 'review', 'Review'),
            createArrowConnectorObj(ox + 1074, oy + 210, ox + 1146, oy + 210),
            createFlowchartNodeObj(ox + 1220, oy + 210, 'launch', 'Launch'),

            // Top API & DB Schema branch
            createFlowchartNodeObj(ox + 560, oy + 75, 'api', 'API Gateway'),
            createArrowConnectorObj(ox + 560, oy + 102, ox + 560, oy + 182),
            createWireframeStencilObj(ox + 560, oy + 365, 'schema'),
            createArrowConnectorObj(ox + 560, oy + 236, ox + 560, oy + 292),

            // Sticky Notes across canvas
            createStickyNoteObj(ox + 210, oy + 85, 'yellow', 'Sprint Goals', -2.5),
            createStickyNoteObj(ox + 840, oy + 70, 'blue', 'API Integration', 2.0),
            createStickyNoteObj(ox + 950, oy + 345, 'pink', 'UI Updates', -1.8),
            createStickyNoteObj(ox + 760, oy + 455, 'green', 'UI Updates\nby 3pm', 1.4),
            createStickyNoteObj(ox + 935, oy + 465, 'green', 'User Flow\nfeedback', -1.2),

            // Mobile Wireframe on bottom-left
            createWireframeStencilObj(ox + 205, oy + 415, 'mobile'),

            // Collaborator comment pins on bottom-right
            createCommentPinObj(ox + 1170, oy + 340, 'Aisha', 'Need clarification here', '#10B981'),
            createCommentPinObj(ox + 1170, oy + 425, 'Sarah', 'Looks good, Liam!', '#2563EB'),
        ];

        items.forEach(item => {
            canvas.add(item);
            undoStackRef.current.push({ type: 'add', objData: item.toObject(CUSTOM_PROPS), id: item.id });
            socket.emit('draw-data', { roomId, data: item.toObject(CUSTOM_PROPS) });
        });
        redoStackRef.current = [];
        syncHistory();
        setHasInteracted(true);
        setTool('select');
        canvas.requestRenderAll();
    }, [canvas, roomId, syncHistory, createFlowchartNodeObj, createArrowConnectorObj, createWireframeStencilObj, createStickyNoteObj, createCommentPinObj]);

    const loadSprintTemplateRef = useRef(loadSprintTemplate);
    useEffect(() => { loadSprintTemplateRef.current = loadSprintTemplate; }, [loadSprintTemplate]);

    const handleUndo = useCallback(async () => {
        if (!canvas || undoStackRef.current.length === 0) return;
        const last = undoStackRef.current.pop();
        if (last?.type === 'remove' && Array.isArray(last.items)) {
            try {
                const objs = await fabric.util.enlivenObjects(last.items);
                objs.forEach(obj => {
                    canvas.add(obj);
                    socket.emit('draw-data', { roomId, data: obj.toObject(CUSTOM_PROPS) });
                });
                redoStackRef.current.push(last);
                canvas.requestRenderAll();
            } catch (err) {
                console.error('Undo restore error:', err);
            }
        } else if (last?.id) {
            const obj = canvas.getObjects().find(o => o.id === last.id);
            if (obj) {
                redoStackRef.current.push({ type: 'add', id: obj.id, objData: obj.toObject(CUSTOM_PROPS) });
                canvas.remove(obj);
                canvas.discardActiveObject();
                canvas.requestRenderAll();
                socket.emit('delete-object', { roomId, objectId: obj.id });
            }
        }
        syncHistory();
    }, [canvas, roomId, syncHistory]);

    const handleRedo = useCallback(async () => {
        if (!canvas || redoStackRef.current.length === 0) return;
        const item = redoStackRef.current.pop();
        if (item?.type === 'remove' && Array.isArray(item.items)) {
            item.items.forEach(data => {
                const existing = canvas.getObjects().find(o => o.id === data.id);
                if (existing) {
                    canvas.remove(existing);
                    socket.emit('delete-object', { roomId, objectId: existing.id });
                }
            });
            undoStackRef.current.push(item);
            canvas.discardActiveObject();
            canvas.requestRenderAll();
        } else if (item?.objData) {
            try {
                const objs = await fabric.util.enlivenObjects([item.objData]);
                objs.forEach(obj => {
                    canvas.add(obj);
                    undoStackRef.current.push({ type: 'add', id: obj.id, objData: item.objData });
                    socket.emit('draw-data', { roomId, data: item.objData });
                });
                canvas.requestRenderAll();
            } catch (err) {
                console.error('Redo error:', err);
            }
        }
        syncHistory();
    }, [canvas, roomId, syncHistory]);

    /* ═══════════════════════════════════════════
       SOCKET DRAWING EVENTS
       ═══════════════════════════════════════════ */
    useEffect(() => {
        if (!canvas || !socket) return;

        const markObjectsAtPoint = (pt) => {
            const hitRadius = Math.max(10, widthRef.current * 2.5) / Math.max(0.25, viewportRef.current.zoom);
            let changed = false;
            canvas.getObjects().forEach(obj => {
                if (erasingMapRef.current.has(obj)) return;
                const br = obj.getBoundingRect(true, true);
                const inExpandedBox =
                    pt.x >= br.left - hitRadius &&
                    pt.x <= br.left + br.width + hitRadius &&
                    pt.y >= br.top - hitRadius &&
                    pt.y <= br.top + br.height + hitRadius;
                if (!inExpandedBox) return;
                let hits = true;
                if (typeof obj.containsPoint === 'function' && obj.type !== 'path' && obj.type !== 'line') {
                    try {
                        hits = obj.containsPoint(new fabric.Point(pt.x, pt.y)) || inExpandedBox;
                    } catch {
                        hits = inExpandedBox;
                    }
                }
                if (hits) {
                    erasingMapRef.current.set(obj, obj.opacity ?? 1);
                    obj.set('opacity', 0.22);
                    changed = true;
                }
            });
            if (changed) canvas.requestRenderAll();
        };

        const finalizeErase = () => {
            if (!isErasingRef.current) return;
            isErasingRef.current = false;
            const removedItems = [];
            erasingMapRef.current.forEach((origOpacity, obj) => {
                obj.set('opacity', origOpacity);
                if (!obj.id) obj.id = Date.now().toString(36) + Math.random().toString(36).substring(2);
                removedItems.push(obj.toObject(CUSTOM_PROPS));
                canvas.remove(obj);
                socket.emit('delete-object', { roomId, objectId: obj.id });
            });
            erasingMapRef.current.clear();
            if (removedItems.length > 0) {
                undoStackRef.current.push({ type: 'remove', items: removedItems });
                redoStackRef.current = [];
                syncHistory();
                canvas.discardActiveObject();
            }
            canvas.requestRenderAll();
        };

        const handleMouseDown = (opt) => {
            if (!opt.e) return;
            const pointer = canvas.getScenePoint(opt.e);

            const currentTool = toolRef.current;
            const currentColor = colorRef.current;
            const currentWidth = widthRef.current;

            // Real Fabric v7 Object Eraser (works cleanly on Plain, Dot, and Blueprint grids)
            if (currentTool === 'eraser' && opt.e.button === 0 && !opt.e.altKey) {
                isErasingRef.current = true;
                erasingMapRef.current.clear();
                setHasInteracted(true);
                markObjectsAtPoint(pointer);
                return;
            }

            // Placing shapes, sticky notes, flowchart nodes, wireframes, comments, or text
            if (['square', 'circle', 'triangle', 'arrow', 'text', 'sticky', 'flowchart', 'wireframe', 'comment'].includes(currentTool)) {
                let shape;
                const id = Date.now().toString(36) + Math.random().toString(36).substring(2);
                if (currentTool === 'square') {
                    shape = new fabric.Rect({ left: pointer.x - 50, top: pointer.y - 50, fill: 'transparent', stroke: currentColor, strokeWidth: currentWidth, width: 100, height: 100, id });
                } else if (currentTool === 'circle') {
                    shape = new fabric.Circle({ left: pointer.x - 50, top: pointer.y - 50, fill: 'transparent', stroke: currentColor, strokeWidth: currentWidth, radius: 50, id });
                } else if (currentTool === 'triangle') {
                    shape = new fabric.Triangle({ left: pointer.x - 50, top: pointer.y - 50, fill: 'transparent', stroke: currentColor, strokeWidth: currentWidth, width: 100, height: 100, id });
                } else if (currentTool === 'arrow') {
                    const line = new fabric.Line([0, 25, 100, 25], { stroke: currentColor, strokeWidth: currentWidth, originX: 'center', originY: 'center' });
                    const head = new fabric.Triangle({ width: 20 * (currentWidth / 3), height: 20 * (currentWidth / 3), fill: currentColor, left: 100, top: 25, originX: 'center', originY: 'center', angle: 90 });
                    shape = new fabric.Group([line, head], { left: pointer.x - 50, top: pointer.y - 25, id });
                } else if (currentTool === 'text') {
                    shape = new fabric.IText('Text', { left: pointer.x, top: pointer.y, fill: currentColor, fontFamily: 'sans-serif', fontSize: Math.max(24, currentWidth * 8), id });
                } else if (currentTool === 'sticky') {
                    shape = createStickyNoteObj(pointer.x, pointer.y, stickyColorRef.current, 'Sprint Goals');
                } else if (currentTool === 'flowchart') {
                    shape = createFlowchartNodeObj(pointer.x, pointer.y, flowPresetRef.current);
                } else if (currentTool === 'wireframe') {
                    shape = createWireframeStencilObj(pointer.x, pointer.y, wireframePresetRef.current);
                } else if (currentTool === 'comment') {
                    shape = createCommentPinObj(pointer.x, pointer.y, user?.name || 'Teammate', 'Need clarification here', '#F23B13');
                }

                if (shape) {
                    canvas.add(shape);
                    canvas.setActiveObject(shape);
                    const serialized = shape.toObject(CUSTOM_PROPS);
                    undoStackRef.current.push({ type: 'add', id: shape.id, objData: serialized });
                    redoStackRef.current = [];
                    syncHistory();
                    socket.emit('draw-data', { roomId, data: serialized });
                    setTool('select');
                }
                return;
            }

            if (!canvas.isDrawingMode) return;
            isDrawingRef.current = true;
            const brush = canvas.freeDrawingBrush;
            if (!brush) return;

            socket.emit('interaction-start', {
                roomId,
                data: { x: pointer.x, y: pointer.y, color: brush.color || 'black', width: brush.width || 3 }
            });
        };

        let lastTime = 0;
        const handleMouseMove = (opt) => {
            if (isErasingRef.current) {
                if (opt.e?.buttons !== 1) {
                    finalizeErase();
                    return;
                }
                const pointer = canvas.getScenePoint(opt.e);
                markObjectsAtPoint(pointer);
                return;
            }
            if (!isDrawingRef.current) return;
            if (opt.e.buttons !== 1) {
                isDrawingRef.current = false;
                socket.emit('interaction-end', { roomId });
                return;
            }
            const now = Date.now();
            if (now - lastTime < 25) return;
            lastTime = now;
            const pointer = canvas.getScenePoint(opt.e);
            socket.emit('interaction-update', { roomId, data: { x: pointer.x, y: pointer.y } });
        };

        const handleMouseUp = () => {
            if (isErasingRef.current) {
                finalizeErase();
                return;
            }
            if (!isDrawingRef.current) return;
            isDrawingRef.current = false;
            socket.emit('interaction-end', { roomId });
        };

        const handlePathCreated = (e) => {
            const obj = e.path;
            if (!obj.id) obj.id = Date.now().toString(36) + Math.random().toString(36).substring(2);
            const serialized = obj.toObject(CUSTOM_PROPS);
            undoStackRef.current.push({ type: 'add', id: obj.id, objData: serialized });
            redoStackRef.current = [];
            syncHistory();
            socket.emit('draw-data', { roomId, data: serialized });
        };

        canvas.on('mouse:down', handleMouseDown);
        canvas.on('mouse:move', handleMouseMove);
        canvas.on('mouse:up', handleMouseUp);
        canvas.on('path:created', handlePathCreated);

        const handleObjectModified = (e) => {
            const obj = e.target;
            if (obj && obj.id) {
                socket.emit('draw-data', { roomId, data: obj.toObject(CUSTOM_PROPS) });
            }
        };
        canvas.on('object:modified', handleObjectModified);

        // Text sync (supports both top-level IText and grouped IText inside Sticky/Flowchart/Wireframe/Comment)
        let textEmitTimer = null;
        const resolveSyncTarget = (obj) => {
            if (!obj) return null;
            if (obj.id) return obj;
            if (obj.group && obj.group.id) return obj.group;
            return null;
        };

        const handleTextChanged = (e) => {
            const syncTarget = resolveSyncTarget(e.target);
            if (!syncTarget) return;
            clearTimeout(textEmitTimer);
            textEmitTimer = setTimeout(() => {
                socket.emit('draw-data', { roomId, data: syncTarget.toObject(CUSTOM_PROPS) });
            }, 150);
        };
        canvas.on('text:changed', handleTextChanged);

        const handleEditingExited = (e) => {
            const syncTarget = resolveSyncTarget(e.target);
            if (syncTarget) {
                clearTimeout(textEmitTimer);
                socket.emit('draw-data', { roomId, data: syncTarget.toObject(CUSTOM_PROPS) });
            }
        };
        canvas.on('editing:exited', handleEditingExited);

        // Force IText editing inside groups on double click
        const handleDblClick = (opt) => {
            let target = opt.target;
            // Fabric 7 supports subTargets for groups with subTargetCheck = true
            if (opt.subTargets && opt.subTargets.length > 0) {
                // Find first i-text in subtargets (often the deepest element)
                target = opt.subTargets.find(t => t.type === 'i-text' || t.type === 'text') || opt.subTargets[0];
            }
            if (target && target.type === 'i-text') {
                canvas.setActiveObject(target);
                target.enterEditing();
                target.selectAll();
                canvas.requestRenderAll();
            }
        };
        canvas.on('mouse:dblclick', handleDblClick);

        // --- Multiplayer Selection Sync ---
        const handleSelectionEmit = () => {
            const activeObjects = canvas.getActiveObjects();
            const objectIds = activeObjects.map(o => o.id).filter(Boolean);

            let hash = 0; const idStr = user?._id || '';
            for (let i = 0; i < idStr.length; i++) hash = idStr.charCodeAt(i) + ((hash << 5) - hash);
            const userColor = PALETTE[Math.abs(hash) % PALETTE.length] || '#7c3aed';

            socket.emit('selection-change', { roomId, objectIds, color: userColor, name: user?.name || 'Anonymous' });
        };
        canvas.on('selection:created', handleSelectionEmit);
        canvas.on('selection:updated', handleSelectionEmit);
        canvas.on('selection:cleared', handleSelectionEmit);

        // Remote drawing handlers
        const handleRemoteStart = ({ x, y, color, width, socketId }) => {
            setHasInteracted(true);
            if (remotePathsRef.current[socketId]) {
                remotePathsRef.current[socketId].lines.forEach(l => canvas.remove(l));
            }
            remotePathsRef.current[socketId] = { lines: [], lastX: x, lastY: y, color, width };
        };

        const handleRemoteUpdate = ({ x, y, socketId }) => {
            const remote = remotePathsRef.current[socketId];
            if (!remote) return;
            const line = new fabric.Line([remote.lastX, remote.lastY, x, y], {
                stroke: remote.color, strokeWidth: remote.width,
                selectable: false, evented: false,
                originX: 'center', originY: 'center',
                strokeLineCap: 'round', strokeLineJoin: 'round', opacity: 0.8,
            });
            canvas.add(line);
            remote.lines.push(line);
            remote.lastX = x; remote.lastY = y;
            canvas.requestRenderAll();
        };

        const handleRemoteEnd = ({ socketId }) => {
            if (socketId && remotePathsRef.current[socketId]) {
                remotePathsRef.current[socketId].lines.forEach(l => canvas.remove(l));
                canvas.requestRenderAll();
                delete remotePathsRef.current[socketId];
            }
        };

        socket.on('interaction-start', handleRemoteStart);
        socket.on('interaction-update', handleRemoteUpdate);
        socket.on('interaction-end', handleRemoteEnd);

        const handleBoardSync = entries => {
            resetBoard();
            setHasInteracted(entries.length > 0);
            restoreObjects(canvas, entries);
        };
        socket.on('board-sync', handleBoardSync);
        const handleReceiveDraw = data => {
            setHasInteracted(true);
            restoreObjects(canvas, [data]);
        };
        socket.on('draw-data', handleReceiveDraw);

        const handleDeleteObject = objectId => {
            loadingObjects.current.delete(objectId);
            const existingObj = canvas.getObjects().find(o => o.id === objectId);
            if (existingObj) {
                canvas.remove(existingObj);
                canvas.requestRenderAll();
            }
        };
        socket.on('delete-object', handleDeleteObject);

        // --- Live Cursors ---
        const handleCursorMove = ({ socketId, x, y, name, color, userId }) => {
            setCursors(prev => ({
                ...prev,
                [socketId]: { x, y, name, color }
            }));

            // Follow Mode: Pan viewport to center on this user's cursor
            if (followingIdRef.current && userId === followingIdRef.current && Number.isFinite(x) && Number.isFinite(y)) {
                const zoom = viewportRef.current.zoom;
                viewportRef.current = {
                    zoom, offsetX: canvas.getWidth() / 2 - x * zoom, offsetY: canvas.getHeight() / 2 - y * zoom,
                };
                applyVp(canvas, viewportRef.current);
            }
        };
        const handleUserLeft = ({ socketId }) => {
            handleRemoteEnd({ socketId });
            setCursors(prev => {
                const newCursors = { ...prev };
                delete newCursors[socketId];
                return newCursors;
            });
            // Clear their selections
            const prevSel = remoteSelectionsRef.current[socketId]?.objectIds || [];
            if (prevSel.length) {
                canvas.getObjects().forEach(o => {
                    if (prevSel.includes(o.id)) o.set('shadow', null);
                });
                canvas.requestRenderAll();
            }
            delete remoteSelectionsRef.current[socketId];
        };

        socket.on('cursor-move', handleCursorMove);
        socket.on('user-disconnected', handleUserLeft); // Assuming server sends this or something similar, or we just clean up if no update for 5s.
        socket.on('user-left', handleUserLeft); // Fallback if server uses user-left for room leave

        const handleRemoteSelection = ({ socketId, objectIds, color, name }) => {
            const prevSel = remoteSelectionsRef.current[socketId]?.objectIds || [];

            // Clear previous shadows
            canvas.getObjects().forEach(o => {
                if (prevSel.includes(o.id)) o.set('shadow', null);
            });

            // Set new shadows
            canvas.getObjects().forEach(o => {
                if (objectIds.includes(o.id)) {
                    o.set('shadow', new fabric.Shadow({
                        color: color,
                        blur: 15,
                        offsetX: 0,
                        offsetY: 0
                    }));
                }
            });

            remoteSelectionsRef.current[socketId] = { objectIds, color, name };
            canvas.requestRenderAll();
        };
        socket.on('selection-change', handleRemoteSelection);

        const staleInterval = setInterval(() => {
            // we could clean up cursors here if needed, but skipping for now to keep it simple.
        }, 10000);

        const handleCanvasMouseMove = (opt) => {
            if (!opt.e) return;
            const pointer = canvas.getScenePoint(opt.e);

            // Generate a simple hash from user ID to pick a consistent color
            let hash = 0;
            const idStr = user?._id || '';
            for (let i = 0; i < idStr.length; i++) {
                hash = idStr.charCodeAt(i) + ((hash << 5) - hash);
            }
            const userColor = PALETTE[Math.abs(hash) % PALETTE.length] || '#7c3aed';

            socket.emit('cursor-move', {
                roomId,
                x: pointer.x,
                y: pointer.y,
                name: user?.name || 'Anonymous',
                color: userColor,
                userId: user?._id
            });
        };
        canvas.on('mouse:move', handleCanvasMouseMove);

        const handleGlobalEnd = () => {
            if (isErasingRef.current) {
                finalizeErase();
            }
            if (isDrawingRef.current) {
                isDrawingRef.current = false;
                socket.emit('interaction-end', { roomId });
            }
        };
        window.addEventListener('mouseup', handleGlobalEnd);
        window.addEventListener('blur', handleGlobalEnd);

        return () => {
            canvas.off('mouse:down', handleMouseDown);
            canvas.off('mouse:move', handleMouseMove);
            canvas.off('mouse:up', handleMouseUp);
            canvas.off('mouse:move', handleCanvasMouseMove);
            canvas.off('path:created', handlePathCreated);
            canvas.off('object:modified', handleObjectModified);
            canvas.off('mouse:dblclick', handleDblClick);
            canvas.off('selection:created', handleSelectionEmit);
            canvas.off('selection:updated', handleSelectionEmit);
            canvas.off('selection:cleared', handleSelectionEmit);
            canvas.off('text:changed', handleTextChanged);
            canvas.off('editing:exited', handleEditingExited);
            clearTimeout(textEmitTimer);
            socket.off('interaction-start', handleRemoteStart);
            socket.off('interaction-update', handleRemoteUpdate);
            socket.off('interaction-end', handleRemoteEnd);
            socket.off('board-sync', handleBoardSync);
            socket.off('draw-data', handleReceiveDraw);
            socket.off('delete-object', handleDeleteObject);
            socket.off('cursor-move', handleCursorMove);
            socket.off('user-disconnected', handleUserLeft);
            socket.off('user-left', handleUserLeft);
            socket.off('selection-change', handleRemoteSelection);
            clearInterval(staleInterval);
            window.removeEventListener('mouseup', handleGlobalEnd);
            window.removeEventListener('blur', handleGlobalEnd);
            Object.values(remotePathsRef.current).forEach(r => r.lines.forEach(l => canvas.remove(l)));
        };
    }, [canvas, roomId, user, createCommentPinObj, createFlowchartNodeObj, createStickyNoteObj, createWireframeStencilObj, resetBoard, restoreObjects, syncHistory]);

    /* ═══ Resize Observer + Fullscreen resize ═══ */
    useEffect(() => {
        if (!canvas || !wrapperRef.current) return;
        const container = wrapperRef.current;

        let isMounted = true;
        const resizeCanvas = () => {
            if (!isMounted || !container || !canvas || canvas.disposed || typeof canvas.setDimensions !== 'function') return;
            canvas.setDimensions({ width: container.clientWidth, height: container.clientHeight });
            if (typeof canvas.calcOffset === 'function') canvas.calcOffset();
            if (typeof canvas.renderAll === 'function') canvas.renderAll();
        };

        // Cleanup on unmount

        const ro = new ResizeObserver(resizeCanvas);
        ro.observe(container);

        // Force resize on fullscreen change (browser needs a tick to layout)
        const onFullscreen = () => {
            setTimeout(resizeCanvas, 50);
            setTimeout(resizeCanvas, 200);
        };
        document.addEventListener('fullscreenchange', onFullscreen);

        return () => {
            isMounted = false;
            ro.disconnect();
            document.removeEventListener('fullscreenchange', onFullscreen);
        };
    }, [canvas]);

    const handleZoom = useCallback((factor) => {
        if (!canvas) return;
        const vp = viewportRef.current;
        const zoom = Math.max(0.1, Math.min(8, vp.zoom * factor));
        const ratio = zoom / vp.zoom;
        const next = {
            zoom,
            offsetX: vp.offsetX * ratio + canvas.getWidth() / 2 * (1 - ratio),
            offsetY: vp.offsetY * ratio + canvas.getHeight() / 2 * (1 - ratio),
        };
        viewportRef.current = next;
        applyVp(canvas, next);
        emitVp(next);
    }, [canvas, emitVp]);

    useEffect(() => {
        if (!canvas || !wrapperRef.current) return;
        const el = wrapperRef.current;
        const onWheel = (e) => {
            // E.g. zooming with Ctrl+Scroll like Figma
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                const vp = viewportRef.current;
                const factor = e.deltaY < 0 ? 1.05 : 1 / 1.05;
                const newZoom = Math.min(8, Math.max(0.1, vp.zoom * factor));
                const rect = el.getBoundingClientRect();
                const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
                const wx = (cx - vp.offsetX) / vp.zoom, wy = (cy - vp.offsetY) / vp.zoom;
                const nv = { zoom: newZoom, offsetX: cx - wx * newZoom, offsetY: cy - wy * newZoom };
                viewportRef.current = nv;
                applyVp(canvas, nv);
                emitVp(nv);
            } else {
                // Regular scroll -> Pan
                e.preventDefault();
                const vp = viewportRef.current;
                const nv = { zoom: vp.zoom, offsetX: vp.offsetX - e.deltaX, offsetY: vp.offsetY - e.deltaY };
                viewportRef.current = nv;
                applyVp(canvas, nv);
                emitVp(nv);
            }
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, [canvas, roomId, emitVp]);

    /* ═══ Tool switching effects ═══ */
    useEffect(() => {
        if (!canvas) return;
        canvas.set({
            skipTargetFind: tool === 'hand' || tool === 'eraser',
            selection: tool === 'select',
            isDrawingMode: false,
            defaultCursor: tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : tool === 'eraser' ? 'cell' : 'crosshair',
        });
        if (tool !== 'select') {
            canvas.discardActiveObject();
            canvas.requestRenderAll();
        }

        const onDown = (opt) => {
            if (tool === 'hand' || opt.e.altKey || opt.e.button === 1) {
                isPanningRef.current = true;
                canvas.set('isDrawingMode', false);
                panStartRef.current = { x: opt.e.clientX, y: opt.e.clientY };
                canvas.set('defaultCursor', 'grabbing');
            }
        };
        const onMove = (opt) => {
            if (!isPanningRef.current) return;
            const vp = viewportRef.current;
            const dx = opt.e.clientX - panStartRef.current.x, dy = opt.e.clientY - panStartRef.current.y;
            panStartRef.current = { x: opt.e.clientX, y: opt.e.clientY };
            const nv = { zoom: vp.zoom, offsetX: vp.offsetX + dx, offsetY: vp.offsetY + dy };
            viewportRef.current = nv;
            applyVp(canvas, nv);
            emitVp(nv);
        };
        const onUp = () => {
            if (isPanningRef.current) {
                isPanningRef.current = false;
                if (tool === 'hand') canvas.set('defaultCursor', 'grab');
                else if (tool === 'select') canvas.set('defaultCursor', 'default');
                else if (tool === 'eraser') canvas.set('defaultCursor', 'cell');
                else canvas.set('defaultCursor', 'crosshair');
            }
        };
        canvas.on('mouse:down', onDown);
        canvas.on('mouse:move', onMove);
        canvas.on('mouse:up', onUp);
        return () => { canvas.off('mouse:down', onDown); canvas.off('mouse:move', onMove); canvas.off('mouse:up', onUp); };
    }, [canvas, tool, emitVp]);

    /* ═══ Remote viewport sync ═══ */
    useEffect(() => {
        if (!socket || !canvas) return;
        const handler = (vp) => {
            if (!followingIdRef.current || followingIdRef.current !== vp.userId) return;
            if (![vp.zoom, vp.offsetX, vp.offsetY].every(Number.isFinite) || vp.zoom <= 0) return;
            viewportRef.current = vp;
            applyVp(canvas, vp);
        };
        socket.on('viewport-change', handler);
        return () => socket.off('viewport-change', handler);
    }, [canvas]);

    /* ═══ Brush settings ═══ */
    useEffect(() => {
        if (!canvas) return;
        const newBrush = new fabric.PencilBrush(canvas);
        newBrush.width = parseInt(width, 10) || 3;
        newBrush.color = color;
        canvas.set('freeDrawingBrush', newBrush);
    }, [color, width, canvas]);

    /* ═══ Listen for Settings preference updates ═══ */
    useEffect(() => {
        const onPrefsChanged = () => setGridMode(readInitialGridMode());
        window.addEventListener('voxa:prefs-changed', onPrefsChanged);
        return () => window.removeEventListener('voxa:prefs-changed', onPrefsChanged);
    }, []);



    /* ═══ Update Active Objects on Selection ═══ */
    const handleColorChange = (newColor) => {
        setColor(newColor);
        if (!canvas) return;

        const activeObjects = canvas.getActiveObjects();
        if (activeObjects.length > 0) {
            activeObjects.forEach(obj => {
                if (obj.type === 'i-text' || obj.type === 'text') {
                    obj.set('fill', newColor);
                } else if (obj.type === 'path') {
                    obj.set('stroke', newColor);
                } else if ((obj.isSticky || obj.isFlowNode) && obj._objects) {
                    const r = obj._objects.find(o => o.type === 'rect');
                    if (r) r.set('fill', newColor);
                } else {
                    obj.set('stroke', newColor);
                }
                if (obj.id) {
                    socket.emit('draw-data', { roomId, data: obj.toObject(CUSTOM_PROPS) });
                }
            });
            canvas.requestRenderAll();
        } else {
            setTool('pencil');
        }
    };

    const handleWidthChange = (newWidth) => {
        setWidth(newWidth);
        if (!canvas) return;

        const activeObjects = canvas.getActiveObjects();
        if (activeObjects.length > 0) {
            activeObjects.forEach(obj => {
                if (obj.type === 'i-text' || obj.type === 'text') {
                    obj.set('fontSize', Math.max(24, newWidth * 8));
                } else if (obj.type === 'path') {
                    obj.set('strokeWidth', newWidth);
                } else {
                    obj.set('strokeWidth', newWidth);
                }
                if (obj.id) {
                    socket.emit('draw-data', { roomId, data: obj.toObject(CUSTOM_PROPS) });
                }
            });
            canvas.requestRenderAll();
        }
    };

    /* ═══ Clear canvas ═══ */
    const executeClearNow = useCallback(() => {
        if (readOnly || !canvas) return;
        resetBoard();
        setShowClearConfirm(false);
        socket.emit('clear-canvas', { roomId });
    }, [readOnly, canvas, roomId, resetBoard]);

    const handleClearWithNativeConfirm = useCallback(() => {
        if (readOnly || !canvas || !window.confirm('Clear the whiteboard for everyone? This cannot be undone.')) return;
        executeClearNow();
    }, [readOnly, canvas, executeClearNow]);

    const handleResetZoom = useCallback(() => {
        if (!canvas) return;
        const nv = { zoom: 1, offsetX: 0, offsetY: 0 };
        viewportRef.current = nv;
        applyVp(canvas, nv);
        emitVp(nv);
    }, [canvas, emitVp]);

    const handleExportPng = useCallback(() => {
        if (!canvas) return;
        const prevBg = canvas.backgroundColor;
        canvas.set('backgroundColor', '#ffffff');
        canvas.renderAll();
        const link = document.createElement('a');
        link.download = `voxa-board-${roomId}.png`;
        link.href = canvas.toDataURL({ format: 'png', multiplier: 2 });
        link.click();
        canvas.set('backgroundColor', prevBg || 'transparent');
        canvas.renderAll();
        setShowExportMenu(false);
    }, [canvas, roomId]);

    const handleExportSvg = useCallback(() => {
        if (!canvas || typeof canvas.toSVG !== 'function') return;
        const svg = canvas.toSVG();
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `voxa-board-${roomId}.svg`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
        setShowExportMenu(false);
    }, [canvas, roomId]);

    useEffect(() => {
        if (!socket) return;
        const onClear = () => resetBoard();
        socket.on('clear-canvas', onClear);
        return () => socket.off('clear-canvas', onClear);
    }, [resetBoard]);

    /* ═══ Close popovers on outside click ═══ */
    useEffect(() => {
        if (!showPalette && !showExportMenu && !showClearConfirm) return;
        const onClick = () => {
            setShowPalette(false);
            setShowExportMenu(false);
            setShowClearConfirm(false);
        };
        const timer = setTimeout(() => window.addEventListener('click', onClick), 0);
        return () => {
            clearTimeout(timer);
            window.removeEventListener('click', onClick);
        };
    }, [showPalette, showExportMenu, showClearConfirm]);

    /* ═══ Context Menu ═══ */
    useEffect(() => {
        if (readOnly || !wrapperRef.current || !canvas) return;
        const handleCtx = (e) => {
            e.preventDefault();
            const target = canvas.findTarget(e, false);
            if (target) {
                const activeObjects = canvas.getActiveObjects();
                if (!activeObjects.includes(target)) {
                    canvas.setActiveObject(target);
                }
                setContextMenu({ canPaste: Boolean(clipboardRef.current?.length), x: e.clientX, y: e.clientY, target });
            } else {
                canvas.discardActiveObject();
                setContextMenu({ canPaste: Boolean(clipboardRef.current?.length), x: e.clientX, y: e.clientY, target: null });
            }
            canvas.requestRenderAll();
        };
        const el = wrapperRef.current;
        el.addEventListener('contextmenu', handleCtx);
        return () => el.removeEventListener('contextmenu', handleCtx);
    }, [canvas, readOnly]);

    useEffect(() => {
        if (!contextMenu) return;
        const onClick = () => setContextMenu(null);
        window.addEventListener('click', onClick);
        return () => window.removeEventListener('click', onClick);
    }, [contextMenu]);

    const handleCopy = useCallback(async () => {
        let objectsToCopy = [];
        const activeObjects = canvas?.getActiveObjects() || [];

        if (contextMenu?.target && !activeObjects.includes(contextMenu.target)) {
            objectsToCopy = [contextMenu.target];
        } else {
            objectsToCopy = activeObjects;
        }

        if (!objectsToCopy.length) return;
        clipboardRef.current = await Promise.all(objectsToCopy.map(obj => obj.clone()));
        setContextMenu(null);
    }, [canvas, contextMenu]);

    const handlePaste = useCallback(async () => {
        if (!clipboardRef.current || !clipboardRef.current.length || !canvas) return;
        canvas.discardActiveObject();

        const clones = await Promise.all(clipboardRef.current.map(obj => obj.clone()));
        const offset = 20;

        for (const cloned of clones) {
            cloned.set({
                left: cloned.left + offset,
                top: cloned.top + offset,
                evented: true,
                id: Date.now().toString(36) + Math.random().toString(36).substring(2)
            });
            canvas.add(cloned);
            const objData = cloned.toObject(CUSTOM_PROPS);
            undoStackRef.current.push({ type: 'add', id: cloned.id, objData });
            redoStackRef.current = [];
            socket.emit('draw-data', { roomId, data: objData });
        }
        syncHistory();

        clipboardRef.current.forEach(obj => {
            obj.top += offset;
            obj.left += offset;
        });

        if (clones.length > 1) {
            const sel = new fabric.ActiveSelection(clones, { canvas });
            canvas.setActiveObject(sel);
        } else if (clones.length === 1) {
            canvas.setActiveObject(clones[0]);
        }

        canvas.requestRenderAll();
        setContextMenu(null);
    }, [canvas, roomId, syncHistory]);

    const handleDuplicate = async () => {
        await handleCopy();
        await handlePaste();
    };

    const handleBringForward = () => {
        const target = contextMenu?.target || canvas?.getActiveObject();
        if (!target) return;
        canvas.bringObjectForward(target);
        if (target.id) socket.emit('draw-data', { roomId, data: target.toObject(CUSTOM_PROPS) });
        setContextMenu(null);
    };

    const handleSendBackward = () => {
        const target = contextMenu?.target || canvas?.getActiveObject();
        if (!target) return;
        canvas.sendObjectBackwards(target);
        if (target.id) socket.emit('draw-data', { roomId, data: target.toObject(CUSTOM_PROPS) });
        setContextMenu(null);
    };

    const handleDelete = () => {
        const activeObjects = canvas?.getActiveObjects() || [];
        let objectsToDelete = [];

        if (contextMenu?.target && !activeObjects.includes(contextMenu.target)) {
            objectsToDelete = [contextMenu.target];
        } else {
            objectsToDelete = activeObjects;
        }

        if (objectsToDelete.length) {
            const removedItems = [];
            objectsToDelete.forEach(obj => {
                if (!obj.id) obj.id = Date.now().toString(36) + Math.random().toString(36).substring(2);
                removedItems.push(obj.toObject(CUSTOM_PROPS));
                canvas.remove(obj);
                socket.emit('delete-object', { roomId, objectId: obj.id });
            });
            undoStackRef.current.push({ type: 'remove', items: removedItems });
            redoStackRef.current = [];
            syncHistory();
            canvas.discardActiveObject();
            canvas.requestRenderAll();
        }
        setContextMenu(null);
    };

    const handleToggleTheme = () => {
        if (onToggleTheme) onToggleTheme();
    };



    /* ═══════════════════════════════════════════
       DERIVED STYLES
       ═══════════════════════════════════════════ */
    const dm = darkMode;
    const tbBg = dm ? '#1b1b20' : '#fff';
    const tbBorder = dm ? '#424247' : '#19191b';
    const tbShadow = '2px 3px 0 #101014';
    const inact = dm ? '#faf4ec' : '#242428';
    const sep = dm ? '#52525b' : '#d8d6d2';

    /* ═══════════════════════════════════════════
       RENDER
       ═══════════════════════════════════════════ */
    const zoomLevel = Math.round(vp.zoom * 100);

    /* ═══ Command Palette Listener ═══ */
    useEffect(() => {
        if (!canvas) return;
        const handleCommand = (e) => {
            const { commandId } = e.detail;
            if (readOnly && (commandId.startsWith('tool-') || ['action-clear', 'action-template'].includes(commandId))) return;
            if (commandId.startsWith('tool-')) {
                const name = commandId.slice(5);
                setTool(({ pen: 'pencil', rect: 'square' })[name] || name);
            }
            if (commandId === 'view-zoom-in') handleZoom(1.2);
            if (commandId === 'view-zoom-out') handleZoom(1 / 1.2);
            if (commandId === 'view-zoom-reset') handleResetZoom();
            if (commandId === 'view-zoom-fit') handleReturnToContent();
            if (commandId === 'view-grid-cycle') cycleGridMode();
            if (commandId === 'action-clear') handleClearWithNativeConfirm();
            if (commandId === 'action-template') loadSprintTemplateRef.current?.();
            if (commandId === 'action-present') setIsPresenting(prev => !prev);
            if (commandId === 'action-export') handleExportPng();
            if (commandId === 'action-export-svg') handleExportSvg();
        };

        window.addEventListener('voxa-command', handleCommand);
        return () => window.removeEventListener('voxa-command', handleCommand);
    }, [canvas, roomId, readOnly, cycleGridMode, handleClearWithNativeConfirm, handleResetZoom, handleReturnToContent, handleZoom, handleExportPng, handleExportSvg]);

    /* ═══ Keyboard shortcuts ═══ */
    useEffect(() => {
        const onKey = (e) => {
            if (!active || readOnly || !canvas || e.defaultPrevented) return;
            if (e.target?.closest?.('input, textarea, select, [contenteditable], .monaco-editor, [role="dialog"]')) return;
            if (canvas.getActiveObject()?.isEditing || e.altKey) return;
            if ((e.ctrlKey || e.metaKey) && !['z', 'y', 'delete', 'backspace', 'c', 'v'].includes(e.key.toLowerCase())) return;
            if (e.shiftKey && e.key === 'P') return setIsPresenting(prev => !prev);
            if (e.shiftKey && e.key === 'T') return loadSprintTemplateRef.current?.();
            if (e.shiftKey && e.code === 'Digit1') return handleReturnToContent();
            if (e.shiftKey && e.code === 'Digit0') return handleResetZoom();

            switch (e.key.toLowerCase()) {
                case 'p': case 'b': setTool('pencil'); break;
                case 'e': setTool('eraser'); break;
                case 'r': setTool('square'); break;
                case 'o': setTool('circle'); break;
                case 't': setTool('text'); break;
                case 's': setTool('sticky'); break;
                case 'f': setTool('flowchart'); break;
                case 'w': setTool('wireframe'); break;
                case 'm': if (!e.shiftKey) setTool('comment'); break;
                case 'g': cycleGridMode(); break;
                case 'z':
                    if (e.ctrlKey || e.metaKey) {
                        e.preventDefault();
                        if (e.shiftKey) handleRedo();
                        else handleUndo();
                    }
                    break;
                case 'y':
                    if (e.ctrlKey || e.metaKey) {
                        e.preventDefault();
                        handleRedo();
                    }
                    break;
                case 'h': case ' ': if (e.key === ' ') e.preventDefault(); setTool('hand'); break;
                case 'delete': case 'backspace':
                    if (e.ctrlKey || e.metaKey) handleClearWithNativeConfirm();
                    else {
                        const activeObjects = canvas?.getActiveObjects();
                        if (activeObjects && activeObjects.length) {
                            const removedItems = [];
                            activeObjects.forEach(obj => {
                                if (!obj.id) obj.id = Date.now().toString(36) + Math.random().toString(36).substring(2);
                                removedItems.push(obj.toObject(CUSTOM_PROPS));
                                canvas.remove(obj);
                                socket.emit('delete-object', { roomId, objectId: obj.id });
                            });
                            undoStackRef.current.push({ type: 'remove', items: removedItems });
                            redoStackRef.current = [];
                            syncHistory();
                            canvas.discardActiveObject();
                            canvas.requestRenderAll();
                        }
                    }
                    break;
                case 'c':
                    if (e.ctrlKey || e.metaKey) handleCopy();
                    else setTool('circle');
                    break;
                case 'v':
                    if (!e.ctrlKey && !e.metaKey) setTool('select');
                    break;
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [canvas, active, readOnly, roomId, cycleGridMode, handleUndo, handleRedo, handleResetZoom, handleReturnToContent, handleCopy, handleClearWithNativeConfirm, syncHistory]);

    // Image Upload Handlers
    const { handleDragOver, handleDrop, handlePaste: handleImagePaste } = useImageUpload({
        fabricCanvas: { current: canvas },
        socket,
        roomId,
        onError,
        onSuccess: objData => {
            undoStackRef.current.push({ type: 'add', id: objData.id, objData });
            redoStackRef.current = [];
            syncHistory();
            setTool('select');
            if (canvas) canvas.set('isDrawingMode', false);
        }
    });

    useEffect(() => {
        if (readOnly || !active) return;
        const paste = event => {
            if (event.defaultPrevented || event.target?.closest?.('input, textarea, [contenteditable], .monaco-editor')
                || canvas?.getActiveObject()?.isEditing) return;
            handleImagePaste(event);
            if (!event.defaultPrevented && clipboardRef.current?.length) {
                event.preventDefault();
                handlePaste();
            }
        };
        window.addEventListener('paste', paste);
        return () => window.removeEventListener('paste', paste);
    }, [handleImagePaste, handlePaste, active, canvas, readOnly]);

    const menuActions = { handleCopy, handlePaste, handleBringForward, handleSendBackward, handleDelete };

    const activeGridMeta = GRID_MODES.find(g => g.id === gridMode) || GRID_MODES[0];
    const gridCell = Math.max(12, Math.round(24 * vp.zoom));
    const gridStyle = gridMode === 'dot'
        ? {
            backgroundSize: `${gridCell}px ${gridCell}px`,
            backgroundPosition: `${vp.offsetX}px ${vp.offsetY}px`,
        }
        : gridMode === 'blueprint'
            ? {
                backgroundSize: `${gridCell}px ${gridCell}px, ${gridCell}px ${gridCell}px, ${gridCell * 4}px ${gridCell * 4}px, ${gridCell * 4}px ${gridCell * 4}px`,
                backgroundPosition: `${vp.offsetX}px ${vp.offsetY}px`,
            }
            : undefined;

    return (
        <div className="studio-board" ref={wrapperRef} onDragOver={handleDragOver} onDrop={readOnly ? e => e.preventDefault() : handleDrop} style={{
            position: 'absolute', inset: 0, overflow: 'hidden',
            backgroundColor: '#fff',
        }}>
            {/* Canvas Grid Layer (Plain White / Subtle Dot / Blueprint Grid) */}
            <div className="board-grid-layer" data-grid={gridMode} style={gridStyle} aria-hidden="true" />
            <LiveCursors roomId={roomId} viewport={vp} onJump={(x, y) => {
                if (!canvas) return;
                const zoom = viewportRef.current.zoom;
                viewportRef.current = { zoom, offsetX: canvas.getWidth() / 2 - x * zoom, offsetY: canvas.getHeight() / 2 - y * zoom };
                applyVp(canvas, viewportRef.current);
            }} />
            {!readOnly && <ContextualToolbar
                canvas={canvas}
                isDarkMode={dm}
                onDelete={handleDelete}
                onCopy={handleDuplicate}
                onBringForward={handleBringForward}
                onSendBackward={handleSendBackward}
                onColorChange={handleColorChange}
            />}

            {/* Isolate canvas so Fabric.js DOM mutations don't clash with React sibling reconciliation */}
            <div className="canvas-wrapper-isolate" style={{ position: 'absolute', inset: 0 }}>
                <canvas ref={canvasRef} aria-label="Collaborative whiteboard canvas" />
            </div>

            {/* Active drawing overlay */}
            <canvas
                ref={activeCanvasRef}
                aria-hidden="true"
                style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 30,
                    pointerEvents: tool === 'pencil' ? 'auto' : 'none',
                    touchAction: 'none'
                }}
            />



            {/* ══════ FLOATING TOOLBAR (LEFT VERTICAL) ══════ */}
            {!readOnly && !isPresenting && <Motion.div className="board-rail" role="group" aria-label="Drawing tools"
                initial="hidden"
                animate="visible"
                variants={{
                    hidden: { opacity: 0 },
                    visible: {
                        opacity: 1,
                        transition: { staggerChildren: 0.012 }
                    }
                }}
                style={{
                    position: 'absolute', top: 'calc(50% + 32px)', left: '16px', transform: 'translateY(-50%)',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                    padding: '8px 6px', borderRadius: '16px', zIndex: 40,
                    backgroundColor: tbBg, border: `1px solid ${tbBorder}`,
                    backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
                    boxShadow: tbShadow,
                }}
            >

                {/* ── Tools ── */}
                <Motion.div variants={{ hidden: { opacity: 0, x: -80, y: -20, rotate: -6 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn active={tool === 'select'} onClick={() => setTool('select')} title="Select (V)">
                        <MousePointer2 size={18} />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={{ hidden: { opacity: 0, x: -100, y: 15, rotate: 4 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn active={tool === 'pencil'} onClick={() => setTool('pencil')} title="Pencil (P)">
                        <Pencil size={18} />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={{ hidden: { opacity: 0, x: -60, y: -30, rotate: -3 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn active={tool === 'eraser'}

                        onClick={() => setTool('eraser')} title="Eraser (E)">
                        <Eraser size={18} />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={{ hidden: { opacity: 0, x: -90, y: 25, rotate: 6 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn active={tool === 'hand'}

                        onClick={() => setTool('hand')} title="Pan (H)">
                        <Hand size={18} />
                    </ToolBtn>
                </Motion.div>

                <Separator vertical={true} />

                {/* ── Shapes & Text ── */}
                <Motion.div variants={{ hidden: { opacity: 0, x: -110, y: -10, rotate: -4 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn active={tool === 'square'} onClick={() => setTool('square')} title="Rectangle (R)">
                        <Square size={18} />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={{ hidden: { opacity: 0, x: -70, y: 35, rotate: 5 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn active={tool === 'circle'} onClick={() => setTool('circle')} title="Circle (O)">
                        <Circle size={18} />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={{ hidden: { opacity: 0, x: -120, y: -25, rotate: -2 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn active={tool === 'triangle'} onClick={() => setTool('triangle')} title="Triangle">
                        <Triangle size={18} />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={{ hidden: { opacity: 0, x: -85, y: 10, rotate: 3 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn active={tool === 'arrow'} onClick={() => setTool('arrow')} title="Arrow">
                        <ArrowUpRight size={18} />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={{ hidden: { opacity: 0, x: -95, y: -15, rotate: -5 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn active={tool === 'text'} onClick={() => setTool('text')} title="Text (T)">
                        <Type size={18} />
                    </ToolBtn>
                </Motion.div>

                {/* ── Sticky Note + Quick Pastel Swatches ── */}
                <Motion.div style={{ position: 'relative' }} variants={{ hidden: { opacity: 0, x: -80, y: 15, rotate: 3 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn
                        active={tool === 'sticky'}
                        onClick={() => setTool('sticky')}
                        title="Sticky Note (S)"
                    >
                        <StickyNote size={18} />
                    </ToolBtn>
                    {tool === 'sticky' && (
                        <Motion.div
                            initial={{ opacity: 0, x: -6, scale: 0.94 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            style={{
                                position: 'absolute', left: '48px', bottom: 0,
                                display: 'flex', alignItems: 'center', gap: '6px',
                                padding: '8px 10px', borderRadius: '12px',
                                backgroundColor: tbBg, border: `1px solid ${tbBorder}`,
                                boxShadow: tbShadow, backdropFilter: 'blur(20px)', zIndex: 55,
                            }}
                        >
                            {STICKY_COLORS.map(c => (
                                <button
                                    key={c.id}
                                    onClick={(e) => { e.stopPropagation(); setStickyColor(c.id); }}
                                    title={`${c.label} note`}
                                    style={{
                                        width: '22px', height: '22px', borderRadius: '6px',
                                        border: stickyColor === c.id ? '2px solid #0f172a' : '1px solid rgba(0,0,0,0.15)',
                                        backgroundColor: c.bg, cursor: 'pointer', padding: 0,
                                        transform: stickyColor === c.id ? 'scale(1.15)' : 'scale(1)',
                                        transition: 'transform 0.15s ease'
                                    }}
                                />
                            ))}
                        </Motion.div>
                    )}
                </Motion.div>

                {/* ── Flowchart Process Node + Stage Picker ── */}
                <Motion.div style={{ position: 'relative' }} variants={{ hidden: { opacity: 0, x: -75, y: 20, rotate: -3 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn
                        active={tool === 'flowchart'}
                        onClick={() => setTool('flowchart')}
                        title="Flowchart Node (F)"
                    >
                        <Workflow size={18} />
                    </ToolBtn>
                    {tool === 'flowchart' && (
                        <Motion.div
                            initial={{ opacity: 0, x: -6, scale: 0.94 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            style={{
                                position: 'absolute', left: '48px', bottom: '-4px',
                                display: 'flex', flexDirection: 'column', gap: '4px',
                                padding: '8px', borderRadius: '12px', minWidth: '148px',
                                backgroundColor: tbBg, border: `1px solid ${tbBorder}`,
                                boxShadow: tbShadow, backdropFilter: 'blur(20px)', zIndex: 55,
                            }}
                        >
                            <div style={{ fontSize: '10px', fontWeight: 700, color: inact, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '2px 4px' }}>Flow Stage</div>
                            {FLOWCHART_PRESETS.map(p => (
                                <button
                                    key={p.id}
                                    onClick={(e) => { e.stopPropagation(); setFlowPreset(p.id); }}
                                    style={{
                                        display: 'flex', alignItems: 'center', gap: '8px',
                                        padding: '5px 8px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                                        backgroundColor: flowPreset === p.id ? 'rgba(242,59,19,0.12)' : 'transparent',
                                        color: dm ? '#ffffff' : '#0c0c0e', fontSize: '12px', fontWeight: 600, textAlign: 'left',
                                    }}
                                >
                                    <span style={{ width: '10px', height: '10px', borderRadius: '99px', backgroundColor: p.bg, flexShrink: 0 }} />
                                    <span>{p.label}</span>
                                </button>
                            ))}
                        </Motion.div>
                    )}
                </Motion.div>

                {/* ── Wireframe Stencil + Component Picker ── */}
                <Motion.div style={{ position: 'relative' }} variants={{ hidden: { opacity: 0, x: -85, y: 10, rotate: 4 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn
                        active={tool === 'wireframe'}
                        onClick={() => setTool('wireframe')}
                        title="Wireframe Stencil (W)"
                    >
                        <Layout size={18} />
                    </ToolBtn>
                    {tool === 'wireframe' && (
                        <Motion.div
                            initial={{ opacity: 0, x: -6, scale: 0.94 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            style={{
                                position: 'absolute', left: '48px', bottom: '-4px',
                                display: 'flex', flexDirection: 'column', gap: '4px',
                                padding: '8px', borderRadius: '12px', minWidth: '176px',
                                backgroundColor: tbBg, border: `1px solid ${tbBorder}`,
                                boxShadow: tbShadow, backdropFilter: 'blur(20px)', zIndex: 55,
                            }}
                        >
                            <div style={{ fontSize: '10px', fontWeight: 700, color: inact, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '2px 4px' }}>Wireframe Kit</div>
                            {WIREFRAME_PRESETS.map(w => (
                                <button
                                    key={w.id}
                                    onClick={(e) => { e.stopPropagation(); setWireframePreset(w.id); }}
                                    style={{
                                        display: 'flex', flexDirection: 'column', alignItems: 'flex-start',
                                        padding: '6px 8px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                                        backgroundColor: wireframePreset === w.id ? 'rgba(242,59,19,0.12)' : 'transparent',
                                        color: dm ? '#ffffff' : '#0c0c0e', textAlign: 'left',
                                    }}
                                >
                                    <span style={{ fontSize: '12px', fontWeight: 600 }}>{w.label}</span>
                                    <span style={{ fontSize: '10px', color: inact }}>{w.desc}</span>
                                </button>
                            ))}
                        </Motion.div>
                    )}
                </Motion.div>

                {/* ── Comment Pin ── */}
                <Motion.div variants={{ hidden: { opacity: 0, x: -90, y: 12, rotate: -2 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }}>
                    <ToolBtn
                        active={tool === 'comment'}
                        onClick={() => setTool('comment')}
                        title="Canvas Comment Pin (M)"
                    >
                        <MessageSquarePlus size={18} />
                    </ToolBtn>
                </Motion.div>

            </Motion.div>}

            {!readOnly && !isPresenting && <Motion.div className="board-dock" role="group" aria-label="Stroke and board controls"
                style={{ background: tbBg, borderColor: tbBorder, boxShadow: tbShadow }}>
                {/* Brush sizes */}
                <Motion.div variants={{ hidden: { opacity: 0, x: -75, y: 20, rotate: 2 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '2px' }}>
                    {BRUSH_SIZES.map(s => (
                        <button key={s.value} onClick={() => handleWidthChange(s.value)}
                            title={`Brush ${s.label}`}
                            style={{
                                width: '28px', height: '28px', borderRadius: '8px', border: 'none',
                                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                transition: 'all 0.15s',
                                backgroundColor: width === s.value ? (dm ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)') : 'transparent',
                                color: width === s.value ? (dm ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.9)') : inact,
                            }}
                        >
                            <div style={{
                                width: `${Math.max(3, s.value)}px`, height: `${Math.max(3, s.value)}px`,
                                borderRadius: '50%', backgroundColor: 'currentColor',
                                transition: 'all 0.15s',
                            }} />
                        </button>
                    ))}
                </Motion.div>

                <Separator />

                {/* ── Color swatch button ── */}
                <Motion.div variants={{ hidden: { opacity: 0, x: -105, y: -5, rotate: -4 }, visible: { opacity: 1, x: 0, y: 0, rotate: 0, transition: { type: 'spring', stiffness: 400, damping: 25 } } }} style={{ position: 'relative' }}>
                    <button
                        onClick={(e) => { e.stopPropagation(); setShowPalette(!showPalette); }}
                        title="Colors"
                        style={{
                            width: '36px', height: '36px', borderRadius: '10px', border: 'none',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: showPalette ? (dm ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)') : 'transparent',
                            transition: 'all 0.15s',
                        }}
                    >
                        <div style={{
                            width: '20px', height: '20px', borderRadius: '50%',
                            backgroundColor: color,
                            border: `2px solid ${dm ? 'rgba(0,0,0,0.5)' : 'white'}`,
                            boxShadow: `0 0 0 1px ${dm ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)'}`,
                            transition: 'all 0.15s',
                        }} />
                    </button>

                    {/* ── Color Palette popover ── */}
                    {showPalette && (
                        <div onClick={(e) => e.stopPropagation()} style={{
                            position: 'absolute', bottom: '52px', left: '-110px',
                            padding: '16px', borderRadius: '16px',
                            backgroundColor: tbBg, border: `1px solid ${tbBorder}`,
                            backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
                            boxShadow: tbShadow, zIndex: 50,
                            minWidth: '200px',
                            animation: 'palette-slide 0.2s cubic-bezier(0.16,1,0.3,1)',
                        }}>
                            <div style={{ fontSize: '11px', fontWeight: 600, color: inact, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>Colors</div>
                            {/* Preset colors */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '16px' }}>
                                {PALETTE.map(c => (
                                    <button key={c} onClick={() => { handleColorChange(c); setShowPalette(false); }}
                                        style={{
                                            width: '28px', height: '28px', borderRadius: '8px', border: 'none',
                                            backgroundColor: c, cursor: 'pointer',
                                            outline: color === c ? `2px solid ${c}` : 'none',
                                            outlineOffset: '2px',
                                            boxShadow: color === c ? `0 0 8px ${c}60` : 'inset 0 0 0 1px rgba(0,0,0,0.1)',
                                            transition: 'all 0.15s',
                                        }}
                                    />
                                ))}
                            </div>

                            {/* Custom color input */}
                            <div style={{
                                display: 'flex', alignItems: 'center', gap: '10px',
                                padding: '8px 12px', borderRadius: '10px',
                                backgroundColor: dm ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
                                border: `1px solid ${sep}`,
                            }}>
                                <div style={{ position: 'relative', width: '20px', height: '20px', borderRadius: '6px', overflow: 'hidden', flexShrink: 0, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.1)' }}>
                                    <div style={{ width: '100%', height: '100%', backgroundColor: color }} />
                                    <input type="color" value={color}
                                        onChange={(e) => handleColorChange(e.target.value)}
                                        style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%', height: '100%' }}
                                    />
                                </div>
                                <span style={{ fontSize: '12px', fontFamily: 'monospace', color: dm ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.7)', textTransform: 'uppercase' }}>{color}</span>
                            </div>
                        </div>
                    )}
                </Motion.div>

                <Separator />

                {/* ── Undo / Redo with crisp disabled states ── */}
                <div style={{ display: 'flex', gap: '2px' }}>
                    <ToolBtn disabled={historyCounts.undo === 0} onClick={handleUndo} title="Undo (Ctrl+Z)">
                        <Undo2 size={16} />
                    </ToolBtn>
                    <ToolBtn disabled={historyCounts.redo === 0} onClick={handleRedo} title="Redo (Ctrl+Y)">
                        <Redo2 size={16} />
                    </ToolBtn>
                </div>

                <Separator />

                {/* ── Grid Toggle (Plain / Dot / Blueprint) ── */}
                <ToolBtn
                    active={gridMode !== 'plain'}
                    onClick={cycleGridMode}
                    title={`Grid: ${activeGridMeta.label} (G)`}
                >
                    <Grid3X3 size={16} />
                </ToolBtn>

                {/* ── Export PNG & SVG ── */}
                <div style={{ position: 'relative' }}>
                    <ToolBtn
                        active={showExportMenu}
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowClearConfirm(false);
                            setShowPalette(false);
                            setShowExportMenu(prev => !prev);
                        }}
                        title="Export PNG / SVG"
                    >
                        <Download size={16} />
                    </ToolBtn>
                    {showExportMenu && (
                        <div className="board-popover" onClick={(e) => e.stopPropagation()}>
                            <button type="button" className="board-popover-btn" onClick={handleExportPng}>
                                <FileImage size={14} /> Export as PNG
                            </button>
                            <button type="button" className="board-popover-btn" onClick={handleExportSvg}>
                                <FileCode2 size={14} /> Export as SVG
                            </button>
                        </div>
                    )}
                </div>

                {/* ── Present & Template ── */}
                <ToolBtn onClick={loadSprintTemplate} title="Load Sprint & Wireframe Template">
                    <Sparkles size={16} color="#F23B13" />
                </ToolBtn>
                <ToolBtn onClick={() => setIsPresenting(true)} title="Presentation Mode">
                    <Play size={16} color="#059669" />
                </ToolBtn>

                {/* ── Clear Canvas with non-destructive confirmation popover ── */}
                <div style={{ position: 'relative' }}>
                    <ToolBtn
                        active={showClearConfirm}
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowExportMenu(false);
                            setShowPalette(false);
                            setShowClearConfirm(prev => !prev);
                        }}
                        title="Clear Canvas"
                        className="wb-clear-btn"
                    >
                        <Trash2 size={16} />
                    </ToolBtn>
                    {showClearConfirm && (
                        <div className="board-popover board-confirm-box" onClick={(e) => e.stopPropagation()}>
                            <p>Clear the whiteboard for everyone?</p>
                            <div className="board-confirm-actions">
                                <button type="button" className="board-confirm-cancel" onClick={() => setShowClearConfirm(false)}>
                                    Cancel
                                </button>
                                <button type="button" className="board-confirm-danger" onClick={executeClearNow}>
                                    Clear board
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Keyboard Shortcuts (?) ── */}
                {onOpenShortcuts && (
                    <ToolBtn onClick={onOpenShortcuts} title="Keyboard Shortcuts (?)">
                        <Keyboard size={16} />
                    </ToolBtn>
                )}

                {/* ── Theme ── */}
                <ToolBtn onClick={handleToggleTheme} title="Toggle Theme" className="wb-theme-btn">
                    {dm ? <Sun size={16} /> : <Moon size={16} />}
                </ToolBtn>
            </Motion.div>}

            {!hasInteracted && !isPresenting && tool === 'pencil' && (
                <div className="board-welcome">
                    <svg aria-hidden="true" viewBox="0 0 204 108" fill="none" stroke="#0c0c0e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M10 81C48 30 107 53 67 80S41 49 105 83" />
                        <g transform="translate(105 83) rotate(-36)">
                            <path d="M0 0L20 -11H92Q100 -11 100 -4V4Q100 11 92 11H20Z" fill="#ffe600"/>
                            <path d="M0 0L20 -11L24 -5L20 0L24 5L20 11Z" fill="#faf4ec"/>
                            <path d="M0 0L8 -4V4Z" fill="#0c0c0e"/>
                            <path d="M22 0H77M76 -11V11M82 -11V11"/>
                            <path d="M82 -11H93Q100 -11 100 -4V4Q100 11 93 11H82Z" fill="#f23b13"/>
                        </g>
                        <path d="M107 9Q109 25 122 27Q109 29 107 45Q105 29 92 27Q105 25 107 9Z" fill="#f23b13"/>
                        <path d="M150 74V88M143 81H157M65 26V36M60 31H70"/>
                    </svg>
                    <h2>Make your <em>mark.</em></h2>
                    <p>Sketch from scratch or start with a sprint flow.</p>
                    <div className="board-start">
                        <button onClick={() => { setTool('pencil'); setHasInteracted(true); }}>
                            <Pencil size={16} /> Start drawing
                        </button>
                        <button onClick={loadSprintTemplate} title="Load Sprint Flow & Wireframe Starter">
                            <Layout size={16} /> Use template
                        </button>
                    </div>
                    <div className="board-keys"><kbd>P</kbd> Draw <kbd>H</kbd> Pan <kbd>Ctrl + Scroll</kbd> Zoom</div>
                </div>
            )}

            {/* ══════ PRESENTATION MODE HUD ══════ */}
            <AnimatePresence>
                {isPresenting && (
                    <Motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        style={{
                            position: 'absolute', bottom: '108px', left: '50%', transform: 'translateX(-50%)',
                            zIndex: 60, display: 'flex', alignItems: 'center', gap: '12px',
                            padding: '8px 14px', borderRadius: '9999px',
                            backgroundColor: '#0F172A', color: '#FFFFFF',
                            border: '1px solid rgba(255,255,255,0.14)',
                            boxShadow: '0 12px 32px rgba(15,23,42,0.28)',
                        }}
                    >
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10B981', boxShadow: '0 0 8px #10B981' }} />
                        <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.04em' }}>Presentation Mode</span>
                        <button
                            onClick={() => {
                                const nv = { zoom: 1, offsetX: 0, offsetY: 0 };
                                viewportRef.current = nv; applyVp(canvas, nv); emitVp(nv);
                            }}
                            style={{
                                padding: '4px 10px', borderRadius: '9999px', border: '1px solid rgba(255,255,255,0.18)',
                                background: 'rgba(255,255,255,0.08)', color: '#E2E8F0', fontSize: '11px', fontWeight: 600, cursor: 'pointer',
                            }}
                        >
                            Reset View
                        </button>
                        <button
                            onClick={() => setIsPresenting(false)}
                            style={{
                                display: 'inline-flex', alignItems: 'center', gap: '4px',
                                padding: '4px 10px', borderRadius: '9999px', border: 'none',
                                background: '#EF4444', color: '#FFFFFF', fontSize: '11px', fontWeight: 600, cursor: 'pointer',
                            }}
                        >
                            <X size={12} /> Exit
                        </button>
                    </Motion.div>
                )}
            </AnimatePresence>

            {/* ══════ RETURN TO CONTENT OVERLAY (BOTTOM CENTER) ══════ */}
            {
                isLost && (
                    <div style={{
                        position: 'absolute', bottom: '24px', left: '50%', transform: 'translateX(-50%)',
                        zIndex: 40, pointerEvents: 'none', animation: 'fade-up 0.4s cubic-bezier(0.16,1,0.3,1)'
                    }}>
                        <button onClick={handleReturnToContent} className="wb-return-btn" style={{ pointerEvents: 'auto' }}>
                            Return to content
                        </button>
                    </div>
                )
            }

            {/* ══════ ZOOM HUD PILL (BOTTOM RIGHT) ══════ */}
            <div className="board-zoom" style={{
                position: 'absolute', bottom: '16px', right: '16px', zIndex: 40,
                display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '12px',
                pointerEvents: 'none'
            }}>
                <div style={{
                    pointerEvents: 'auto',
                    display: 'flex', alignItems: 'center',
                    borderRadius: '12px', overflow: 'hidden',
                    backgroundColor: tbBg, border: `1.5px solid ${tbBorder}`,
                    userSelect: 'none',
                    boxShadow: tbShadow,
                }}>
                    <button type="button" title="Zoom out" aria-label="Zoom out" onClick={() => handleZoom(1 / 1.2)} className="wb-zoom-btn" style={{
                        width: '32px', height: '32px', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: 'transparent', color: inact,
                    }}>
                        <Minus size={14} />
                    </button>
                    <button type="button" style={{
                        minWidth: '48px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '11px', fontWeight: 700, fontFamily: 'var(--font-mono)', cursor: 'pointer',
                        border: 'none', background: 'transparent',
                        color: inact,
                        borderLeft: `1px solid ${sep}`, borderRight: `1px solid ${sep}`,
                    }} title="Fit to screen" onClick={handleReturnToContent}>
                        {zoomLevel}%
                    </button>
                    <button type="button" title="Reset zoom (100%)" aria-label="Reset zoom to 100%" onClick={handleResetZoom} className="wb-zoom-aux" style={{
                        width: '30px', height: '32px', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: 'transparent', color: inact,
                        borderRight: `1px solid ${sep}`,
                    }}>
                        <RotateCcw size={13} />
                    </button>
                    <button type="button" title="Fit to content (Shift+1)" aria-label="Fit to content" onClick={handleReturnToContent} className="wb-zoom-aux" style={{
                        width: '30px', height: '32px', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: 'transparent', color: inact,
                        borderRight: `1px solid ${sep}`,
                    }}>
                        <Maximize2 size={13} />
                    </button>
                    <button type="button" title="Zoom in" aria-label="Zoom in" onClick={() => handleZoom(1.2)} className="wb-zoom-btn" style={{
                        width: '32px', height: '32px', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: 'transparent', color: inact,
                    }}>
                        <Plus size={14} />
                    </button>
                </div>
            </div>

            {/* ══════ CONTEXT MENU ══════ */}
            {
                contextMenu && (
                    <div style={{
                        position: 'fixed',
                        left: Math.min(contextMenu.x, window.innerWidth - 160),
                        top: Math.min(contextMenu.y, window.innerHeight - 200),
                        zIndex: 100,
                        backgroundColor: tbBg,
                        border: `1px solid ${tbBorder}`,
                        borderRadius: '12px',
                        padding: '6px',
                        minWidth: '160px',
                        boxShadow: tbShadow,
                        backdropFilter: 'blur(24px)',
                        animation: 'palette-slide 0.1s ease-out'
                    }}>
                        {[
                            { label: 'Copy', icon: Copy, action: 'handleCopy', shortcut: 'Ctrl+C', show: !!contextMenu.target },
                            { label: 'Paste', icon: Clipboard, action: 'handlePaste', shortcut: 'Ctrl+V', show: contextMenu.canPaste },
                            { divider: true, show: !!contextMenu.target && contextMenu.canPaste },
                            { label: 'Bring Forward', icon: ArrowUp, action: 'handleBringForward', shortcut: ']', show: !!contextMenu.target },
                            { label: 'Send Backward', icon: ArrowDown, action: 'handleSendBackward', shortcut: '[', show: !!contextMenu.target },
                            { divider: true, show: !!contextMenu.target },
                            { label: 'Delete', icon: Trash2, action: 'handleDelete', shortcut: 'Del', color: '#ef4444', show: !!contextMenu.target },
                        ].filter(item => item.show !== false).map((item, idx) => item.divider ? (
                            <div key={idx} style={{ height: '1px', backgroundColor: sep, margin: '4px 0' }} />
                        ) : (
                            <button key={idx} onClick={menuActions[item.action]} style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '6px 8px',
                                border: 'none',
                                background: 'transparent',
                                cursor: 'pointer',
                                borderRadius: '6px',
                                color: item.color || inact,
                                fontSize: '12px',
                                transition: 'background 0.1s',
                            }} className={`wb-ctx-item ${item.color ? 'danger' : ''}`}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <item.icon size={14} />
                                    {item.label}
                                </div>
                                {item.shortcut && <span style={{ fontSize: '10px', color: inact }}>{item.shortcut}</span>}
                            </button>
                        ))}
                    </div>
                )
            }

            {/* ══════ CSS ══════ */}
            <style>{`
                @keyframes tb-slide {
                    from { opacity:0; transform:translateY(-50%) translateX(-16px); }
                    to { opacity:1; transform:translateY(-50%) translateX(0); }
                }
                @keyframes fade-up {
                    from { opacity:0; transform:translateX(-50%) translateY(16px); }
                    to { opacity:1; transform:translateX(-50%) translateY(0); }
                }
                @keyframes palette-slide {
                    from { opacity:0; transform:translateX(-8px) scale(0.95); }
                    to { opacity:1; transform:translateX(0) scale(1); }
                }
                button:focus-visible { outline: 2px solid #F23B13; outline-offset: 2px; }
                .wb-clear-btn:hover { color:#faf4ec !important; background:#F23B13 !important; }
                .wb-theme-btn:hover { background:${dm ? '#faf4ec' : '#0c0c0e'} !important; color:${dm ? '#0c0c0e' : '#faf4ec'} !important; }
                .wb-zoom-btn:hover, .wb-zoom-aux:hover { background:#0c0c0e !important; color:#faf4ec !important; }
                .wb-ctx-item:hover { background:#0c0c0e !important; color:#faf4ec !important; }
                .wb-ctx-item.danger:hover { background:#F23B13 !important; color:#faf4ec !important; }
                .wb-return-btn {
                    pointer-events: auto; background: #0c0c0e; color: #faf4ec; border: 1.5px solid #0c0c0e; border-radius: 999px; cursor: pointer;
                    font-size: 13px; font-weight: 700; padding: 8px 18px; box-shadow: 2px 3px 0 #F23B13; transition: background 0.15s;
                }
                .wb-return-btn:hover { background: #F23B13; border-color: #F23B13; }
                canvas { cursor: ${tool === 'hand' ? 'grab' : tool === 'eraser' ? 'cell' : tool === 'select' ? 'default' : 'crosshair'}; }
            `}</style>
        </div >
    );
}
