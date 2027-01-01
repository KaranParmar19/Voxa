import '../services/localMonaco';
import { useState, useRef, useEffect, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import socket from '../services/socket';
import useYjsSync from '../hooks/useYjsSync';
import { captureRange, resolveRange } from '../utils/codeAnchor';
import {
    LANGUAGES,
    getLanguageById,
    isStarterTemplate,
    executeCode,
} from '../services/codeRunner';
import {
    Play, Square, Terminal, ChevronDown, ChevronUp, RotateCcw,
    Copy, Check, Download, Minus, Plus, Trash2, Users, MessageSquarePlus
} from 'lucide-react';

const readInitialFontSize = () => {
    try {
        const raw = localStorage.getItem('voxa:studio-prefs') || localStorage.getItem('voxa-prefs');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (typeof parsed?.editorFontSize === 'number') {
                return Math.max(11, Math.min(24, parsed.editorFontSize));
            }
        }
    } catch {
        // Ignore storage errors
    }
    return 14;
};

const CodeEditor = ({ roomId, userName, initialData, user, readOnly = false, isDarkMode = false, onDiscuss, threads }) => {
    const [languageId, setLanguageId] = useState('cpp');
    const [fontSize, setFontSize] = useState(readInitialFontSize);
    const [output, setOutput] = useState('');
    const [execTimeMs, setExecTimeMs] = useState(null);
    const [isRunning, setIsRunning] = useState(false);
    const [stdinInput, setStdinInput] = useState('');
    const [showOutput, setShowOutput] = useState(true);
    const [copiedCode, setCopiedCode] = useState(false);
    const [copiedOutput, setCopiedOutput] = useState(false);
    const editorRef = useRef(null);
    const runRef = useRef(null);
    const [mounted, setMounted] = useState(false);
    const request = useRef(null);

    const activeLang = getLanguageById(languageId);

    useEffect(() => {
        const onPrefsChanged = () => setFontSize(readInitialFontSize());
        window.addEventListener('voxa:prefs-changed', onPrefsChanged);
        return () => window.removeEventListener('voxa:prefs-changed', onPrefsChanged);
    }, []);

    // Yjs CRDT Sync
    const { bindEditor, isReady, saveState, peerCount, getSharedText } = useYjsSync({
        socket,
        roomId,
        user: user || { _id: userName, name: userName },
        readOnly,
    });

    const replaceEditorText = useCallback((nextText) => {
        const editor = editorRef.current;
        const model = editor?.getModel?.();
        if (!model) return;
        model.pushEditOperations([], [{
            range: model.getFullModelRange(),
            text: nextText,
        }], () => null);
    }, []);

    const handleEditorMount = useCallback((editor, monaco) => {
        editorRef.current = editor;
        bindEditor(editor, monaco);
        if (monaco?.KeyMod && monaco?.KeyCode && typeof editor.addAction === 'function') {
            editor.addAction({
                id: 'voxa.runCode',
                label: 'Run Code',
                keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
                run: () => {
                    runRef.current?.();
                },
            });
        }
        setMounted(true);
    }, [bindEditor]);

    const target = threads?.codeJump;
    useEffect(() => {
        if (!target || !mounted || !isReady) return;
        const editor = editorRef.current;
        const model = editor.getModel();
        const location = resolveRange(getSharedText(), target);
        if (location && model) {
            const start = model.getPositionAt(location.from);
            const end = model.getPositionAt(location.to);
            const range = {
                startLineNumber: start.lineNumber, startColumn: start.column,
                endLineNumber: end.lineNumber, endColumn: end.column,
            };
            editor.setSelection(range);
            editor.revealRangeInCenter(range);
            editor.focus();
        } else {
            threads.toast('Those lines are gone. You can link a new selection in the thread.', 'warning');
        }
        threads.setCodeJump(null);
    }, [target, mounted, isReady, getSharedText, threads]);

    const attachSelection = () => {
        const editor = editorRef.current;
        const selection = editor?.getSelection();
        const model = editor?.getModel();
        const text = getSharedText();
        if (!selection || !model || !isReady || !text || text.toString() !== model.getValue()) {
            threads.toast('Wait for the editor to sync, then try again.');
            return;
        }
        const first = selection.startLineNumber;
        const last = selection.endLineNumber - Number(selection.endColumn === 1 && selection.endLineNumber > first);
        const title = first === last ? `Line ${first}` : `Lines ${first}–${last}`;
        const code = captureRange(text, model.getOffsetAt(selection.getStartPosition()),
            model.getOffsetAt(selection.getEndPosition()), title);
        if (!code) {
            threads.toast('Select the code you want to link.');
            editor.focus();
            return;
        }
        threads.attach(code);
    };

    // Receive remote output (synced run)
    useEffect(() => {
        if (!socket) return;
        const outputHandler = (data) => {
            if (request.current || typeof data.output !== 'string') return;
            setOutput(data.output);
            if (typeof data.durationMs === 'number') setExecTimeMs(data.durationMs);
            setShowOutput(true);
        };
        socket.on('code-output', outputHandler);
        return () => {
            request.current?.abort();
            socket.off('code-output', outputHandler);
        };
    }, []);

    const getCurrentCode = () => {
        const editorValue = editorRef.current?.getValue?.();
        if (typeof editorValue === 'string' && editorValue.length > 0) {
            return editorValue;
        }
        const sharedValue = getSharedText?.()?.toString?.();
        if (typeof sharedValue === 'string' && sharedValue.length > 0) {
            return sharedValue;
        }
        return typeof editorValue === 'string' ? editorValue : activeLang.template;
    };

    const handleLanguageChange = (nextLangId) => {
        const nextLang = getLanguageById(nextLangId);
        setLanguageId(nextLang.id);
        if (!readOnly && isReady && editorRef.current && isStarterTemplate(editorRef.current.getValue())) {
            replaceEditorText(nextLang.template);
            setOutput('');
            setExecTimeMs(null);
        }
    };

    const discussSelection = () => {
        const editor = editorRef.current;
        const range = editor?.getSelection();
        const model = editor?.getModel();
        if (!range || !model || (range.startLineNumber === range.endLineNumber && range.startColumn === range.endColumn)) {
            onDiscuss(null);
            editor?.focus();
            return;
        }
        const start = range.startLineNumber;
        const end = range.endLineNumber - Number(range.endColumn === 1 && range.endLineNumber > start);
        const lines = start === end ? `Line ${start}` : `Lines ${start}–${end}`;
        onDiscuss({ label: `${activeLang.label} · ${lines}`, text: model.getValueInRange(range).replace(/\r?\n$/, '') });
    };

    const handleRun = async () => {
        if (request.current || readOnly || (initialData && !isReady)) return;
        const currentCode = getCurrentCode();
        if (!currentCode.trim()) {
            setShowOutput(true);
            setExecTimeMs(null);
            setOutput(`[warn] Editor is empty. Write ${activeLang.label} code or click "Reset to template" to insert a starter snippet.`);
            return;
        }

        const controller = new AbortController();
        request.current = controller;
        const timeout = setTimeout(() => controller.abort(), 30000);
        const startedAt = performance.now();
        setIsRunning(true);
        setExecTimeMs(null);
        setShowOutput(true);
        const runningMsg = `Running ${activeLang.label}...\n`;
        setOutput(runningMsg);
        socket.emit('code-output', { roomId, output: runningMsg, running: true });

        try {
            const finalOutput = await executeCode({
                languageId: activeLang.id,
                code: currentCode,
                stdin: stdinInput,
                signal: controller.signal,
            });
            if (request.current !== controller) return;
            controller.signal.throwIfAborted();
            const durationMs = Math.max(1, Math.round(performance.now() - startedAt));

            setExecTimeMs(durationMs);
            setOutput(finalOutput);
            socket.emit('code-output', { roomId, output: finalOutput, running: false, durationMs });
        } catch (err) {
            if (request.current !== controller) return;
            const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
            const errMsg = controller.signal.aborted
                ? '[error] Compiler timed out. Try again.'
                : `[error] Execution error: ${err.message}`;
            setExecTimeMs(durationMs);
            setOutput(errMsg);
            socket.emit('code-output', { roomId, output: errMsg, running: false, durationMs });
        } finally {
            clearTimeout(timeout);
            if (request.current === controller) {
                request.current = null;
                setIsRunning(false);
            }
        }
    };
    runRef.current = handleRun;

    const handleStop = () => {
        request.current?.abort();
        request.current = null;
        const stopped = '[stopped] Stopped waiting for the compiler.';
        setOutput(stopped);
        socket.emit('code-output', { roomId, output: stopped, running: false });
        setIsRunning(false);
    };

    const handleRefresh = () => {
        replaceEditorText(activeLang.template);
        setOutput('');
        setExecTimeMs(null);
    };

    const handleCopyCode = async () => {
        try {
            await navigator.clipboard.writeText(getCurrentCode());
            setCopiedCode(true);
            setTimeout(() => setCopiedCode(false), 1800);
        } catch {
            // Clipboard blocked
        }
    };

    const handleDownloadCode = () => {
        const blob = new Blob([getCurrentCode()], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `voxa-${(roomId || 'studio').toLowerCase()}.${activeLang.ext}`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleCopyOutput = async (e) => {
        e.stopPropagation();
        if (!output) return;
        try {
            await navigator.clipboard.writeText(output);
            setCopiedOutput(true);
            setTimeout(() => setCopiedOutput(false), 1500);
        } catch {
            // Clipboard blocked
        }
    };

    const handleClearOutput = (e) => {
        e.stopPropagation();
        setOutput('');
        setExecTimeMs(null);
    };

    const adjustFontSize = (delta) => {
        setFontSize(prev => Math.max(11, Math.min(24, prev + delta)));
    };

    return (
        <div className="studio-editor" data-dark={isDarkMode}>
            {threads?.picking && threads.thread && (
                <div className="anchor-picker">
                    <span>Select code for <strong>{threads.thread.label}</strong></span>
                    <button type="button" disabled={!mounted || !isReady} onClick={attachSelection}>
                        {isReady ? 'Attach selection' : 'Syncing…'}
                    </button>
                    <button type="button" onClick={() => threads.attach()}>Cancel</button>
                </div>
            )}
            {/* Top bar: language selector, sync badge, font/copy/download, stdin & run */}
            <div className="studio-code-tools">
                <div className="studio-code-group">
                    <div className="studio-lang-wrap">
                        <select
                            aria-label="Programming language"
                            className="studio-lang-select"
                            value={languageId}
                            onChange={(e) => handleLanguageChange(e.target.value)}
                        >
                            {LANGUAGES.map(lang => (
                                <option key={lang.id} value={lang.id}>{lang.label}</option>
                            ))}
                        </select>
                    </div>
                    <span className="studio-code-runtime">{activeLang.runtime}</span>

                    {/* Yjs live peer sync badge */}
                    <div className="studio-sync-badge" data-ready={isReady}>
                        <span className="studio-sync-dot" />
                        <span>{saveState || (isReady ? (readOnly ? 'View only' : 'Live Sync') : 'Connecting…')}</span>
                        {isReady && peerCount > 1 && (
                            <span className="studio-sync-peers" title={`${peerCount} synced editors`}>
                                <Users size={10} /> {peerCount}
                            </span>
                        )}
                    </div>

                    {/* Font size controls */}
                    <div className="studio-font-ctrl" role="group" aria-label="Editor font size">
                        <button
                            type="button"
                            className="studio-code-icon-btn"
                            title="Decrease font size"
                            aria-label="Decrease font size"
                            onClick={() => adjustFontSize(-1)}
                            disabled={fontSize <= 11}
                        >
                            <Minus size={12} />
                        </button>
                        <span className="studio-font-val">{fontSize}px</span>
                        <button
                            type="button"
                            className="studio-code-icon-btn"
                            title="Increase font size"
                            aria-label="Increase font size"
                            onClick={() => adjustFontSize(1)}
                            disabled={fontSize >= 24}
                        >
                            <Plus size={12} />
                        </button>
                    </div>

                    {/* Utility buttons: Copy, Download, Reset */}
                    <div className="studio-code-utils">
                        {onDiscuss && !threads?.picking && (
                            <button type="button" className="studio-discuss" onClick={discussSelection}
                                title="Add selected lines to a chat draft" aria-label="Discuss selected lines in chat">
                                <MessageSquarePlus size={15} /> Discuss
                            </button>
                        )}
                        <button
                            type="button"
                            className="studio-code-icon-btn"
                            onClick={handleCopyCode}
                            title={copiedCode ? 'Source copied' : 'Copy source'}
                            aria-label="Copy source"
                        >
                            {copiedCode ? <Check size={14} color="#059669" /> : <Copy size={14} />}
                        </button>
                        <button
                            type="button"
                            className="studio-code-icon-btn"
                            onClick={handleDownloadCode}
                            title={`Download .${activeLang.ext} file`}
                            aria-label="Download file"
                        >
                            <Download size={14} />
                        </button>
                        <button
                            type="button"
                            className="studio-code-icon-btn"
                            disabled={readOnly || !isReady || isRunning}
                            onClick={handleRefresh}
                            title="Reset to template"
                            aria-label="Reset to template"
                        >
                            <RotateCcw size={14} />
                        </button>
                    </div>
                </div>

                {/* Stdin & Run / Stop */}
                <div className="studio-code-group">
                    <textarea
                        className="studio-stdin-input"
                        value={stdinInput}
                        onChange={e => setStdinInput(e.target.value)}
                        placeholder="stdin (optional)"
                        rows={1}
                    />

                    {isRunning ? (
                        <button
                            type="button"
                            className="studio-stop-btn"
                            onClick={handleStop}
                        >
                            <Square size={12} fill="currentColor" />
                            Stop
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="studio-run-btn"
                            title={`Run ${activeLang.label} code (Ctrl+Enter)`}
                            disabled={readOnly || Boolean(initialData && !isReady)}
                            onClick={handleRun}
                        >
                            <Play size={12} fill="currentColor" />
                            Run
                        </button>
                    )}
                </div>
            </div>

            {/* Monaco Editor: Yjs manages the model content directly */}
            <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <Editor
                    height="100%"
                    language={languageId}
                    theme={isDarkMode ? 'vs-dark' : 'vs'}
                    onMount={handleEditorMount}
                    options={{
                        readOnly: readOnly || !isReady,
                        fontSize,
                        fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
                        minimap: { enabled: false },
                        scrollBeyondLastLine: false,
                        padding: { top: 16, bottom: 16 },
                        lineNumbers: 'on',
                        lineNumbersMinChars: 3,
                        roundedSelection: true,
                        automaticLayout: true,
                        tabSize: 4,
                        wordWrap: 'on',
                        suggestOnTriggerCharacters: true,
                        quickSuggestions: true,
                        cursorBlinking: 'smooth',
                        cursorSmoothCaretAnimation: 'on',
                        formatOnPaste: true,
                    }}
                />
            </div>

            {/* Output Console Drawer */}
            <div className="studio-console">
                <div
                    className="studio-console-head"
                    onClick={() => setShowOutput(!showOutput)}
                >
                    <div className="studio-console-title">
                        <Terminal size={14} />
                        <span>Console Output</span>
                        {isRunning && <span className="studio-console-pulse" />}
                        {execTimeMs !== null && !isRunning && (
                            <span className="studio-console-time">{execTimeMs}ms</span>
                        )}
                    </div>
                    <div className="studio-console-actions">
                        {output && (
                            <>
                                <button
                                    type="button"
                                    className="studio-console-btn"
                                    onClick={handleCopyOutput}
                                    title="Copy output"
                                    aria-label="Copy output"
                                >
                                    {copiedOutput ? <Check size={12} /> : <Copy size={12} />}
                                </button>
                                <button
                                    type="button"
                                    className="studio-console-btn"
                                    onClick={handleClearOutput}
                                    title="Clear console output"
                                    aria-label="Clear console output"
                                >
                                    <Trash2 size={12} /> Clear
                                </button>
                            </>
                        )}
                        {showOutput ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
                    </div>
                </div>

                {showOutput && (
                    <pre
                        aria-live="polite"
                        className="studio-console-body"
                        data-level={output.includes('[error]') ? 'error' : output.includes('[warn]') ? 'warn' : 'info'}
                    >
                        {output || `Run (Ctrl+Enter) executes your ${activeLang.label} code and shares the output with the room.`}
                    </pre>
                )}
            </div>
        </div>
    );
};

export default CodeEditor;
