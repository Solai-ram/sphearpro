import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  closeOnBackdrop?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnBackdrop = true,
  className,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 ui-fade-in"
      style={{ background: 'var(--backdrop)' }}
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'w-full rounded-2xl border overflow-hidden ui-scale-in flex flex-col max-h-[90vh]',
          SIZE_CLASSES[size],
          className,
        )}
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {(title || description) && (
          <div
            className="flex items-start justify-between gap-3 px-5 py-4 border-b"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="min-w-0">
              {title && (
                <h2 className="text-base font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                  {title}
                </h2>
              )}
              {description && (
                <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="p-1.5 -mr-1.5 -mt-1 rounded-lg transition-colors hover:bg-[var(--surface-muted)]"
              style={{ color: 'var(--muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="p-5 overflow-y-auto flex-1">{children}</div>

        {footer && (
          <div
            className="px-5 py-3.5 border-t flex flex-wrap items-center justify-end gap-2"
            style={{ borderColor: 'var(--border)', background: 'var(--surface-muted)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

