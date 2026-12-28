import { useState, useCallback, useMemo, useRef, useEffect, createContext, useContext } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);

const TOAST_VARIANTS = {
  success: {
    className: 'vx-toast-success',
    Icon: CheckCircle2,
    role: 'status',
  },
  error: {
    className: 'vx-toast-error',
    Icon: AlertCircle,
    role: 'alert',
  },
  info: {
    className: 'vx-toast-info',
    Icon: Info,
    role: 'status',
  },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const idCounterRef = useRef(0);
  const timersRef = useRef(new Map());

  const clearTimers = useCallback((id) => {
    const pair = timersRef.current.get(id);
    if (pair) {
      clearTimeout(pair.leave);
      clearTimeout(pair.remove);
      timersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback((id) => {
    clearTimers(id);
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))
    );
    const removeTimer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      timersRef.current.delete(id);
    }, 180);
    timersRef.current.set(id, { leave: null, remove: removeTimer });
  }, [clearTimers]);

  const addToast = useCallback((message, type = 'info', duration = 3400) => {
    idCounterRef.current += 1;
    const id = `${Date.now()}-${idCounterRef.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type, leaving: false }]);

    const leaveTimer = setTimeout(() => {
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))
      );
    }, Math.max(400, duration - 180));

    const removeTimer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      timersRef.current.delete(id);
    }, duration);

    timersRef.current.set(id, { leave: leaveTimer, remove: removeTimer });
    return id;
  }, []);

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      activeTimers.forEach((pair) => {
        clearTimeout(pair.leave);
        clearTimeout(pair.remove);
      });
      activeTimers.clear();
    };
  }, []);

  const toast = useMemo(() => ({
    success: (msg, duration) => addToast(msg, 'success', duration),
    error: (msg, duration) => addToast(msg, 'error', duration),
    info: (msg, duration) => addToast(msg, 'info', duration),
    dismiss: dismissToast,
  }), [addToast, dismissToast]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="vx-toast-stack"
        aria-live="polite"
        aria-relevant="additions removals"
      >
        {toasts.map((t) => {
          const variant = TOAST_VARIANTS[t.type] || TOAST_VARIANTS.info;
          const IconComponent = variant.Icon;
          return (
            <div
              key={t.id}
              role={variant.role}
              className={`vx-toast-pill ${variant.className}${t.leaving ? ' is-leaving' : ''}`}
            >
              <span className="vx-toast-accent" aria-hidden="true" />
              <IconComponent className="vx-toast-icon" size={16} aria-hidden="true" />
              <span className="vx-toast-msg">{t.message}</span>
              <button
                type="button"
                className="vx-toast-close"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
      <style>{`
        .vx-toast-stack {
          position: fixed;
          top: 18px;
          right: 18px;
          z-index: 9999;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 10px;
          max-width: min(390px, calc(100vw - 28px));
          pointer-events: none;
        }
        .vx-toast-pill {
          position: relative;
          overflow: hidden;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 11px 12px 11px 16px;
          border-radius: 10px;
          background: #0A0A0C;
          border: 1.5px solid #0A0A0C;
          box-shadow: 4px 4px 0 rgba(10, 10, 12, 0.24), 0 10px 24px rgba(10, 10, 12, 0.22);
          color: #FAF4EC;
          font: 600 13.5px/1.35 var(--font-sans, sans-serif);
          letter-spacing: -0.01em;
          pointer-events: auto;
          animation: vx-toast-enter 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .vx-toast-pill.is-leaving {
          animation: vx-toast-exit 0.18s ease forwards;
        }
        .vx-toast-accent {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 4px;
          background: #FAF4EC;
        }
        .vx-toast-success .vx-toast-accent { background: #34D399; }
        .vx-toast-success .vx-toast-icon { color: #34D399; }
        .vx-toast-error .vx-toast-accent { background: #F23B13; }
        .vx-toast-error .vx-toast-icon { color: #F23B13; }
        .vx-toast-info .vx-toast-accent { background: #FAF4EC; }
        .vx-toast-info .vx-toast-icon { color: #FAF4EC; }
        .vx-toast-icon { flex-shrink: 0; }
        .vx-toast-msg {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        .vx-toast-close {
          margin-left: 4px;
          width: 26px;
          height: 26px;
          border-radius: 6px;
          border: 0;
          background: transparent;
          color: #BDB7AE;
          display: inline-grid;
          place-items: center;
          flex-shrink: 0;
          cursor: pointer;
          transition: background-color 0.15s ease, color 0.15s ease;
        }
        .vx-toast-close:hover {
          background: rgba(250, 244, 236, 0.14);
          color: #FAF4EC;
        }
        .vx-toast-close:focus-visible {
          outline: 2px solid #FAF4EC;
          outline-offset: 2px;
        }
        @keyframes vx-toast-enter {
          from { opacity: 0; transform: translateY(-6px) translateX(12px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) translateX(0) scale(1); }
        }
        @keyframes vx-toast-exit {
          from { opacity: 1; transform: translateX(0) scale(1); }
          to { opacity: 0; transform: translateX(14px) scale(0.97); }
        }
        @media (prefers-reduced-motion: reduce) {
          .vx-toast-pill, .vx-toast-pill.is-leaving {
            animation: none;
          }
          .vx-toast-close {
            transition: none;
          }
        }
      `}</style>
    </ToastContext.Provider>
  );
};
