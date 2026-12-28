export const PREFS_KEY = 'voxa:studio-prefs';
export const PREFS_CHANGED_EVENT = 'voxa:prefs-changed';

export const DEFAULT_PREFS = Object.freeze({
    canvasStyle: 'plain',
    defaultView: 'whiteboard',
    editorFontSize: 14,
    editorLanguage: 'javascript',
    muteOnJoin: false,
    soundCues: true,
    reducedMotion: false,
});

const sanitizePrefs = (raw) => {
    const source = raw && typeof raw === 'object' ? raw : {};
    const merged = { ...DEFAULT_PREFS, ...source };

    const fontSize = Number(merged.editorFontSize);
    return {
        ...merged,
        canvasStyle: typeof merged.canvasStyle === 'string' && merged.canvasStyle.trim()
            ? merged.canvasStyle
            : DEFAULT_PREFS.canvasStyle,
        defaultView: typeof merged.defaultView === 'string' && merged.defaultView.trim()
            ? merged.defaultView
            : DEFAULT_PREFS.defaultView,
        editorFontSize: Number.isFinite(fontSize)
            ? Math.min(28, Math.max(10, Math.round(fontSize)))
            : DEFAULT_PREFS.editorFontSize,
        editorLanguage: typeof merged.editorLanguage === 'string' && merged.editorLanguage.trim()
            ? merged.editorLanguage
            : DEFAULT_PREFS.editorLanguage,
        muteOnJoin: Boolean(merged.muteOnJoin),
        soundCues: Boolean(merged.soundCues),
        reducedMotion: Boolean(merged.reducedMotion),
    };
};

const emitPrefsChanged = (prefs) => {
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
        return;
    }
    window.dispatchEvent(new CustomEvent(PREFS_CHANGED_EVENT, { detail: prefs }));
};

export const loadPrefs = () => {
    if (typeof window === 'undefined' || !window.localStorage) {
        return { ...DEFAULT_PREFS };
    }
    try {
        const stored = window.localStorage.getItem(PREFS_KEY);
        if (!stored) return { ...DEFAULT_PREFS };
        const parsed = JSON.parse(stored);
        return sanitizePrefs(parsed);
    } catch {
        return { ...DEFAULT_PREFS };
    }
};

export const savePrefs = (partial = {}) => {
    const next = sanitizePrefs({
        ...loadPrefs(),
        ...(partial && typeof partial === 'object' ? partial : {}),
    });
    if (typeof window !== 'undefined' && window.localStorage) {
        try {
            window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
        } catch {
            // Ignore storage quota / private-mode write errors
        }
    }
    emitPrefsChanged(next);
    return next;
};

export const resetPrefs = () => {
    const defaults = { ...DEFAULT_PREFS };
    if (typeof window !== 'undefined' && window.localStorage) {
        try {
            window.localStorage.removeItem(PREFS_KEY);
        } catch {
            // Ignore storage errors
        }
    }
    emitPrefsChanged(defaults);
    return defaults;
};

export const subscribePrefs = (listener) => {
    if (typeof window === 'undefined' || typeof listener !== 'function') {
        return () => {};
    }

    const handleCustomEvent = (event) => {
        listener(event?.detail ? sanitizePrefs(event.detail) : loadPrefs());
    };

    const handleStorageEvent = (event) => {
        if (event.key === PREFS_KEY || event.key === null) {
            listener(loadPrefs());
        }
    };

    window.addEventListener(PREFS_CHANGED_EVENT, handleCustomEvent);
    window.addEventListener('storage', handleStorageEvent);

    return () => {
        window.removeEventListener(PREFS_CHANGED_EVENT, handleCustomEvent);
        window.removeEventListener('storage', handleStorageEvent);
    };
};
