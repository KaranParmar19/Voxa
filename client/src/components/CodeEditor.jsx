import '../services/localMonaco';
import { useState, useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import socket from '../services/socket';
import useYjsSync from '../hooks/useYjsSync';
import {
    Play, Square, Terminal, ChevronDown, ChevronUp, RotateCcw,
    Copy, Check, Download, Minus, Plus, Trash2, Users
} from 'lucide-react';

const LANGUAGES = [
    {
        id: 'cpp',
        label: 'C++',
        runtime: 'GCC · Wandbox',
        compiler: 'gcc-head',
        ext: 'cpp',
        template: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, VOXA!" << endl;
    return 0;
}
`,
    },
    {
        id: 'python',
        label: 'Python',
        runtime: 'CPython · Wandbox',
        compiler: 'cpython-3.12.7',
        ext: 'py',
        template: `def main():
    print("Hello, VOXA!")

if __name__ == "__main__":
    main()
`,
    },
    {
        id: 'javascript',
        label: 'JavaScript',
        runtime: 'Node.js · Wandbox',
        compiler: 'nodejs-20.17.0',
        ext: 'js',
        template: `function main() {
    console.log("Hello, VOXA!");
}

main();
`,
    },
    {
        id: 'rust',
        label: 'Rust',
        runtime: 'rustc · Wandbox',
        compiler: 'rust-head',
        ext: 'rs',
        template: `fn main() {
    println!("Hello, VOXA!");
}
`,
    },
    {
        id: 'go',
        label: 'Go',
        runtime: 'go · Wandbox',
        compiler: 'go-head',
        ext: 'go',
        template: `package main

import "fmt"

func main() {
    fmt.Println("Hello, VOXA!")
}
`,
    },
];

const WANDBOX_URL = 'https://wandbox.org/api/compile.json';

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

const CodeEditor = ({ roomId, userName, initialData, user, readOnly = false, isDarkMode = false }) => {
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
    const request = useRef(null);

    const activeLang = LANGUAGES.find(l => l.id === languageId) || LANGUAGES[0];

    useEffect(() => {
        const onPrefsChanged = () => setFontSize(readInitialFontSize());
        window.addEventListener('voxa:prefs-changed', onPrefsChanged);
        return () => window.removeEventListener('voxa:prefs-changed', onPrefsChanged);
    }, []);

    // Yjs CRDT Sync
    const { bindEditor, isReady, saveState, peerCount } = useYjsSync({
        socket,
        roomId,
        user: user || { _id: userName, name: userName },
        readOnly,
    });

    const handleEditorMount = (editor, monaco) => {
        editorRef.current = editor;
        bindEditor(editor, monaco);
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
        if (editorRef.current) {
            return editorRef.current.getValue();
        }
        return activeLang.template;
    };

    const handleRun = async () => {
        if (request.current || readOnly || (initialData && !isReady)) return;
        const controller = new AbortController();
        request.current = controller;
        const timeout = setTimeout(() => controller.abort(), 30000);
        const startedAt = performance.now();
        setIsRunning(true);
        setExecTimeMs(null);
        setShowOutput(true);
        const runningMsg = 'Compiling and running...\n';
        setOutput(runningMsg);
        socket.emit('code-output', { roomId, output: runningMsg, running: true });

        try {
            const currentCode = getCurrentCode();
            const res = await fetch(WANDBOX_URL, {
                signal: controller.signal,
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: currentCode,
                    compiler: activeLang.compiler,
                    options: '',
                    stdin: stdinInput,
                }),
            });

            if (res.ok === false) throw new Error('Compiler returned HTTP ' + res.status);
            const data = await res.json();
            if (request.current !== controller) return;
            controller.signal.throwIfAborted();
            const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
            let finalOutput;

            if (data.compiler_error) {
                finalOutput = `[error] Compilation Error:\n${data.compiler_error}`;
            } else if (data.program_output !== undefined || data.program_error || data.signal) {
                let result = data.program_output || '';
                if (data.program_error) result += `\n[warn] Stderr:\n${data.program_error}`;
                if (data.status !== '0' && data.signal) result += `\n[signal] Signal: ${data.signal}`;
                finalOutput = result || '(No output)';
            } else {
                finalOutput = '[error] Unexpected response';
            }

            setExecTimeMs(durationMs);
            setOutput(finalOutput);
            socket.emit('code-output', { roomId, output: finalOutput, running: false, durationMs });
        } catch (err) {
            if (request.current !== controller) return;
            const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
            const errMsg = controller.signal.aborted
                ? '[error] Compiler timed out. Try again.'
                : `[error] Network error: ${err.message}`;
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

    const handleStop = () => {
        request.current?.abort();
        request.current = null;
        const stopped = '[stopped] Stopped waiting for the compiler.';
        setOutput(stopped);
        socket.emit('code-output', { roomId, output: stopped, running: false });
        setIsRunning(false);
    };

    const handleRefresh = () => {
        if (editorRef.current) {
            const model = editorRef.current.getModel();
            if (model) {
                model.pushEditOperations([], [{
                    range: model.getFullModelRange(),
                    text: activeLang.template,
                }], () => null);
            }
        }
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
            {/* Top bar: language selector, sync badge, font/copy/download, stdin & run */}
            <div className="studio-code-tools">
                <div className="studio-code-group">
                    <div className="studio-lang-wrap">
                        <select
                            aria-label="Programming language"
                            className="studio-lang-select"
                            value={languageId}
                            onChange={(e) => setLanguageId(e.target.value)}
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
                            title="Send code and standard input to Wandbox"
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
                        className="studio-console-body"
                        data-level={output.includes('[error]') ? 'error' : output.includes('[warn]') ? 'warn' : 'info'}
                    >
                        {output || `Run sends your ${activeLang.label} code and input to Wandbox. Output is shared with the room.`}
                    </pre>
                )}
            </div>
        </div>
    );
};

export default CodeEditor;
