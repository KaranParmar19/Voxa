import { useState, useEffect, useRef } from 'react';
import StudioGlyph from './StudioGlyph';
import {
    Search, Pen, Square, Circle, Type, Pointer, Eraser, X, Focus, Expand,
    ZoomIn, ZoomOut, Maximize, Trash2, Download, PanelsTopLeft,
    LogOut, StickyNote, Workflow, Layout, MessageSquarePlus,
    Sparkles, Play, Columns2, Code2, PenLine, Mic, Copy,
    Keyboard, Grid3X3, RotateCcw, Home, Settings, FileCode2
} from 'lucide-react';

const COMMANDS = [
    { id: 'action-focus', label: 'Focus mode', keywords: 'hide distractions concentrate quiet', icon: <Focus />, category: 'Workspace', shortcut: 'Shift+F' },
    { id: 'action-present', label: 'Present board', keywords: 'presentation mode tour slides walkthrough', icon: <Play />, category: 'Workspace', shortcut: 'Shift+P' },
    { id: 'action-fullscreen', label: 'Fullscreen', keywords: 'browser expand', icon: <Expand />, category: 'Workspace' },
    // Tools
    { id: 'tool-select', label: 'Select Tool', keywords: 'pointer cursor move v', icon: <Pointer size={15} />, category: 'Tools', shortcut: 'V' },
    { id: 'tool-pen', label: 'Pen Tool', keywords: 'pencil draw sketch freehand p b', icon: <Pen size={15} />, category: 'Tools', shortcut: 'P' },
    { id: 'tool-eraser', label: 'Eraser', keywords: 'erase delete remove stroke e', icon: <Eraser size={15} />, category: 'Tools', shortcut: 'E' },
    { id: 'tool-rect', label: 'Rectangle', keywords: 'square box shape r', icon: <Square size={15} />, category: 'Tools', shortcut: 'R' },
    { id: 'tool-circle', label: 'Circle', keywords: 'oval ellipse shape c o', icon: <Circle size={15} />, category: 'Tools', shortcut: 'O' },
    { id: 'tool-text', label: 'Text', keywords: 'type label typography t', icon: <Type size={15} />, category: 'Tools', shortcut: 'T' },
    { id: 'tool-sticky', label: 'Sticky Note', keywords: 'postit card memo s', icon: <StickyNote size={15} />, category: 'Tools', shortcut: 'S' },
    { id: 'tool-flowchart', label: 'Flowchart Node', keywords: 'process diagram stage f', icon: <Workflow size={15} />, category: 'Tools', shortcut: 'F' },
    { id: 'tool-wireframe', label: 'Wireframe Stencil', keywords: 'mockup mobile browser schema w', icon: <Layout size={15} />, category: 'Tools', shortcut: 'W' },
    { id: 'tool-comment', label: 'Comment Pin', keywords: 'annotation note feedback m', icon: <MessageSquarePlus size={15} />, category: 'Tools', shortcut: 'M' },

    // Workspace Views
    { id: 'tool-hand', label: 'Pan board', keywords: 'hand drag move', category: 'Tools', shortcut: 'H' },
    { id: 'tool-arrow', label: 'Connect shapes', keywords: 'arrow connector link', category: 'Tools' },
    { id: 'tool-triangle', label: 'Triangle', keywords: 'shape', category: 'Tools' },
    { id: 'view-board', label: 'Whiteboard View', keywords: 'canvas board full draw', icon: <PenLine size={15} />, category: 'Workspace', shortcut: 'Alt+1' },
    { id: 'view-split', label: 'Toggle Split View', keywords: 'side by side dual whiteboard code pane', icon: <Columns2 size={15} />, category: 'Workspace', shortcut: 'Alt+2' },
    { id: 'view-code', label: 'Code Editor View', keywords: 'monaco cpp ide programming', icon: <Code2 size={15} />, category: 'Workspace', shortcut: 'Alt+3' },

    // Canvas View
    { id: 'view-zoom-in', label: 'Zoom In', keywords: 'magnify scale larger plus', icon: <ZoomIn size={15} />, category: 'View' },
    { id: 'view-zoom-out', label: 'Zoom Out', keywords: 'shrink scale smaller minus', icon: <ZoomOut size={15} />, category: 'View' },
    { id: 'view-zoom-reset', label: 'Reset Zoom (100%)', keywords: 'zoom 100 actual size one to one', icon: <RotateCcw size={15} />, category: 'View', shortcut: 'Shift+0' },
    { id: 'view-zoom-fit', label: 'Zoom to Fit', keywords: 'fit content center viewport', icon: <Maximize size={15} />, category: 'View', shortcut: 'Shift+1' },
    { id: 'view-grid-cycle', label: 'Cycle Canvas Grid', keywords: 'grid plain dot blueprint background', icon: <Grid3X3 size={15} />, category: 'View', shortcut: 'G' },

    // Actions
    { id: 'action-clear', label: 'Clear Canvas', keywords: 'wipe reset board trash', icon: <Trash2 size={15} color="#F23B13" />, category: 'Actions' },
    { id: 'action-export', label: 'Export as PNG', keywords: 'download image screenshot save png', icon: <Download size={15} />, category: 'Actions' },
    { id: 'action-export-svg', label: 'Export as SVG', keywords: 'download vector svg save', icon: <FileCode2 size={15} />, category: 'Actions' },
    { id: 'action-template', label: 'Load Sprint & Wireframe Template', keywords: 'starter kit preset layout', icon: <Sparkles size={15} />, category: 'Actions', shortcut: 'Shift+T' },
    { id: 'action-mic', label: 'Toggle Microphone', keywords: 'mute unmute voice audio mic', icon: <Mic size={15} />, category: 'Actions', shortcut: 'Shift+M' },
    { id: 'action-copy-invite', label: 'Copy Invite Link', keywords: 'share room code url link', icon: <Copy size={15} />, category: 'Actions' },
    { id: 'action-sidebar', label: 'Toggle Sidebar', keywords: 'chat panel drawer hide show', icon: <PanelsTopLeft size={15} />, category: 'Actions' },
    { id: 'action-shortcuts', label: 'Keyboard Shortcuts', keywords: 'help hotkeys keys cheat sheet ?', icon: <Keyboard size={15} />, category: 'Actions', shortcut: '?' },

    // Navigation / Room
    { id: 'nav-dashboard', label: 'Go to Dashboard', keywords: 'home rooms list lobby', icon: <Home size={15} />, category: 'Room' },
    { id: 'nav-settings', label: 'Workspace Settings', keywords: 'preferences profile defaults', icon: <Settings size={15} />, category: 'Room' },
    { id: 'action-leave', label: 'Leave Room', keywords: 'exit close quit disconnect', icon: <LogOut size={15} color="#F23B13" />, category: 'Room' },
];

