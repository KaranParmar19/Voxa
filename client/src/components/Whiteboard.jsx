import { useEffect, useRef, useState, useCallback } from 'react';
import * as fabric from 'fabric';
import { motion as Motion, MotionConfig } from 'framer-motion';
import BoardTour from './BoardTour';
import {
    Pencil, Trash2, Moon, Sun, Minus, Plus, Copy, Clipboard, ArrowUp, ArrowDown,
    Layout, StickyNote,
    Undo2, Redo2, Play, Sparkles, Grid3X3, Download, Keyboard,
    Maximize2, RotateCcw, FileImage, FileCode2
} from 'lucide-react';
import { paintLinks, boardPaths, fitBoard } from '../utils/boardLinks';
import { resolveAssetUrl } from '../services/api';
import socket from '../services/socket';
import { initSnapping } from '../utils/snapping';
import { useAuth } from '../context/AuthContext';
import StudioGlyph from './StudioGlyph';
import surfer from '../assets/studio/surfer.webp';
import LiveCursors from './LiveCursors';
import ContextualToolbar from './ContextualToolbar';
import BoardPins from './BoardPins';
import { objectAnchor } from '../utils/objectAnchor';
import useImageUpload from '../hooks/useImageUpload';

/* ──────────────────────────────────────────────
   DESIGN TOKENS
   ────────────────────────────────────────────── */
const QUICK_INKS = { Ink: '#0f172a', Vermilion: '#f23b13', Sun: '#ffe600', Cobalt: '#2563eb', Jade: '#059669' };
const TEAM_INKS = ['#f23b13', '#2563eb', '#059669', '#7c3aed', '#db2777', '#0f172a'];
const PALETTE = [
    '#f23b13', '#ffe600', '#ffab8e', '#faf4ec',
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
    { id: 'planning',    label: 'Planning',    bg: '#ffab8e', border: '#18181a', text: '#18181a' },
    { id: 'design',      label: 'Design',      bg: '#ffe600', border: '#18181a', text: '#18181a' },
    { id: 'development', label: 'Development', bg: '#b5dfcb', border: '#18181a', text: '#18181a' },
    { id: 'review',      label: 'Review',      bg: '#f5c2da', border: '#18181a', text: '#18181a' },
    { id: 'api',         label: 'API',         bg: '#bfd4fa', border: '#18181a', text: '#18181a' },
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
    { value: 3, label: 'M' },
    { value: 8, label: 'L' },
    { value: 14, label: 'XL' },
];

/* ──────────────────────────────────────────────
   WHITEBOARD COMPONENT
   ────────────────────────────────────────────── */
const toolEntrance = {
    hidden: { opacity: 0, y: 4 },
    visible: { opacity: 1, y: 0, transition: { duration: .16 } },
};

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
        data-hint={title}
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

const CUSTOM_PROPS = ['id', 'links', 'isSticky', 'stickyColor', 'isFlowNode', 'isWireframe', 'isCommentPin'];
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

