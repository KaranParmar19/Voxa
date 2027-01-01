export const WANDBOX_URL = 'https://wandbox.org/api/compile.json';
export const WANDBOX_LIST_URL = 'https://wandbox.org/api/list.json';

export const LANGUAGES = [
    {
        id: 'cpp',
        label: 'C++',
        runtime: 'GCC · Wandbox',
        wandboxLanguage: 'C++',
        compiler: 'gcc-head',
        preferredPattern: /^gcc-(head|\d+)/,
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
        runtime: 'CPython 3.14 · Wandbox',
        wandboxLanguage: 'Python',
        compiler: 'cpython-3.14.10',
        // Avoid cpython-head on Wandbox (container pid1 exec issue); prefer versioned CPython 3.x
        preferredPattern: /^cpython-3\.\d+/,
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
        runtime: 'Node 20 · Wandbox / Sandbox',
        wandboxLanguage: 'JavaScript',
        compiler: 'nodejs-20.17.0',
        preferredPattern: /^nodejs-\d+/,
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
        wandboxLanguage: 'Rust',
        compiler: 'rust-1.100.0',
        preferredPattern: /^rust-\d+/,
        ext: 'rs',
        template: `fn main() {
    println!("Hello, VOXA!");
}
`,
    },
    {
        id: 'go',
        label: 'Go',
        runtime: 'Go · Wandbox',
        wandboxLanguage: 'Go',
        compiler: 'go-1.27.4',
        preferredPattern: /^go-\d+/,
        ext: 'go',
        template: `package main

import "fmt"

func main() {
    fmt.Println("Hello, VOXA!")
}
`,
    },
];

export const getLanguageById = (id) => LANGUAGES.find((lang) => lang.id === id) || LANGUAGES[0];

export const isStarterTemplate = (code) => {
    const normalized = (code || '').replace(/\r\n/g, '\n').trim();
    if (!normalized) return true;
    return LANGUAGES.some((lang) => lang.template.replace(/\r\n/g, '\n').trim() === normalized);
};

// Runtime cache of resolved working Wandbox compilers per language ID
const resolvedCompilers = new Map();

export function resetCompilerCache() {
    resolvedCompilers.clear();
}

export function pickLiveCompiler(list, lang, exclude = new Set()) {
    if (!Array.isArray(list)) return null;
    const candidates = list.filter(
        (entry) => entry?.language === lang.wandboxLanguage && entry?.name && !exclude.has(entry.name)
    );
    const preferred = candidates.find((entry) => lang.preferredPattern.test(entry.name));
    if (preferred) return preferred.name;
    const fallback = candidates.find((entry) => !/head$/i.test(entry.name)) || candidates[0];
    return fallback?.name || null;
}

export function formatWandboxOutput(data) {
    if (!data || typeof data !== 'object') {
        return '[error] Unexpected response from compiler.';
    }

    const compilerErr = data.compiler_error || (data.status && data.status !== '0' ? data.compiler_message : '');
    if (compilerErr && !data.program_output && !data.program_error) {
        return `[error] Compilation Error:\n${compilerErr}`;
    }

    const parts = [];
    if (data.program_output) parts.push(data.program_output);
    if (data.program_error) {
        parts.push(`${parts.length ? '\n' : ''}[warn] Stderr:\n${data.program_error}`);
    }
    if (data.compiler_error) {
        parts.push(`${parts.length ? '\n' : ''}[warn] Compiler:\n${data.compiler_error}`);
    }
    if (data.status && data.status !== '0' && data.signal) {
        parts.push(`${parts.length ? '\n' : ''}[signal] Signal: ${data.signal}`);
    }

    if (parts.length > 0) return parts.join('');
    if (data.status === '0' || data.status === 0 || data.program_output !== undefined) {
        return '(No output)';
    }
    if (data.status !== undefined && data.status !== '') {
        return `[error] Program exited with status ${data.status}`;
    }
    return '[error] Unexpected response from compiler.';
}

function waitWithAbort(ms, signal) {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(new DOMException('Aborted', 'AbortError'));
            return;
        }
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
        };
        signal?.addEventListener('abort', onAbort, { once: true });
    });
}

/**
 * Isolated Web Worker fallback for JavaScript execution when Wandbox is rate-limited
 * or unreachable. Captures console output and terminates automatically on timeout or abort.
 */
