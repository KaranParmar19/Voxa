import { useState, useCallback, createContext, useContext } from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

const ToastContext = createContext(null);

export const useToast = () => useContext(ToastContext);

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const addToast = useCallback((message, type = 'info', duration = 3000) => {
        const id = Date.now();
        setToasts(prev => [...prev, { id, message, type }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, duration);
    }, []);

    const toast = {
        success: (msg) => addToast(msg, 'success'),
        error: (msg) => addToast(msg, 'error'),
        info: (msg) => addToast(msg, 'info'),
    };

    const toastConfig = {
        success: {
            color: 'var(--color-ok)',
            border: 'var(--color-ok)',
            Icon: CheckCircle2,
        },
        error: {
            color: 'var(--color-bad)',
            border: 'var(--color-bad)',
            Icon: AlertCircle,
        },
        info: {
            color: 'var(--color-accent)',
            border: 'var(--color-rule-2)',
            Icon: Info,
        },
    };

    return (
        <ToastContext.Provider value={toast}>
            {children}
            {/* Toast container: top-right, stacked */}
            <div style={{
                position: 'fixed', top: '16px', right: '16px', zIndex: 9999,
                display: 'flex', flexDirection: 'column', gap: '8px',
                pointerEvents: 'none',
            }}>
                {toasts.map(t => {
                    const c = toastConfig[t.type] || toastConfig.info;
                    const IconComponent = c.Icon;
                    return (
                        <div key={t.id} style={{
                            padding: '10px 16px',
                            borderRadius: 'var(--radius-pill)',
                            backgroundColor: 'var(--color-paper-2)',
                            border: `1px solid ${c.border}`,
                            color: 'var(--color-ink)',
                            fontSize: '13px',
                            fontWeight: 500,
                            fontFamily: 'var(--font-body)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            animation: 'toast-in var(--dur-short) var(--ease-out)',
                            pointerEvents: 'auto',
                        }}>
                            <IconComponent size={16} color={c.color} aria-hidden="true" />
                            <span>{t.message}</span>
                        </div>
                    );
                })}
            </div>
            <style>{`
                @keyframes toast-in {
                    from { opacity: 0; transform: translateX(12px); }
                    to { opacity: 1; transform: translateX(0); }
                }
            `}</style>
        </ToastContext.Provider>
    );
};
