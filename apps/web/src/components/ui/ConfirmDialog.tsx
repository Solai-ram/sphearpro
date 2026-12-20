import type { ReactNode } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Modal } from './Modal';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'danger';
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={loading ? () => undefined : onClose}
      size="sm"
      closeOnBackdrop={!loading}
      footer={
        <>
          <button
            type="button"
            className="btn-secondary text-sm"
            disabled={loading}
            onClick={onClose}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={variant === 'danger' ? 'btn-danger text-sm' : 'btn-primary text-sm'}
            disabled={loading}
            onClick={onConfirm}
          >
            {loading && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className="h-9 w-9 rounded-xl inline-flex items-center justify-center shrink-0"
          style={{
            background: variant === 'danger' ? 'var(--danger-soft)' : 'var(--primary-soft)',
            color: variant === 'danger' ? 'var(--danger)' : 'var(--primary)',
          }}
        >
          <AlertTriangle className="w-4 h-4" />
        </div>
        <div className="min-w-0 pt-0.5">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
            {title}
          </h3>
          {description && (
            <div className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
              {description}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