export function runJavaScriptInSandbox(code, stdin = '', signal) {
    return new Promise((resolve, reject) => {
        if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL?.createObjectURL !== 'function') {
            reject(new Error('Browser sandbox is unavailable in this environment.'));
            return;
        }
        if (signal?.aborted) {
            reject(new DOMException('Aborted', 'AbortError'));
            return;
        }

        const workerSource = `
            self.onmessage = async (event) => {
                const { code, stdin } = event.data;
                const logs = [];
                const errs = [];
                const formatVal = (val) => {
                    if (typeof val === 'string') return val;
                    try { return JSON.stringify(val); } catch { return String(val); }
                };
                const console = {
                    log: (...args) => logs.push(args.map(formatVal).join(' ')),
                    info: (...args) => logs.push(args.map(formatVal).join(' ')),
                    warn: (...args) => errs.push(args.map(formatVal).join(' ')),
                    error: (...args) => errs.push(args.map(formatVal).join(' ')),
                };
                const stdinLines = String(stdin || '').split(/\\r?\\n/);
                let stdinIndex = 0;
                const readline = () => (stdinIndex < stdinLines.length ? stdinLines[stdinIndex++] : '');
                try {
                    const fn = new Function('console', 'stdin', 'readline', '"use strict";\\n' + code);
                    const result = await fn(console, String(stdin || ''), readline);
                    if (result !== undefined && logs.length === 0) {
                        logs.push(formatVal(result));
                    }
                    self.postMessage({ ok: true, stdout: logs.join('\\n'), stderr: errs.join('\\n') });
                } catch (err) {
                    self.postMessage({
                        ok: false,
                        stdout: logs.join('\\n'),
                        stderr: errs.join('\\n'),
                        error: err && err.stack ? err.stack : String(err),
                    });
                }
            };
        `;

        const blob = new Blob([workerSource], { type: 'application/javascript' });
        const workerUrl = URL.createObjectURL(blob);
        const worker = new Worker(workerUrl);

        let settled = false;
        const cleanup = () => {
            clearTimeout(hardTimer);
            signal?.removeEventListener('abort', onAbort);
            worker.terminate();
            URL.revokeObjectURL(workerUrl);
        };

        const onAbort = () => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(new DOMException('Aborted', 'AbortError'));
        };

        const hardTimer = setTimeout(() => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve('[error] Local JavaScript sandbox timed out after 5 seconds.');
        }, 5000);

        signal?.addEventListener('abort', onAbort, { once: true });

        worker.onmessage = (event) => {
            if (settled) return;
            settled = true;
            cleanup();
            const { ok, stdout, stderr, error } = event.data || {};
            const parts = [];
            if (stdout) parts.push(stdout);
            if (stderr) parts.push(`[warn] Stderr:\n${stderr}`);
            if (!ok && error) parts.push(`[error] Runtime Error:\n${error}`);
            const body = parts.length ? parts.join('\n') : '(No output)';
            resolve(`${body}\n\n[local JS sandbox]`);
        };

        worker.onerror = (err) => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve(`[error] Runtime Error:\n${err.message || 'Execution failed'}`);
        };

        worker.postMessage({ code, stdin });
    });
}

async function postWandbox(compiler, code, stdin, signal) {
    const res = await fetch(WANDBOX_URL, {
        signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            code,
            compiler,
            options: '',
            stdin,
        }),
    });
    return res;
}

export async function executeCode({ languageId, code, stdin = '', signal }) {
    const lang = getLanguageById(languageId);
    const activeCompiler = resolvedCompilers.get(lang.id) || lang.compiler;

    const tryJsFallback = async (reason) => {
        if (lang.id !== 'javascript') return null;
        try {
            return await runJavaScriptInSandbox(code, stdin, signal);
        } catch (sandboxErr) {
            if (signal?.aborted) throw sandboxErr;
            return reason;
        }
    };

    try {
        let res = await postWandbox(activeCompiler, code, stdin, signal);

        // Handle HTTP 429 rate-limit: use JS sandbox or retry once after brief backoff
        if (res.status === 429) {
            const jsOut = await tryJsFallback();
            if (jsOut) return jsOut;
            await waitWithAbort(1200, signal);
            res = await postWandbox(activeCompiler, code, stdin, signal);
            if (res.status === 429) {
                return '[warn] Remote compiler rate limit reached (HTTP 429). Wait a few seconds and click Run again.';
            }
        }

        // Handle Unknown compiler or broken container image by refreshing Wandbox compiler list once
        let needsDiscovery = false;
        let payload = null;
        let rawErrorText = '';

        if (!res.ok) {
            rawErrorText = await res.text().catch(() => '');
            if (res.status === 500 || res.status === 400) {
                if (/unknown compiler/i.test(rawErrorText)) {
                    needsDiscovery = true;
                }
            }
        } else {
            payload = await res.json();
            if (typeof payload?.program_error === 'string' && /catatonit|failed to exec pid1/i.test(payload.program_error)) {
                needsDiscovery = true;
            }
        }

        if (needsDiscovery) {
            const listRes = await fetch(WANDBOX_LIST_URL, { signal });
            if (listRes.ok) {
                const list = await listRes.json();
                const discovered = pickLiveCompiler(list, lang, new Set([activeCompiler]));
                if (discovered) {
                    resolvedCompilers.set(lang.id, discovered);
                    res = await postWandbox(discovered, code, stdin, signal);
                    if (res.ok) {
                        payload = await res.json();
                    } else {
                        rawErrorText = await res.text().catch(() => '');
                        payload = null;
                    }
                }
            }
        }

        if (!res.ok) {
            const jsOut = await tryJsFallback();
            if (jsOut) return jsOut;
            const detail = rawErrorText.trim().slice(0, 140);
            throw new Error(detail ? `Compiler returned HTTP ${res.status}: ${detail}` : `Compiler returned HTTP ${res.status}`);
        }

        return formatWandboxOutput(payload);
    } catch (err) {
        if (signal?.aborted) throw err;
        const jsOut = await tryJsFallback();
        if (jsOut) return jsOut;
        throw err;
    }
}