function fuzzyScore(cmd, rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    if (!q) return 1;
    const label = cmd.label.toLowerCase();
    const cat = cmd.category.toLowerCase();
    const kw = (cmd.keywords || '').toLowerCase();

    if (label === q) return 100;
    if (label.startsWith(q)) return 90;
    if (label.includes(q)) return 80;
    if (cat.includes(q)) return 65;
    if (kw.includes(q)) return 55;

    // Fuzzy subsequence matching across label + keywords
    const haystack = `${label} ${cat} ${kw}`;
    let qi = 0;
    let consecutive = 0;
    let bonus = 0;
    for (let i = 0; i < haystack.length && qi < q.length; i++) {
        if (haystack[i] === q[qi]) {
            qi++;
            consecutive++;
            bonus += consecutive;
        } else {
            consecutive = 0;
        }
    }
    if (qi === q.length) {
        return 20 + Math.min(30, bonus);
    }
    return 0;
}

const categories = ['All', 'Workspace', 'Tools', 'View', 'Actions', 'Room'];
const glyphs = { pen: 'pencil', rect: 'square' };

export default function CommandPalette({ isOpen, ...props }) {
    return isOpen ? <CommandSearch {...props} /> : null;
}

function CommandSearch({ onClose, onExecute, recent = [], readOnly, mobile, presenting, focused, fullscreen, sidebar, muted }) {
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('All');
    const [index, setIndex] = useState(0);
    const dialog = useRef(null);
    const input = useRef(null);
    const list = useRef(null);
    const labels = {
        'action-focus': focused ? 'Exit focus mode' : 'Enter focus mode',
        'action-present': presenting ? 'End presentation' : 'Present board',
        'action-fullscreen': fullscreen ? 'Exit fullscreen' : 'Enter fullscreen',
        'action-sidebar': sidebar ? 'Hide chat' : 'Show chat',
        'action-mic': muted ? 'Unmute microphone' : 'Mute microphone',
    };
    const results = COMMANDS.flatMap(command => {
        const id = command.id;
        if (category !== 'All' && command.category !== category) return [];
        if ((readOnly || presenting) && (id.startsWith('tool-') || ['action-clear','action-template'].includes(id))) return [];
        if (mobile && id === 'view-split') return [];
        if (fullscreen && id === 'action-sidebar') return [];
        if (presenting && ['view-board','view-split','view-code','action-focus','action-sidebar'].includes(id)) return [];
        const item = { ...command, label: labels[id] || command.label };
        const rank = recent.indexOf(id);
        const score = !query.trim() && category === 'All' && rank >= 0 ? 10 - rank : fuzzyScore(item, query);
        return score ? [{ ...item, score }] : [];
    }).sort((a, b) => b.score - a.score);
    const selected = Math.min(index, results.length - 1);

    useEffect(() => {
        const el = dialog.current;
        const previous = document.activeElement;
        el.showModal();
        input.current.focus();
        return () => {
            el.close();
            if (previous?.isConnected) previous.focus({ preventScroll: true });
        };
    }, []);

    useEffect(() => {
        list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
    }, [selected, query, category]);

    function run(id) {
        onClose();
        onExecute(id);
    }

    useEffect(() => {
        function keydown(event) {
            if (event.isComposing) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
                return;
            }
            if (!results.length || event.target.closest?.('button')) return;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                const step = event.key === 'ArrowUp' ? -1 : 1;
                setIndex((selected + step + results.length) % results.length);
            } else if (event.key === 'Enter' && !event.repeat) {
                event.preventDefault();
                run(results[selected].id);
            }
        }
        window.addEventListener('keydown', keydown);
        return () => window.removeEventListener('keydown', keydown);
    });

    return (
        <dialog className="vx-commands" ref={dialog} aria-label="Workspace commands" data-lenis-prevent
            onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
            <section>
                <header>
                    <Search size={22} aria-hidden="true" />
                    <input ref={input} type="text" role="combobox" aria-expanded="true" aria-controls="vx-results"
                        aria-autocomplete="list" aria-label="Search for commands"
                        aria-activedescendant={selected >= 0 ? 'cmd-' + results[selected].id : undefined}
                        placeholder="Search for commands…" value={query}
                        onChange={e => { setQuery(e.target.value); setIndex(0); }} />
                    <button type="button" onClick={onClose} aria-label="Close commands"><X size={19} /></button>
                </header>
                <nav aria-label="Filter commands">
                    {categories.filter(name => name !== 'Tools' || !(readOnly || presenting)).map(name => <button key={name} type="button" aria-pressed={name === category}
                        onClick={() => { setCategory(name); setIndex(0); input.current.focus(); }}>{name}</button>)}
                </nav>
                <div className="vx-results" ref={list} role="listbox" id="vx-results" aria-label="Commands">
                    {results.map((item, i) => {
                        const tool = item.id.slice(5);
                        return <div key={item.id} id={'cmd-' + item.id} role="option" aria-selected={i === selected}
                            onClick={() => run(item.id)} onPointerMove={e => { if (e.pointerType === 'mouse') setIndex(i); }}>
                            {item.id.startsWith('tool-') ? <StudioGlyph tool={glyphs[tool] || tool} /> : item.icon}
                            <span>{item.label}</span>
                            <small>{item.score > 1 && !query.trim() ? 'Recent' : item.category}</small>
                            {item.shortcut && <kbd>{item.shortcut}</kbd>}
                        </div>;
                    })}
                </div>
                {!results.length && <p role="status">No commands found for “{query.trim()}”.
                    <button type="button" onClick={() => { setQuery(''); setCategory('All'); input.current.focus(); }}>Show all commands</button>
                </p>}
                <footer><strong>Voxa</strong><span>↑ ↓ Choose</span><span>Enter to run</span><span>Esc to close</span></footer>
            </section>
        </dialog>
    );
}
