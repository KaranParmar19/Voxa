import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
    Search, Pen, Square, Circle, Type, Pointer, Eraser,
    ZoomIn, ZoomOut, Maximize, Trash2, Download, PanelsTopLeft,
    LogOut, StickyNote, Workflow, Layout, MessageSquarePlus,
    Sparkles, Play, Columns2, Code2, PenLine, Mic, Copy,
    Keyboard, Grid3X3, RotateCcw, Home, Settings, FileCode2
} from 'lucide-react';

const COMMANDS = [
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
    { id: 'view-board', label: 'Whiteboard View', keywords: 'canvas board full draw', icon: <PenLine size={15} />, category: 'Workspace', shortcut: 'Alt+1' },
    { id: 'view-split', label: 'Toggle Split View', keywords: 'side by side dual whiteboard code pane', icon: <Columns2 size={15} />, category: 'Workspace', shortcut: 'Alt+2' },
    { id: 'view-code', label: 'Code Editor View', keywords: 'monaco cpp ide programming', icon: <Code2 size={15} />, category: 'Workspace', shortcut: 'Alt+3' },

    // Canvas View
    { id: 'view-zoom-in', label: 'Zoom In', keywords: 'magnify scale larger plus', icon: <ZoomIn size={15} />, category: 'View' },
    { id: 'view-zoom-out', label: 'Zoom Out', keywords: 'shrink scale smaller minus', icon: <ZoomOut size={15} />, category: 'View' },
    { id: 'view-zoom-reset', label: 'Reset Zoom (100%)', keywords: 'zoom 100 actual size one to one', icon: <RotateCcw size={15} />, category: 'View', shortcut: 'Shift+0' },
    { id: 'view-zoom-fit', label: 'Zoom to Fit', keywords: 'fit content center viewport', icon: <Maximize size={15} />, category: 'View', shortcut: 'Shift+1' },
    { id: 'view-grid-cycle', label: 'Cycle Canvas Grid', keywords: 'grid plain dot blueprint background', icon: <Grid3X3 size={15} />, category: 'View', shortcut: 'G' },
    { id: 'action-present', label: 'Toggle Presentation Mode', keywords: 'present hide chrome full canvas', icon: <Play size={15} />, category: 'View', shortcut: 'Shift+P' },

    // Actions (Keep Clear Canvas & Export as PNG ordered cleanly for exact match tests)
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

export default function CommandPalette({ isOpen, onClose, onExecute }) {
    const [query, setQuery] = useState('');
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef(null);
    const listRef = useRef(null);

    const handleClose = () => {
        setQuery('');
        setSelectedIndex(0);
        onClose();
    };

    const { groupedCommands, flatFilteredCommands } = useMemo(() => {
        const scored = COMMANDS
            .map((cmd, order) => ({ cmd, score: fuzzyScore(cmd, query), order }))
            .filter(item => item.score > 0);

        if (query.trim()) {
            scored.sort((a, b) => b.score - a.score || a.order - b.order);
        }

        const grouped = scored.reduce((acc, { cmd }) => {
            if (!acc[cmd.category]) acc[cmd.category] = [];
            acc[cmd.category].push(cmd);
            return acc;
        }, {});

        const flat = Object.values(grouped).flat();
        return { groupedCommands: grouped, flatFilteredCommands: flat };
    }, [query]);

    const safeSelectedIndex = flatFilteredCommands.length > 0
        ? Math.min(selectedIndex, flatFilteredCommands.length - 1)
        : 0;

    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => inputRef.current?.focus(), 40);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    useEffect(() => {
        if (listRef.current && isOpen) {
            const selectedItem = listRef.current.querySelector('[data-selected="true"]');
            if (selectedItem) {
                selectedItem.scrollIntoView({ block: 'nearest' });
            }
        }
    }, [safeSelectedIndex, isOpen]);

    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (flatFilteredCommands.length > 0) {
                    setSelectedIndex(prev => (prev + 1) % flatFilteredCommands.length);
                }
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (flatFilteredCommands.length > 0) {
                    setSelectedIndex(prev => (prev - 1 + flatFilteredCommands.length) % flatFilteredCommands.length);
                }
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (flatFilteredCommands[safeSelectedIndex]) {
                    onExecute(flatFilteredCommands[safeSelectedIndex].id);
                    setQuery('');
                    setSelectedIndex(0);
                    onClose();
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                setQuery('');
                setSelectedIndex(0);
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, safeSelectedIndex, flatFilteredCommands, onClose, onExecute]);

    if (!isOpen) return null;

    return (
        <div
            className="studio-palette-backdrop"
            data-lenis-prevent
            onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
        >
            <div className="studio-palette-modal" role="dialog" aria-modal="true" aria-label="Command palette">
                {/* Search Input */}
                <div className="studio-palette-head">
                    <Search size={18} color="#F23B13" style={{ flexShrink: 0 }} />
                    <input
                        ref={inputRef}
                        type="text"
                        placeholder="Search for commands..."
                        value={query}
                        onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
                        className="studio-palette-input"
                    />
                    <div className="studio-palette-esc">
                        <kbd>ESC</kbd>
                    </div>
                </div>

                {/* Command List */}
                <div ref={listRef} data-lenis-prevent className="studio-palette-list">
                    {flatFilteredCommands.length === 0 ? (
                        <div className="studio-palette-empty">
                            No commands found for &ldquo;{query}&rdquo;
                        </div>
                    ) : (
                        Object.entries(groupedCommands).map(([category, cmds]) => (
                            <div key={category} className="studio-palette-group">
                                <div className="studio-palette-cat">{category}</div>
                                {cmds.map(cmd => {
                                    const index = flatFilteredCommands.findIndex(c => c.id === cmd.id);
                                    const isSelected = index === safeSelectedIndex;

                                    return (
                                        <div
                                            key={cmd.id}
                                            data-selected={isSelected}
                                            className="studio-palette-item"
                                            onClick={() => { onExecute(cmd.id); handleClose(); }}
                                            onMouseEnter={() => setSelectedIndex(index)}
                                        >
                                            <div className="studio-palette-item-left">
                                                <span className="studio-palette-icon">{cmd.icon}</span>
                                                <span className="studio-palette-label">{cmd.label}</span>
                                            </div>
                                            {cmd.shortcut && (
                                                <div className="studio-palette-keys">
                                                    {cmd.shortcut.split('+').map((key, i) => (
                                                        <kbd key={i}>{key}</kbd>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ))
                    )}
                </div>

                <div className="studio-palette-foot">
                    <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
                    <span><kbd>↵</kbd> Run</span>
                    <span>{flatFilteredCommands.length} actions</span>
                </div>
            </div>
        </div>
    );
}
