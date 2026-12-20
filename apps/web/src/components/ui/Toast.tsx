import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export type ToastItem = {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
};

type Listener = (items: ToastItem[]) => void;

let queue: ToastItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener([...queue]);
}

function dismissToast(id: string) {
  queue = queue.filter((item) => item.id !== id);
  emit();
}

function pushToast(item: Omit<ToastItem, 'id'>) {
  const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const duration = item.duration ?? (item.type === 'error' ? 5000 : 3200);
  queue = [...queue.slice(-4), { ...item, id, duration }];
  emit();
  if (duration > 0) {
    window.setTimeout(() => dismissToast(id), duration);
  }
  return id;
}

export const toast = {
  success: (title: string, description?: string) => pushToast({ type: 'success', title, description }),
  error: (title: string, description?: string) => pushToast({ type: 'error', title, description }),
  warning: (title: string, description?: string) => pushToast({ type: 'warning', title, description }),
  info: (title: string, description?: string) => pushToast({ type: 'info', title, description }),
  dismiss: dismissToast,
};

const ICON_MAP = {
  success: { icon: CheckCircle2, bg: 'var(--success-soft)', fg: 'var(--success)' },
  error: { icon: AlertCircle, bg: 'var(--danger-soft)', fg: 'var(--danger)' },
  warning: { icon: AlertTriangle, bg: 'var(--warning-soft)', fg: 'var(--warning)' },
  info: { icon: Info, bg: 'var(--info-soft)', fg: 'var(--info)' },
};

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>(queue);

  useEffect(() => {
    listeners.add(setItems);
    return () => {
      listeners.delete(setItems);
    };
  }, []);

  if (!items.length) return null;

  return (
    <div
      className="fixed bottom-12 right-4 z-[80] flex flex-col gap-2 w-[min(360px,calc(100vw-2rem))] pointer-events-none print:hidden"
      aria-live="polite"
      aria-atomic="false"
    >
      {items.map((item) => {
        const meta = ICON_MAP[item.type];
        const Icon = meta.icon;
        return (
          <div
            key={item.id}
            role={item.type === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto ui-toast-in rounded-xl border px-3.5 py-3 flex items-start gap-2.5"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <span
              className="h-6 w-6 rounded-lg inline-flex items-center justify-center shrink-0 mt-0.5"
              style={{ background: meta.bg, color: meta.fg }}
            >
              <Icon className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                {item.title}
              </p>
              {item.description && (
                <p className="text-xs mt-0.5 leading-snug" style={{ color: 'var(--muted)' }}>
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label="Dismiss notification"
              className="p-0.5 rounded hover:bg-[var(--surface-muted)] shrink-0"
              style={{ color: 'var(--muted)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

