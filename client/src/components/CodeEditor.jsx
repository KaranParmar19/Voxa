import { useState, useRef, useEffect, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import socket from '../services/socket';
import useYjsSync from '../hooks/useYjsSync';
import { Play, Square, Terminal, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';

const DEFAULT_CODE = `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, VOXA!" << endl;
    return 0;
}
`;

const WANDBOX_URL = 'https://wandbox.org/api/compile.json';

const CodeEditor = ({ roomId, userName, initialData, user }) => {
    const [output, setOutput] = useState('');
    const [isRunning, setIsRunning] = useState(false);
    const [stdinInput, setStdinInput] = useState('');
    const [showOutput, setShowOutput] = useState(true);
    const editorRef = useRef(null);
    const monacoRef = useRef(null);

    // ── Yjs CRDT Sync (replaces old full-document emit) ──
    const { bindEditor, isReady } = useYjsSync({
        socket,
        roomId,
        user: user || { _id: userName, name: userName },
        initialCode: initialData?.codeData || DEFAULT_CODE,
    });

    // Store editor reference and bind Yjs
    const handleEditorMount = (editor, monaco) => {
        editorRef.current = editor;
        monacoRef.current = monaco;

        // Bind Yjs collaborative editing
        bindEditor(editor, monaco);
    };

    // Receive remote output (synced run)
    useEffect(() => {
        if (!socket) return;
        const outputHandler = (data) => {
            setOutput(data.output);
            setIsRunning(data.running);
            setShowOutput(true);
        };
        socket.on('code-output', outputHandler);
        return () => {
            socket.off('code-output', outputHandler);
        };
    }, []);

    // Get current code from the editor (Yjs manages the model directly)
    const getCurrentCode = () => {
        if (editorRef.current) {
            return editorRef.current.getValue();
        }
        return DEFAULT_CODE;
    };

    // Run code via Wandbox API
    const handleRun = async () => {
        setIsRunning(true);
        setShowOutput(true);
        const runningMsg = '⏳ Compiling & running...\n';
        setOutput(runningMsg);
        socket.emit('code-output', { roomId, output: runningMsg, running: true });

        try {
            const currentCode = getCurrentCode();
            const res = await fetch(WANDBOX_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: currentCode,
                    compiler: 'gcc-head',
                    options: '',
                    stdin: stdinInput,
                }),
            });

            const data = await res.json();
            let finalOutput;

            if (data.compiler_error) {
                finalOutput = `[error] Compilation Error:\n${data.compiler_error}`;
            } else if (data.program_output !== undefined) {
                let result = data.program_output || '';
                if (data.program_error) result += `\n[warn] Stderr:\n${data.program_error}`;
                if (data.status !== '0' && data.signal) result += `\n[signal] Signal: ${data.signal}`;
                finalOutput = result || '(No output)';
            } else {
                finalOutput = '[error] Unexpected response';
            }

            setOutput(finalOutput);
            socket.emit('code-output', { roomId, output: finalOutput, running: false });
        } catch (err) {
            const errMsg = `[error] Network error: ${err.message}`;
            setOutput(errMsg);
            socket.emit('code-output', { roomId, output: errMsg, running: false });
        } finally {
            setIsRunning(false);
        }
    };

    // Stop button
    const handleStop = () => {
        setOutput(prev => prev + '\n[stopped] Execution terminated');
        setIsRunning(false);
    };

    // Refresh: reset code to default template
    const handleRefresh = () => {
        if (editorRef.current) {
            const model = editorRef.current.getModel();
            if (model) {
                // Use executeEdits to go through Yjs binding
                model.pushEditOperations([], [{
                    range: model.getFullModelRange(),
                    text: DEFAULT_CODE,
                }], () => null);
            }
        }
        setOutput('');
    };

    return (
        <div style={{
            width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
            backgroundColor: 'var(--bg-surface, #ffffff)', borderRadius: 'var(--radius-card)', overflow: 'hidden',
            border: '1px solid var(--border-subtle, #e2e8f0)',
        }}>
            {/* Top bar: language label + run button */}
            <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '10px 16px', borderBottom: '1px solid var(--border-subtle, #e2e8f0)',
                backgroundColor: 'var(--bg-subtle, #f8fafc)',
                zIndex: 10,
            }}>
                {/* Language badge */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{
                        padding: '4px 10px', borderRadius: 'var(--radius-pill)', fontSize: '12px', fontWeight: 600,
                        backgroundColor: 'rgba(37, 99, 235, 0.08)', color: 'var(--accent-primary, #2563eb)',
                        border: '1px solid var(--border-subtle, #e2e8f0)',
                        fontFamily: 'var(--font-outlier)'
                    }}>
                        C++
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted, #64748b)', fontFamily: 'var(--font-outlier)', fontWeight: 500, letterSpacing: '0.02em' }}>GCC 10.2.0</span>

                    {/* Yjs sync status indicator */}
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: '5px',
                        padding: '3px 8px', borderRadius: '12px', fontSize: '10px', fontWeight: 600,
                        backgroundColor: isReady ? 'var(--voxa-green-soft, rgba(5, 150, 105, 0.1))' : 'var(--voxa-coral-soft, rgba(234, 88, 12, 0.1))',
                        color: isReady ? 'var(--status-online, #059669)' : 'var(--status-idle, #d97706)',
                        border: `1px solid ${isReady ? 'var(--status-online, #059669)' : 'var(--status-idle, #d97706)'}`,
                    }}>
                        <div style={{
                            width: '5px', height: '5px', borderRadius: '50%',
                            backgroundColor: isReady ? 'var(--status-online, #059669)' : 'var(--status-idle, #d97706)',
                            animation: isReady ? 'none' : 'pulse 1s infinite',
                        }} />
                        {isReady ? 'Live Sync' : 'Connecting…'}
                    </div>

                    {/* Refresh button */}
                    <button
                        onClick={handleRefresh}
                        title="Reset to template"
                        style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            width: '28px', height: '28px', borderRadius: '8px', border: 'none',
                            background: 'transparent', color: 'var(--text-muted, #64748b)',
                            cursor: 'pointer', transition: 'all 0.15s cubic-bezier(0.16,1,0.3,1)',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.color = 'var(--accent-primary, #2563eb)'; e.currentTarget.style.background = 'var(--bg-hover, #e2e8f0)'; }}
                        onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted, #64748b)'; e.currentTarget.style.background = 'transparent'; }}
                    >
                        <RotateCcw style={{ width: '14px', height: '14px' }} />
                    </button>
                </div>

                {/* Run / Stop */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {/* Stdin textarea */}
                    <textarea
                        value={stdinInput}
                        onChange={e => setStdinInput(e.target.value)}
                        placeholder="stdin (optional)"
                        rows={1}
                        style={{
                            width: '180px', minHeight: '32px', maxHeight: '80px', padding: '6px 10px', fontSize: '12px',
                            backgroundColor: 'var(--bg-surface, #ffffff)', color: 'var(--text-primary, #0f172a)',
                            border: '1px solid var(--border-subtle, #e2e8f0)', borderRadius: '6px',
                            outline: 'none', fontFamily: 'monospace', resize: 'none', lineHeight: 1.4,
                            boxSizing: 'border-box',
                            transition: 'border-color 0.2s, box-shadow 0.2s',
                        }}
                        onFocus={e => { e.target.style.borderColor = 'var(--accent-primary, #2563eb)'; e.target.style.boxShadow = '0 0 0 2px rgba(37,99,235,0.1)'; }}
                        onBlur={e => { e.target.style.borderColor = 'var(--border-subtle, #e2e8f0)'; e.target.style.boxShadow = 'none'; }}
                    />

                    {isRunning ? (
                        <button
                            onClick={handleStop}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '6px',
                                padding: '6px 16px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--status-error, #dc2626)',
                                background: 'rgba(220, 38, 38, 0.1)', color: 'var(--status-error, #dc2626)',
                                fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-display)',
                                transition: 'opacity 0.15s',
                            }}
                            onMouseEnter={e => e.currentTarget.style.opacity = '0.8'}
                            onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                        >
                            <Square style={{ width: '12px', height: '12px' }} fill="currentColor" />
                            Stop
                        </button>
                    ) : (
                        <button
                            onClick={handleRun}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '6px',
                                padding: '6px 16px', borderRadius: 'var(--radius-pill)', border: '1px solid var(--accent-primary, #2563eb)',
                                background: 'var(--accent-primary, #2563eb)',
                                color: '#ffffff', fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-display)',
                                whiteSpace: 'nowrap',
                                transition: 'opacity 0.15s',
                            }}
                            onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                            onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                        >
                            <Play style={{ width: '12px', height: '12px' }} fill="currentColor" />
                            Run
                        </button>
                    )}
                </div>
            </div>

            {/* Monaco Editor: Yjs manages the model content directly */}
            <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <Editor
                    height="100%"
                    language="cpp"
                    theme="vs"
                    onMount={handleEditorMount}
                    options={{
                        fontSize: 14,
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

            {/* Output Panel */}
            <div style={{
                borderTop: '1px solid var(--border-subtle, #e2e8f0)',
                backgroundColor: 'var(--bg-surface, #ffffff)',
                boxShadow: '0 -4px 12px rgba(15, 23, 42, 0.04)',
                zIndex: 10,
            }}>
                {/* Output header */}
                <div
                    onClick={() => setShowOutput(!showOutput)}
                    style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '8px 16px', cursor: 'pointer', userSelect: 'none',
                        backgroundColor: 'var(--bg-subtle, #f8fafc)',
                        borderBottom: showOutput ? '1px solid var(--border-subtle, #e2e8f0)' : 'none',
                        transition: 'background-color 0.15s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-hover, #f1f5f9)'}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = 'var(--bg-subtle, #f8fafc)'}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Terminal style={{ width: '14px', height: '14px', color: 'var(--text-muted, #64748b)' }} />
                        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary, #334155)', textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: 'system-ui, -apple-system, sans-serif' }}>Console Output</span>
                        {isRunning && (
                            <div style={{
                                width: '6px', height: '6px', borderRadius: '50%',
                                backgroundColor: 'var(--status-online, #059669)', animation: 'pulse 1s infinite', marginLeft: '4px'
                            }} />
                        )}
                    </div>
                    {showOutput ? (
                        <ChevronDown style={{ width: '16px', height: '16px', color: 'var(--text-muted, #64748b)' }} />
                    ) : (
                        <ChevronUp style={{ width: '16px', height: '16px', color: 'var(--text-muted, #64748b)' }} />
                    )}
                </div>

                {/* Output content */}
                {showOutput && (
                    <pre style={{
                        margin: 0, padding: '12px 16px 16px', fontSize: '13px', fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                        color: output.includes('[error]') ? 'var(--status-error, #dc2626)' : output.includes('[warn]') ? 'var(--status-idle, #d97706)' : 'var(--text-primary, #0f172a)',
                        backgroundColor: 'var(--bg-surface, #ffffff)',
                        whiteSpace: 'pre-wrap', wordBreak: 'break-all',
                        maxHeight: '200px', overflow: 'auto',
                        lineHeight: 1.6,
                    }}>
                        {output || 'System ready. Click "Run" to compile and execute your C++ code.'}
                    </pre>
                )}
            </div>

            <style>{`
                @keyframes pulse {
                    0%, 100% { opacity: 1; boxShadow: 0 0 0 0 rgba(16, 185, 129, 0.4); }
                    50% { opacity: 0.6; boxShadow: 0 0 0 4px rgba(16, 185, 129, 0); }
                }
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(-4px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                
                /* Monaco Editor Scrollbar overrides for premium feel */
                .monaco-editor .invisible {
                    background: transparent !important;
                }

                /* Yjs remote cursor styles */
                .yRemoteSelection {
                    opacity: 0.25;
                }
                .yRemoteSelectionHead {
                    position: absolute;
                    border-left: 2px solid;
                    border-color: inherit;
                    height: 100%;
                }
                .yRemoteSelectionHead::after {
                    position: absolute;
                    content: attr(data-name);
                    top: -1.4em;
                    left: -2px;
                    padding: 1px 4px;
                    border-radius: 3px;
                    font-size: 10px;
                    font-weight: 600;
                    font-family: system-ui, sans-serif;
                    white-space: nowrap;
                    color: white;
                    background: inherit;
                }
            `}
            </style>
        </div>
    );
};

export default CodeEditor;