export default function Whiteboard({ roomId, onError, active = true, readOnly: viewer = false, followingId, presence, initialData, isDarkMode, onToggleTheme, onOpenShortcuts, threads, presenting, onTogglePresentation, modeActive }) {
    const [localTour, setLocalTour] = useState(false);
    const isPresenting = presenting ?? localTour;
    const readOnly = viewer || isPresenting;
    const startTour = onTogglePresentation || (() => setLocalTour(true));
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
    const [selectedTool, selectTool] = useState(initialData?.whiteboardObjects?.length ? 'select' : 'pencil');
    const [restoring, setRestoring] = useState(Boolean(initialData?.whiteboardObjects?.length));
    const [linkStart, setLinkStart] = useState(null);
    const autoFrame = useRef(false);
    const tool = readOnly ? 'hand' : selectedTool;
    const [stickyColor, setStickyColor] = useState('yellow');
    const stickyColorRef = useRef(stickyColor);
    useEffect(() => { stickyColorRef.current = stickyColor; }, [stickyColor]);
    const [flowPreset, setFlowPreset] = useState('planning');
    const [stageChosen, setStageChosen] = useState(false);
    const flowPresetRef = useRef(flowPreset);
    useEffect(() => { flowPresetRef.current = flowPreset; }, [flowPreset]);
    const [wireframePreset, setWireframePreset] = useState('mobile');
    const wireframePresetRef = useRef(wireframePreset);
    useEffect(() => { wireframePresetRef.current = wireframePreset; }, [wireframePreset]);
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

    const setTool = useCallback(next => {
        setLinkStart(null);
        setStageChosen(false);
        selectTool(next);
    }, []);
    useEffect(() => { toolRef.current = tool; }, [tool]);
    useEffect(() => { colorRef.current = color; }, [color]);
    useEffect(() => { widthRef.current = width; }, [width]);


    // Remote drawing
    const remotePathsRef = useRef({});

    // Live Cursors
    const remoteSelectionsRef = useRef({});
    // Invalidate unfinished Fabric image/group loads when a newer mutation arrives.
    const loadingObjects = useRef(new Map());
    const applyVp = useCallback((c, vp) => {
        if (!c || c.disposed || c.destroyed) return;
        c.setViewportTransform([vp.zoom, 0, 0, vp.zoom, vp.offsetX, vp.offsetY]);
        c.calcOffset();
        c.requestRenderAll();
        setViewport(vp);
    }, []);

    const savedView = useRef(null);
    const broadcastStage = useCallback(view => {
        const stage = wrapperRef.current;
        if (!stage) return;
        socket.emit('viewport-change', { roomId, viewport: {
            ...view, stageWidth: stage.clientWidth, stageHeight: stage.clientHeight,
        } });
    }, [roomId]);

    useEffect(() => {
        const answer = request => {
            if (request.roomId === roomId && savedView.current) broadcastStage(viewportRef.current);
        };
        socket.on('request-stage', answer);
        return () => socket.off('request-stage', answer);
    }, [roomId, broadcastStage]);

    const showTourView = useCallback(next => {
        if (!canvas || canvas.disposed) return;
        savedView.current ??= { viewport: viewportRef.current, fit: autoFrame.current };
        autoFrame.current = false;
        viewportRef.current = next;
        applyVp(canvas, next);
        broadcastStage(next);
    }, [canvas, broadcastStage, applyVp]);
    const restoreTourView = useCallback(() => {
        const saved = savedView.current;
        savedView.current = null;
        if (!saved || !canvas || canvas.disposed) return;
        autoFrame.current = saved.fit;
        viewportRef.current = saved.viewport;
        applyVp(canvas, saved.viewport);
        socket.emit('viewport-change', { roomId, viewport: saved.viewport });
    }, [canvas, roomId, applyVp]);

    const vpEmitTimer = useRef(0);
    const emitVp = useCallback((vp) => {
        autoFrame.current = false;
        const now = Date.now();
        if (now - vpEmitTimer.current < 30) return;
        vpEmitTimer.current = now;
        if (savedView.current) broadcastStage(vp);
        else socket.emit('viewport-change', { roomId, viewport: vp });
    }, [roomId, broadcastStage]);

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
            const rawData = entry.object || entry;
            const data =
                rawData && (rawData.src || rawData._imageUrl)
                    ? {
                          ...rawData,
                          ...(rawData.src ? { src: resolveAssetUrl(rawData.src) } : {}),
                          ...(rawData._imageUrl ? { _imageUrl: resolveAssetUrl(rawData._imageUrl) } : {}),
                      }
                    : rawData;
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
            if (frame) {
                if (board.getObjects().length) {
                    autoFrame.current = true;
                    viewportRef.current = fitBoard(board);
                    applyVp(board, viewportRef.current);
                }
                setRestoring(false);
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
        newCanvas.on('before:render', ({ ctx }) => paintLinks(newCanvas, ctx));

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
        if (savedView.current) {
            showTourView(objects.length ? fitBoard(canvas) : { zoom: 1, offsetX: 0, offsetY: 0 });
            return;
        }
        const { zoom: targetZoom, offsetX: targetOffsetX, offsetY: targetOffsetY } =
            objects.length ? fitBoard(canvas) : { zoom: 1, offsetX: 0, offsetY: 0 };

        const startZoom = viewportRef.current.zoom;
        const startOffsetX = viewportRef.current.offsetX;
        const startOffsetY = viewportRef.current.offsetY;
        const duration = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 1 : 380;
        const startTime = performance.now();
        const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

        const animateVp = (now) => {
            if (canvas.disposed || canvas.destroyed || savedView.current) return;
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
    }, [canvas, emitVp, applyVp, showTourView]);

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
            left: cx, top: cy, originX: 'center', originY: 'center', angle: tilt,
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
            left: cx, top: cy, originX: 'center', originY: 'center',
            id: genId(), subTargetCheck: true, isFlowNode: true,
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
            left: cx, top: cy, originX: 'center', originY: 'center',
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
                left: cx, top: cy, originX: 'center', originY: 'center', id, subTargetCheck: true, isWireframe: true,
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
                left: cx, top: cy, originX: 'center', originY: 'center', id, subTargetCheck: true, isWireframe: true,
            });
        }
        if (presetId === 'card') {
            const box = new fabric.Rect({ left: 0, top: 0, originX: 'center', originY: 'center', width: 190, height: 124, rx: 12, ry: 12, fill: '#FFFFFF', stroke: '#CBD5E1', strokeWidth: 1.5, shadow: new fabric.Shadow({ color: 'rgba(15, 23, 42, 0.1)', blur: 14, offsetY: 4 }) });
            const title = new fabric.IText('Feature Card', { left: 0, top: -32, originX: 'center', originY: 'center', fontSize: 14, fontWeight: '700', fontFamily: "'DM Sans', sans-serif", fill: '#0F172A' });
            const sub = new fabric.IText('Double-click text to edit', { left: 0, top: -8, originX: 'center', originY: 'center', fontSize: 11, fontFamily: "'DM Sans', sans-serif", fill: '#64748B' });
            const btn = new fabric.Rect({ left: 0, top: 30, originX: 'center', originY: 'center', width: 144, height: 30, rx: 15, ry: 15, fill: '#2563EB' });
            const btnTxt = new fabric.IText('Continue →', { left: 0, top: 30, originX: 'center', originY: 'center', fontSize: 11.5, fontWeight: '600', fontFamily: "'DM Sans', sans-serif", fill: '#FFFFFF' });
            return new fabric.Group([box, title, sub, btn, btnTxt], {
                left: cx, top: cy, originX: 'center', originY: 'center', id, subTargetCheck: true, isWireframe: true,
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
            left: cx, top: cy, originX: 'center', originY: 'center', id, subTargetCheck: true, isWireframe: true,
        });
    }, []);

    const loadSprintTemplate = useCallback(() => {
        if (!canvas || readOnly) return;
        const right = Math.max(0, ...canvas.getObjects().map(o => {
            const b = o.getBoundingRect();
            return b.left + b.width;
        }));
        const items = ['planning', 'design', 'review'].map((stage, i) =>
            createFlowchartNodeObj(right + 170 + 300*i, 90, stage));
        items.push(...['mobile', 'browser', 'card'].map((type, i) =>
            createWireframeStencilObj(right + 170 + 300*i, 320, type)));
        for (const index of [0, 1, 3, 4]) items[index].links = [items[index+1].id];

        items.forEach(item => {
            canvas.add(item);
            undoStackRef.current.push({ type: 'add', objData: item.toObject(CUSTOM_PROPS), id: item.id });
            socket.emit('draw-data', { roomId, data: item.toObject(CUSTOM_PROPS) });
        });
        redoStackRef.current = [];
        syncHistory();
        setHasInteracted(true);
        setTool('select');
        viewportRef.current = fitBoard(canvas, items);
        applyVp(canvas, viewportRef.current);
    }, [canvas, roomId, readOnly, syncHistory, createFlowchartNodeObj, createWireframeStencilObj]);

    const loadSprintTemplateRef = useRef(loadSprintTemplate);
    useEffect(() => { loadSprintTemplateRef.current = loadSprintTemplate; }, [loadSprintTemplate]);

    // Undo a single edge without rolling back the node position or its other links.
    const applyLink = useCallback(({ id, end, connected }) => {
        const source = canvas.getObjects().find(o => o.id === id);
        if (!source) return;
        const links = new Set(source.links || []);
        if (connected) links.add(end);
        else links.delete(end);
        source.links = [...links];
        socket.emit('draw-data', { roomId, data: source.toObject(CUSTOM_PROPS) });
        canvas.requestRenderAll();
    }, [canvas, roomId]);

    const handleUndo = useCallback(async () => {
        if (!canvas || undoStackRef.current.length === 0) return;
        const last = undoStackRef.current.pop();
        if (last?.type === 'link') {
            applyLink({ ...last, connected: !last.connected });
            redoStackRef.current.push(last);
        } else if (last?.type === 'remove' && Array.isArray(last.items)) {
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
    }, [canvas, roomId, syncHistory, applyLink]);

    const handleRedo = useCallback(async () => {
        if (!canvas || redoStackRef.current.length === 0) return;
        const item = redoStackRef.current.pop();
        if (item?.type === 'link') {
            applyLink(item);
            undoStackRef.current.push(item);
        } else if (item?.type === 'remove' && Array.isArray(item.items)) {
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
    }, [canvas, roomId, syncHistory, applyLink]);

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

            if (currentTool === 'arrow' && (opt.target?.isFlowNode || opt.target?.isWireframe)) {
                const source = linkStart && canvas.getObjects().find(o => o.id === linkStart);
                if (!source) {
                    setLinkStart(opt.target.id);
                } else if (source.id !== opt.target.id) {
                    const links = source.links || [];
                    const end = opt.target.id;
                    const entry = { type: 'link', id: source.id, end, connected: !links.includes(end) };
                    applyLink(entry);
                    undoStackRef.current.push(entry);
                    redoStackRef.current = [];
                    syncHistory();
                    setTool('select');
                } else setLinkStart(null);
                return;
            }
            if (currentTool === 'arrow' && linkStart) {
                setLinkStart(null);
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
            if (obj?.type === 'activeselection') {
                // Fabric serializes active children in scene space through Canvas.toObject.
                const ids = new Set(obj.getObjects().map(o => o.id));
                for (const data of canvas.toObject(CUSTOM_PROPS).objects) {
                    if (ids.has(data.id)) socket.emit('draw-data', { roomId, data });
                }
            } else if (obj?.id) {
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
            if (toolRef.current === 'hand') return;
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
            const userColor = TEAM_INKS[Math.abs(hash) % TEAM_INKS.length];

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
            restoreObjects(canvas, entries, true);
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
        const handleCursorMove = ({ x, y, userId }) => {
            // Follow Mode: Pan viewport to center on this user's cursor
            if (followingIdRef.current && userId === followingIdRef.current && !viewportRef.current.stageWidth && Number.isFinite(x) && Number.isFinite(y)) {
                const zoom = viewportRef.current.zoom;
                viewportRef.current = {
                    zoom, offsetX: canvas.getWidth() / 2 - x * zoom, offsetY: canvas.getHeight() / 2 - y * zoom,
                };
                applyVp(canvas, viewportRef.current);
            }
        };
        const handleUserLeft = ({ socketId }) => {
            handleRemoteEnd({ socketId });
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

        // The pencil uses a separate pointer layer, so Fabric never sees its movement.
        const pencilLayer = activeCanvasRef.current;
        let hash = 0;
        for (const char of user?._id || '') hash = char.charCodeAt(0) + ((hash << 5) - hash);
        const cursorColor = TEAM_INKS[Math.abs(hash) % TEAM_INKS.length];
        let lastSent = -Infinity;
        let trailing;
        const sendPoint = ({ x, y }) => {
            if (!socket.connected) return;
            lastSent = performance.now();
            (socket.volatile ?? socket).emit('cursor-move', { roomId, x, y, color: cursorColor, tool: toolRef.current });
        };
        const trackPointer = event => {
            if (!event || !socket.connected) return;
            const point = canvas.getScenePoint(event);
            const wait = 40 - (performance.now() - lastSent);
            clearTimeout(trailing);
            if (wait <= 0) sendPoint(point);
            else trailing = setTimeout(() => sendPoint(point), wait);
        };
        const handleCanvasMouseMove = opt => trackPointer(opt.e);
        pencilLayer?.addEventListener('pointermove', trackPointer);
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
            clearTimeout(trailing);
            pencilLayer?.removeEventListener('pointermove', trackPointer);
            window.removeEventListener('mouseup', handleGlobalEnd);
            window.removeEventListener('blur', handleGlobalEnd);
            Object.values(remotePathsRef.current).forEach(r => r.lines.forEach(l => canvas.remove(l)));
        };
    }, [canvas, roomId, user, linkStart, applyLink, createCommentPinObj, createFlowchartNodeObj, createStickyNoteObj, createWireframeStencilObj, resetBoard, restoreObjects, syncHistory]);

    /* ═══ Resize Observer + Fullscreen resize ═══ */
    useEffect(() => {
        if (!canvas || !wrapperRef.current) return;
        const container = wrapperRef.current;

        let isMounted = true;
        const resizeCanvas = () => {
            if (!isMounted || !container || !canvas || canvas.disposed || typeof canvas.setDimensions !== 'function') return;
            if (!container.clientWidth || !container.clientHeight) return;
            canvas.setDimensions({ width: container.clientWidth, height: container.clientHeight });
            if (autoFrame.current && canvas.getObjects().length) {
                viewportRef.current = fitBoard(canvas);
                applyVp(canvas, viewportRef.current);
            }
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
            autoFrame.current = false;
            if (![vp.zoom, vp.offsetX, vp.offsetY].every(Number.isFinite) || vp.zoom <= 0) return;
            const next = { zoom: vp.zoom, offsetX: vp.offsetX, offsetY: vp.offsetY };
            if (Number.isFinite(vp.stageWidth) && Number.isFinite(vp.stageHeight) && vp.stageWidth > 0 && vp.stageHeight > 0) {
                const scale = Math.min(canvas.getWidth() / vp.stageWidth, canvas.getHeight() / vp.stageHeight);
                next.zoom = Math.max(.1, Math.min(8, scale * vp.zoom));
                next.offsetX = canvas.getWidth() / 2 + (vp.offsetX - vp.stageWidth / 2) * next.zoom / vp.zoom;
                next.offsetY = canvas.getHeight() / 2 + (vp.offsetY - vp.stageHeight / 2) * next.zoom / vp.zoom;
                next.stageWidth = vp.stageWidth;
            }
            viewportRef.current = next;
            applyVp(canvas, next);
        };
        socket.on('viewport-change', handler);
        if (followingId) socket.emit('request-stage', { roomId, presenter: followingId });
        return () => socket.off('viewport-change', handler);
    }, [canvas, followingId, roomId]);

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
        } else if (!['square', 'circle', 'triangle', 'arrow', 'text', 'pencil'].includes(tool)) {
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
        const image = canvas.toCanvasElement(2);
        const ctx = image.getContext('2d');
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, image.width, image.height);
        const link = document.createElement('a');
        link.download = `voxa-board-${roomId}.png`;
        link.href = image.toDataURL('image/png');
        link.click();
        setShowExportMenu(false);
    }, [canvas, roomId]);

    const handleExportSvg = useCallback(() => {
        if (!canvas || typeof canvas.toSVG !== 'function') return;
        const path = boardPaths(canvas.getObjects());
        const svg = canvas.toSVG().replace('</defs>', `</defs><path d="${path}" fill="none" stroke="#252529" stroke-width="2.5"/>`);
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
        const ids = new Set(objectsToCopy.map(o => o.id));
        clipboardRef.current = canvas.toObject(CUSTOM_PROPS).objects.filter(o => ids.has(o.id));
        setContextMenu(null);
    }, [canvas, contextMenu]);

    const handlePaste = useCallback(async () => {
        if (!clipboardRef.current || !clipboardRef.current.length || !canvas) return;
        canvas.discardActiveObject();

        const clones = await fabric.util.enlivenObjects(clipboardRef.current);
        const newIds = new Map(clones.map(obj => [obj.id, genId()]));
        const offset = 20;

        for (const cloned of clones) {
            cloned.set({
                left: cloned.left + offset,
                top: cloned.top + offset,
                evented: true,
                links: cloned.links?.filter(id => newIds.has(id)).map(id => newIds.get(id)),
                id: newIds.get(cloned.id)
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
            if (commandId === 'action-present' && presenting == null) setLocalTour(prev => !prev);
            if (commandId === 'action-export') handleExportPng();
            if (commandId === 'action-export-svg') handleExportSvg();
        };

        window.addEventListener('voxa-command', handleCommand);
        return () => window.removeEventListener('voxa-command', handleCommand);
    }, [canvas, roomId, readOnly, presenting, cycleGridMode, handleClearWithNativeConfirm, handleResetZoom, handleReturnToContent, handleZoom, handleExportPng, handleExportSvg]);

    /* ═══ Keyboard shortcuts ═══ */
    useEffect(() => {
        const onKey = (e) => {
            if (document.querySelector('dialog[open], .studio-shortcuts-backdrop')) return;
            if (modeActive && e.key === 'Escape') return;
            if (e.shiftKey && ['p', 'f'].includes(e.key.toLowerCase()) && presenting != null) return;
            if (localTour && (e.key === 'Escape' || (e.shiftKey && e.key === 'P'))) return setLocalTour(false);
            if (!active || readOnly || !canvas || e.defaultPrevented) return;
            if (e.key === ' ' && e.target?.closest?.('button')) return;
            if (e.target?.closest?.('input, textarea, select, [contenteditable], .monaco-editor, [role="dialog"]')) return;
            if (canvas.getActiveObject()?.isEditing || e.altKey) return;
            if ((e.ctrlKey || e.metaKey) && !['z', 'y', 'delete', 'backspace', 'c', 'v'].includes(e.key.toLowerCase())) return;
            if (e.shiftKey && e.key === 'P') return setLocalTour(true);
            if (e.shiftKey && e.key === 'T') return loadSprintTemplateRef.current?.();
            if (e.shiftKey && e.code === 'Digit1') return handleReturnToContent();
            if (e.shiftKey && e.code === 'Digit0') return handleResetZoom();

            switch (e.key.toLowerCase()) {
                case 'escape': setTool('select'); break;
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
    }, [canvas, active, readOnly, modeActive, presenting, localTour, roomId, cycleGridMode, handleUndo, handleRedo, handleResetZoom, handleReturnToContent, handleCopy, handleClearWithNativeConfirm, syncHistory]);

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

    const { boardJump: jump, toast, setBoardJump } = threads || {};
    useEffect(() => {
        if (!jump || !active || !canvas || restoring) return;
        // Wait for the previously hidden board to regain its pane dimensions.
        const frame = requestAnimationFrame(() => {
            setBoardJump(null);
            const object = canvas.getObjects().find(item => item.id === jump.id);
            if (!object) {
                toast('This object is no longer on the board. The discussion is still in chat.', 'warning');
                return;
            }
            const box = object.getBoundingRect();
            const zoom = Math.max(.1, Math.min(1.5, canvas.getWidth() * .6 / Math.max(1, box.width),
                canvas.getHeight() * .6 / Math.max(1, box.height)));
            autoFrame.current = false;
            viewportRef.current = {
                zoom, offsetX: canvas.getWidth() / 2 - (box.left + box.width / 2) * zoom,
                offsetY: canvas.getHeight() / 2 - (box.top + box.height / 2) * zoom,
            };
            applyVp(canvas, viewportRef.current);
        });
        return () => cancelAnimationFrame(frame);
    }, [jump, active, canvas, restoring, toast, setBoardJump]);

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
            <LiveCursors key={roomId} roomId={roomId} viewport={vp} presence={presence} onJump={(x, y) => {
                if (!canvas) return;
                const zoom = viewportRef.current.zoom;
                viewportRef.current = { zoom, offsetX: canvas.getWidth() / 2 - x * zoom, offsetY: canvas.getHeight() / 2 - y * zoom };
                applyVp(canvas, viewportRef.current);
            }} />
            {active && !isPresenting && threads?.pins.size > 0 && <BoardPins canvas={canvas} threads={threads} />}
            {!readOnly && !isPresenting && <ContextualToolbar
                onThread={threads && (object => threads.open(objectAnchor(object)))}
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
            <MotionConfig reducedMotion="user">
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
                <Motion.div variants={toolEntrance}>
                    <ToolBtn active={tool === 'select'} onClick={() => setTool('select')} title="Select (V)">
                        <StudioGlyph tool="select" />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={toolEntrance}>
                    <ToolBtn active={tool === 'pencil'} onClick={() => setTool('pencil')} title="Pencil (P)">
                        <StudioGlyph tool="pencil" />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={toolEntrance}>
                    <ToolBtn active={tool === 'eraser'}

                        onClick={() => setTool('eraser')} title="Eraser (E)">
                        <StudioGlyph tool="eraser" />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={toolEntrance}>
                    <ToolBtn active={tool === 'hand'}

                        onClick={() => setTool('hand')} title="Pan (H)">
                        <StudioGlyph tool="hand" />
                    </ToolBtn>
                </Motion.div>

                <Separator vertical={true} />

                {/* ── Shapes & Text ── */}
                <Motion.div variants={toolEntrance}>
                    <ToolBtn active={tool === 'square'} onClick={() => setTool('square')} title="Rectangle (R)">
                        <StudioGlyph tool="square" />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={toolEntrance}>
                    <ToolBtn active={tool === 'circle'} onClick={() => setTool('circle')} title="Circle (O)">
                        <StudioGlyph tool="circle" />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={toolEntrance}>
                    <ToolBtn active={tool === 'triangle'} onClick={() => setTool('triangle')} title="Triangle">
                        <StudioGlyph tool="triangle" />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={toolEntrance}>
                    <ToolBtn active={tool === 'arrow'} onClick={() => setTool('arrow')} title="Arrow">
                        <StudioGlyph tool="arrow" />
                    </ToolBtn>
                </Motion.div>
                <Motion.div variants={toolEntrance}>
                    <ToolBtn active={tool === 'text'} onClick={() => setTool('text')} title="Text (T)">
                        <StudioGlyph tool="text" />
                    </ToolBtn>
                </Motion.div>

                {/* ── Sticky Note + Quick Pastel Swatches ── */}
                <Motion.div style={{ position: 'relative' }} variants={toolEntrance}>
                    <ToolBtn
                        active={tool === 'sticky'}
                        onClick={() => setTool('sticky')}
                        title="Sticky Note (S)"
                    >
                        <StudioGlyph tool="sticky" />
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
                <Motion.div style={{ position: 'relative' }} variants={toolEntrance}>
                    <ToolBtn
                        active={tool === 'flowchart'}
                        onClick={() => setTool('flowchart')}
                        title="Flowchart Node (F)"
                    >
                        <StudioGlyph tool="flowchart" />
                    </ToolBtn>
                    {tool === 'flowchart' && !stageChosen && (
                        <Motion.div className="stage-picker"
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
                                    aria-pressed={flowPreset === p.id}
                                    onClick={(e) => { e.stopPropagation(); setFlowPreset(p.id); setStageChosen(true); }}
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
                <Motion.div style={{ position: 'relative' }} variants={toolEntrance}>
                    <ToolBtn
                        active={tool === 'wireframe'}
                        onClick={() => setTool('wireframe')}
                        title="Wireframe Stencil (W)"
                    >
                        <StudioGlyph tool="wireframe" />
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
                <Motion.div variants={toolEntrance}>
                    <ToolBtn
                        active={tool === 'comment'}
                        onClick={() => setTool('comment')}
                        title="Canvas Comment Pin (M)"
                    >
                        <StudioGlyph tool="comment" />
                    </ToolBtn>
                </Motion.div>

            </Motion.div>}

            {!readOnly && !isPresenting && <Motion.div className="board-dock" role="group" aria-label="Stroke and board controls"
                style={{ background: tbBg, borderColor: tbBorder, boxShadow: tbShadow }}>
                {/* Brush sizes */}
                <Motion.div variants={toolEntrance} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '2px' }}>
                    {BRUSH_SIZES.map(s => (
                        <button key={s.value} onClick={() => handleWidthChange(s.value)}
                            title={`Brush ${s.label}`}
                            aria-pressed={width === s.value}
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

                <div className="studio-inks" role="group" aria-label="Quick ink colors">
                    {Object.entries(QUICK_INKS).map(([name, ink]) => (
                        <button key={ink} type="button" title={name} aria-label={name} aria-pressed={color === ink}
                            style={{ '--swatch': ink }} onClick={() => handleColorChange(ink)} />
                    ))}
                </div>
                <Motion.div variants={toolEntrance} style={{ position: 'relative' }}>
                    <button
                        onClick={(e) => { e.stopPropagation(); setShowPalette(!showPalette); }}
                        title="Colors" aria-label="Colors" aria-expanded={showPalette}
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
                            border: `2px solid ${dm ? '#faf4ec' : '#fff'}`,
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
                                    <button key={c} aria-label={`Color ${c}`} aria-pressed={color === c} onClick={() => { handleColorChange(c); setShowPalette(false); }}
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
                                    <input type="color" aria-label="Custom ink color" value={color}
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
                    <Sparkles size={16} color={dm ? "#ff9878" : "#b72b0e"} />
                </ToolBtn>
                <ToolBtn onClick={startTour} title="Presentation Mode">
                    <Play size={16} color={dm ? "#73e3be" : "#06684c"} />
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
                <ToolBtn onClick={handleToggleTheme} title={dm ? 'Switch to light controls' : 'Switch to dark controls'} className="wb-theme-btn">
                    {dm ? <Sun size={16} /> : <Moon size={16} />}
                </ToolBtn>
            </Motion.div>}

            </MotionConfig>
            {restoring && <div className="board-loading" role="status">Preparing {initialData?.name || 'your board'}…</div>}
            {!restoring && ['arrow', 'flowchart', 'sticky', 'wireframe', 'comment'].includes(tool) && (
                <div className="board-instruction" role="status">
                    {tool === 'sticky' ? 'Pick a color, then click to place a note'
                        : tool === 'wireframe' ? 'Choose a stencil, then click to place it'
                        : tool === 'comment' ? 'Click the board to pin a comment'
                        : tool === 'flowchart' ? (stageChosen ? `Click to place ${FLOWCHART_PRESETS.find(p => p.id === flowPreset)?.label} · Esc to cancel` : 'Choose a stage, then click the board')
                        : linkStart ? 'Click another node to add or remove the connection'
                            : 'Click two nodes to connect them, or empty space for a free arrow'}
                </div>
            )}
            {!restoring && !hasInteracted && !isPresenting && tool === 'pencil' && (
                <div className="board-welcome">
                    <img className="studio-surfer" src={surfer} alt="" draggable={false} />
                    <h2>What are we <em>building?</em></h2>
                    <p>Draw anywhere or give the team a starting point.</p>
                    <div className="board-start">
                        <button onClick={() => { setTool('pencil'); setHasInteracted(true); }}>
                            <Pencil size={16} /> Start drawing
                        </button>
                        <button onClick={() => { setTool('sticky'); setHasInteracted(true); }}>
                            <StickyNote size={16} /> Add a note
                        </button>
                        <button onClick={loadSprintTemplate} title="Load Sprint Flow & Wireframe Starter">
                            <Layout size={16} /> Sprint flow
                        </button>
                    </div>
                    <div className="board-keys"><kbd>P</kbd> Draw <kbd>H</kbd> Pan <kbd>Ctrl + Scroll</kbd> Zoom</div>
                </div>
            )}

            {isPresenting && canvas && !restoring && (
                <BoardTour canvas={canvas} show={showTourView} restore={restoreTourView} />
            )}

            {/* ══════ RETURN TO CONTENT OVERLAY (BOTTOM CENTER) ══════ */}
            {
                isLost && !isPresenting && (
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
                contextMenu && !readOnly && (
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
