import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useI18n } from '../../i18n';

const ToastContext = createContext(null);
let nextId = 1;

const TONE = {
  info: 'border-line',
  success: 'border-success/60',
  error: 'border-danger/60',
};

const ToastItem = ({ toast, onDismiss }) => {
  const { t } = useI18n();
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, onDismiss]);

  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto flex items-center gap-4 rounded-lg border bg-surface px-4 py-2.5 shadow-sm animate-[fade_150ms_ease-out] ${TONE[toast.tone] || TONE.info}`}
    >
      <span className="min-w-0 flex-1">{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action.onClick();
            onDismiss(toast.id);
          }}
          className="font-medium text-accent hover:underline"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={() => onDismiss(toast.id)}
        className="text-muted hover:text-fg"
      >
        ×
      </button>
    </div>
  );
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const onCloseRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
    const onClose = onCloseRef.current.get(id);
    if (onClose) {
      onCloseRef.current.delete(id);
      onClose();
    }
  }, []);

  const show = useCallback((message, options = {}) => {
    const id = nextId++;
    const toast = {
      id,
      message,
      tone: options.tone || 'info',
      action: options.action,
      duration: options.duration ?? (options.tone === 'error' ? 6000 : 4000),
    };
    if (options.onClose) onCloseRef.current.set(id, options.onClose);
    setToasts((prev) => [...prev.slice(-3), toast]);
    return id;
  }, []);

  const api = useMemo(
    () => ({
      show,
      dismiss,
      success: (message, options) => show(message, { ...options, tone: 'success' }),
      error: (message, options) => show(message, { ...options, tone: 'error' }),
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}
