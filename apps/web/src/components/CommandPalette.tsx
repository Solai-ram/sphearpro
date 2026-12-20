import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CornerDownLeft,
  Loader2,
  Moon,
  Search,
  Sun,
  User,
  Zap,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { navForUser } from '../auth/rbac';
import { useTheme } from '../theme/ThemeProvider';
import { patientsApi, type PatientSearchHit } from '../services/patients';

type PaletteEntry = {
  id: string;
  group: 'Patients' | 'Quick actions' | 'Navigation';
  title: string;
  subtitle?: string;
  keywords?: string;
  action: () => void;
};

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [patients, setPatients] = useState<PatientSearchHit[]>([]);
  const [searchingPatients, setSearchingPatients] = useState(false);

  const canSearchPatients = useMemo(() => {
    const roles = user?.roles || [];
    const staffType = user?.staffType || '';
    return (
      roles.includes('ADMIN') ||
      roles.includes('DOCTOR') ||
      roles.includes('RECEPTIONIST') ||
      roles.includes('BILLING') ||
      ['ADMIN', 'DOCTOR', 'THERAPIST', 'RECEPTIONIST', 'BILLING'].includes(staffType)
    );
  }, [user]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setPatients([]);
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !canSearchPatients) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setPatients([]);
      setSearchingPatients(false);
      return;
    }
    let cancelled = false;
    setSearchingPatients(true);
    const timer = window.setTimeout(() => {
      patientsApi
        .search(trimmed, 8)
        .then((hits) => {
          if (!cancelled) setPatients(hits || []);
        })
        .catch(() => {
          if (!cancelled) setPatients([]);
        })
        .finally(() => {
          if (!cancelled) setSearchingPatients(false);
        });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, canSearchPatients]);

  const navEntries = useMemo<PaletteEntry[]>(() => {
    if (!user) return [];
    const items = navForUser(user.roles, user.staffType, user.permissions);
    const entries: PaletteEntry[] = [];
    for (const item of items) {
      if (item.children?.length) {
        for (const child of item.children) {
          entries.push({
            id: `nav:${child.href}`,
            group: 'Navigation',
            title: child.name,
            subtitle: item.name,
            keywords: `${item.name} ${child.name} ${child.href}`,
            action: () => {
              onClose();
              navigate(child.href);
            },
          });
        }
      } else {
        entries.push({
          id: `nav:${item.href}`,
          group: 'Navigation',
          title: item.name,
          subtitle: 'Module',
          keywords: `${item.name} ${item.href}`,
          action: () => {
            onClose();
            navigate(item.href);
          },
        });
      }
    }
    return entries;
  }, [user, navigate, onClose]);

  const quickActions = useMemo<PaletteEntry[]>(() => {
    const list: PaletteEntry[] = [
      {
        id: 'act:theme',
        group: 'Quick actions',
        title: theme === 'midnight' ? 'Switch to Light Mode (Clinical Blue)' : 'Switch to Dark Mode (Midnight)',
        subtitle: 'Appearance',
        keywords: 'theme dark light midnight clinical mode appearance',
        action: () => {
          setTheme(theme === 'midnight' ? 'clinical-blue' : 'midnight');
          onClose();
        },
      },
      {
        id: 'act:password',
        group: 'Quick actions',
        title: 'Change password',
        subtitle: 'Security',
        keywords: 'password security account',
        action: () => {
          onClose();
          navigate('/change-password');
        },
      },
    ];
    return list;
  }, [theme, setTheme, navigate, onClose]);

  const visibleEntries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const patientEntries: PaletteEntry[] = patients.map((p) => ({
      id: `pt:${p.id}`,
      group: 'Patients',
      title: p.name,
      subtitle: [p.patientNumber, p.phone].filter(Boolean).join(' · '),
      keywords: `${p.name} ${p.patientNumber} ${p.phone || ''}`,
      action: () => {
        onClose();
        navigate(`/patients/${p.id}`);
      },
    }));

    const filterList = (list: PaletteEntry[]) =>
      !q
        ? list
        : list.filter(
            (e) =>
              e.title.toLowerCase().includes(q) ||
              (e.subtitle || '').toLowerCase().includes(q) ||
              (e.keywords || '').toLowerCase().includes(q),
          );

    const matchedNav = filterList(navEntries).slice(0, q ? 12 : 10);
    const matchedQuick = filterList(quickActions);

    return [...patientEntries, ...matchedQuick, ...matchedNav];
  }, [query, patients, navEntries, quickActions, navigate, onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, patients.length]);

  if (!open) return null;

  const groups: PaletteEntry['group'][] = ['Patients', 'Quick actions', 'Navigation'];
  let runningIdx = 0;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[10vh] px-4 ui-fade-in print:hidden"
      style={{ background: 'var(--backdrop)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-xl rounded-2xl border overflow-hidden ui-scale-in"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          {searchingPatients ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: 'var(--primary)' }} />
          ) : (
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              canSearchPatients
                ? 'Search patients, screens, or actions…'
                : 'Jump to any screen or action…'
            }
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--text)' }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, visibleEntries.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => Math.max(prev - 1, 0));
              } else if (e.key === 'Enter' && visibleEntries[activeIndex]) {
                e.preventDefault();
                visibleEntries[activeIndex].action();
              }
            }}
          />
          <kbd
            className="px-1.5 py-0.5 text-[10px] font-mono rounded border shrink-0"
            style={{
              background: 'var(--surface-muted)',
              borderColor: 'var(--border)',
              color: 'var(--muted)',
            }}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-2">
          {visibleEntries.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
              {searchingPatients
                ? 'Searching clinic records…'
                : `No matches for “${query}”.`}
            </div>
          ) : (
            groups.map((group) => {
              const items = visibleEntries.filter((e) => e.group === group);
              if (!items.length) return null;
              return (
                <div key={group}>
                  <p
                    className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--muted)' }}
                  >
                    {group}
                  </p>
                  <div className="space-y-0.5">
                    {items.map((entry) => {
                      const idx = runningIdx++;
                      const active = idx === activeIndex;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={entry.action}
                          className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left transition-colors"
                          style={{
                            background: active ? 'var(--primary-soft)' : 'transparent',
                            color: active ? 'var(--primary-text)' : 'var(--text)',
                          }}
                        >
                          <span
                            className="h-7 w-7 rounded-lg inline-flex items-center justify-center shrink-0"
                            style={{
                              background: active ? 'var(--surface)' : 'var(--surface-muted)',
                              color: active ? 'var(--primary)' : 'var(--muted)',
                            }}
                          >
                            {entry.group === 'Patients' ? (
                              <User className="w-3.5 h-3.5" />
                            ) : entry.id === 'act:theme' ? (
                              theme === 'midnight' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />
                            ) : entry.group === 'Quick actions' ? (
                              <Zap className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowRight className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium truncate">{entry.title}</p>
                            {entry.subtitle && (
                              <p
                                className="text-[11px] truncate"
                                style={{ color: active ? 'var(--primary-text)' : 'var(--muted)', opacity: active ? 0.85 : 1 }}
                              >
                                {entry.subtitle}
                              </p>
                            )}
                          </div>
                          {active && <CornerDownLeft className="w-3.5 h-3.5 shrink-0 opacity-70" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div
          className="px-4 py-2 border-t flex items-center justify-between text-[11px]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface-muted)', color: 'var(--muted)' }}
        >
          <span>Use ↑ ↓ to navigate · Enter to open</span>
          <span>⌘K / Ctrl+K anytime</span>
        </div>
      </div>
    </div>
  );
}

