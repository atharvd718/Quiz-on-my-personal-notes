import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-3 left-3 sm:left-auto sm:right-6 sm:w-96 z-50 flex flex-col gap-2 pointer-events-none safe-area-bottom"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-lg border hard-shadow text-sm transition-all ${
            toast.type === 'success'
              ? 'bg-[var(--status-success-bg)] border-[var(--status-success)] text-[var(--text-primary)]'
              : toast.type === 'error'
              ? 'bg-[var(--status-danger-bg)] border-[var(--status-danger)] text-[var(--text-primary)]'
              : 'bg-[var(--bg-elevated)] border-[var(--border-strong)] text-[var(--text-primary)]'
          }`}
        >
          {toast.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
          )}
          {toast.type === 'error' && (
            <AlertCircle className="w-4 h-4 text-[var(--status-danger)] shrink-0 mt-0.5" />
          )}
          {toast.type === 'info' && (
            <Info className="w-4 h-4 text-[var(--accent-secondary)] shrink-0 mt-0.5" />
          )}
          <span className="flex-1 font-medium">{toast.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 rounded touch-press"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
