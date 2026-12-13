import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, CheckCheck, CalendarClock, FileText, IndianRupee, UserCheck, ClipboardList } from 'lucide-react';
import { fetchApi } from '../lib/api';
import { useAuth } from '../auth/AuthContext';

export type AppNotification = {
  id: string;
  category: 'ASSIGNED' | 'SLOT_PENDING' | 'SOAP_PENDING' | 'OP_QUEUE' | 'BILLING' | 'LEAVE';
  title: string;
  message: string;
  href: string;
  severity: 'info' | 'warning' | 'urgent';
  createdAt: string;
};

const CATEGORY_ICON: Record<AppNotification['category'], typeof Bell> = {
  ASSIGNED: UserCheck,
  SLOT_PENDING: CalendarClock,
  SOAP_PENDING: FileText,
  OP_QUEUE: ClipboardList,
  BILLING: IndianRupee,
  LEAVE: CalendarClock,
};

const SEVERITY_STYLE: Record<AppNotification['severity'], string> = {
  info: 'bg-blue-50 text-blue-600',
  warning: 'bg-amber-50 text-amber-600',
  urgent: 'bg-red-50 text-red-600',
};

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);

  const enabledKey = `hislite_notif_enabled_${user?.id || 'anon'}`;
  const readKey = `hislite_notif_read_${user?.id || 'anon'}`;

  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(enabledKey);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(readKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);

  const loadNotifications = async () => {
    if (!user || !enabled) return;
    try {
      const res = await fetchApi<{ items: AppNotification[] }>('/dashboard/notifications');
      setItems(res.items || []);
    } catch {
      /* silent poll failure */
    }
  };

  useEffect(() => {
    if (!enabled) {
      setItems([]);
      return;
    }
    loadNotifications();
    const timer = setInterval(loadNotifications, 45000);
    return () => clearInterval(timer);
  }, [enabled, user?.id]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const toggleEnabled = () => {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(enabledKey, String(next));
    } catch {
      /* ignore */
    }
  };

  const markRead = (ids: string[]) => {
    setReadIds((prev) => {
      const merged = Array.from(new Set([...prev, ...ids])).slice(-200);
      try {
        localStorage.setItem(readKey, JSON.stringify(merged));
      } catch {
        /* ignore */
      }
      return merged;
    });
  };

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = useMemo(
    () => (enabled ? items.filter((it) => !readSet.has(it.id)).length : 0),
    [enabled, items, readSet],
  );

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open && enabled) loadNotifications();
        }}
        className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
        aria-label="Notifications"
        title={enabled ? 'Notifications' : 'Notifications muted'}
      >
        {enabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4 text-gray-400" />}
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)] rounded-xl border border-gray-200 bg-white shadow-xl z-50 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-gray-100 flex items-center justify-between gap-2 bg-gray-50/70">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-gray-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-semibold">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {enabled && unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markRead(items.map((i) => i.id))}
                  className="text-[11px] font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark read
                </button>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={toggleEnabled}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  enabled ? 'bg-blue-600' : 'bg-gray-300'
                }`}
                title={enabled ? 'Disable notifications' : 'Enable notifications'}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    enabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {!enabled ? (
            <div className="p-6 text-center text-xs text-gray-500 space-y-1">
              <BellOff className="w-6 h-6 mx-auto text-gray-300" />
              <p className="font-medium text-gray-700">Notifications are turned off</p>
              <p>Toggle the switch above to receive live clinic &amp; patient alerts.</p>
            </div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-xs text-gray-500 space-y-1">
              <Bell className="w-6 h-6 mx-auto text-gray-300" />
              <p className="font-medium text-gray-700">You&apos;re all caught up</p>
              <p>No pending alerts right now.</p>
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto divide-y divide-gray-100">
              {items.map((item) => {
                const Icon = CATEGORY_ICON[item.category] || Bell;
                const isUnread = !readSet.has(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        markRead([item.id]);
                        setOpen(false);
                        navigate(item.href);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 hover:bg-blue-50/50 transition-colors flex items-start gap-2.5 ${
                        isUnread ? 'bg-blue-50/30' : ''
                      }`}
                    >
                      <span className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${SEVERITY_STYLE[item.severity]}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`text-xs font-semibold truncate ${isUnread ? 'text-gray-900' : 'text-gray-700'}`}>
                            {item.title}
                          </p>
                          {isUnread && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                        </div>
                        <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">{item.message}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

