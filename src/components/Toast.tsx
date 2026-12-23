import { X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { ToastState } from '../types/note';

export interface ToastProps {
  toast: ToastState | null;
  onDismiss: () => void;
  onUndo: () => void;
}

export function Toast({ toast, onDismiss, onUndo }: ToastProps) {
  const { t } = useI18n();
  if (!toast) {
    return null;
  }

  return (
    <div
      className="toast-banner"
      data-testid="toast-banner"
      role="status"
      aria-live="polite"
    >
      <span className="toast-message">{toast.message}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexShrink: 0 }}>
        {toast.undoLabel ? (
          <button
            type="button"
            className="btn btn-accent btn-sm"
            data-testid="toast-undo-btn"
            onClick={onUndo}
          >
            {toast.undoLabel}
          </button>
        ) : null}
        <button
          type="button"
          className="icon-btn"
          aria-label={t.dismissNotification}
          onClick={onDismiss}
          style={{
            backgroundColor: 'transparent',
            color: 'var(--color-on-primary)',
            borderColor: 'currentColor',
          }}
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
