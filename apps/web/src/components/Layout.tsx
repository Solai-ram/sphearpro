import { Outlet, NavLink, Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Menu,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  KeyRound,
  LayoutDashboard,
  Users,
  Pill,
  FileText,
  DollarSign,
  Package,
  FolderOpen,
  MessageSquare,
  Brain,
  BarChart2,
  Settings,
  Shield,
  RefreshCw,
  FlaskConical,
  Calendar,
  Clock,
  Fingerprint,
  Search,
  Moon,
  Sun,
  Check,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { fetchApi, setAccessToken } from '../lib/api';
import { canAccessPath, navForUser, primaryAppRole, type NavChild } from '../auth/rbac';
import { useSubscriptionAccess, isSubscriptionOpenPath, needsClinicSetup } from '../auth/SubscriptionAccess';
import { useTheme } from '../theme/ThemeProvider';
import { THEMES } from '../theme/themes';
import { SubscriptionBanner } from './SubscriptionBanner';
import { NotificationBell } from './NotificationBell';
import { CommandPalette } from './CommandPalette';
import { PRODUCT_NAME } from '../lib/product';
import { ProductLogo } from './ProductLogo';
import { SidebarPatientList } from './SidebarPatientList';

const icons = {
  dashboard: LayoutDashboard,
  patients: Users,
  appointments: Calendar,
  calendar: Calendar,
  day: Clock,
  therapy: Pill,
  lab: FlaskConical,
  billing: DollarSign,
  inventory: Package,
  documents: FolderOpen,
  attendance: Fingerprint,
  communication: MessageSquare,
  ai: Brain,
  reports: BarChart2,
  users: Users,
  roles: Shield,
  audit: FileText,
  settings: Settings,
};

function userInitials(name?: string | null) {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function hrefActive(href: string, pathname: string, search: string) {
  const [path, query] = href.split('?');
  if (pathname !== path) return false;
  if (!query) return true;
  return search.includes(query);
}

function sectionIsActive(item: { href: string; children?: readonly NavChild[] }, pathname: string, search: string) {
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true;
  return (item.children || []).some((child) => hrefActive(child.href, pathname, search));
}

function SidebarChildLinks({
  items,
  pathname,
  search,
  onNavigate,
  footer,
}: {
  items: readonly NavChild[];
  pathname: string;
  search: string;
  onNavigate?: () => void;
  footer?: ReactNode;
}) {
  return (
    <div className="ml-4 mt-1 mb-1.5 space-y-0.5 border-l border-white/10 pl-2">
      {items.map((child) => {
        const active = hrefActive(child.href, pathname, search);
        return (
          <NavLink
            key={child.href}
            to={child.href}
            title={child.name}
            onClick={onNavigate}
            className={`relative block px-2.5 py-1.5 rounded-md text-[12.5px] leading-5 transition-colors ${
              active
                ? 'nav-link-active font-medium'
                : 'text-white/65 hover:text-white hover:bg-white/10'
            }`}
          >
            {child.name}
          </NavLink>
        );
      })}
      {footer}
    </div>
  );
}

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [exitingSupport, setExitingSupport] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, refresh } = useAuth();
  const { theme, setTheme } = useTheme();
  const { isRestricted, hasFeature } = useSubscriptionAccess();

  const exitSupport = async () => {
    setExitingSupport(true);
    try {
      const res = await fetchApi<{ restored: boolean; accessToken?: string }>('/auth/exit-support', {
        method: 'POST',
      });
      if (res?.restored && res.accessToken) {
        setAccessToken(res.accessToken);
        await refresh();
        navigate('/admin/platform', { replace: true });
        return;
      }
    } catch {
      // Fallback to normal logout if return token is absent or expired
    } finally {
      setExitingSupport(false);
    }
    logout();
  };

  const roles = user?.roles || [];
  const filteredNav = useMemo(
    () =>
      navForUser(roles, user?.staffType, user?.permissions).filter((item) => {
        if (item.href === '/attendance' || item.href.startsWith('/admin/attendance')) {
          if (!user?.subscriptionAccess) return true;
          return hasFeature('STAFF_ATTENDANCE');
        }
        if (item.href === '/inventory') {
          if (!user?.subscriptionAccess) return true;
          return hasFeature('INVENTORY');
        }
        if (item.href === '/whatsapp/monitor' && user?.whatsappEnabled === false) {
          return false;
        }
        if (item.href === '/ai' && user?.aiEnabled === false) {
          return false;
        }
        return true;
      }),
    [roles, user?.staffType, user?.permissions, user?.subscriptionAccess, user?.whatsappEnabled, user?.aiEnabled, hasFeature],
  );

  // Derive clean topbar breadcrumb from current active route
  const breadcrumb = useMemo(() => {
    for (const item of filteredNav) {
      if (item.children?.length) {
        const activeChild = item.children.find((c) => hrefActive(c.href, location.pathname, location.search));
        if (activeChild) {
          return { parent: item.name, parentHref: item.href, current: activeChild.name };
        }
      }
      if (location.pathname === item.href || location.pathname.startsWith(`${item.href}/`)) {
        return { parent: null, parentHref: null, current: item.name };
      }
    }
    return { parent: null, parentHref: null, current: user?.clinic?.name || PRODUCT_NAME };
  }, [filteredNav, location.pathname, location.search, user?.clinic?.name]);

  useEffect(() => {
    setSidebarOpen(false);
    setProfileOpen(false);
    setOpenMenus((menus) => {
      const next = { ...menus };
      for (const item of filteredNav) {
        if ('children' in item && item.children && sectionIsActive(item, location.pathname, location.search)) {
          next[item.name] = true;
        }
      }
      return next;
    });
  }, [location.pathname, location.search]);

  useEffect(() => {
    document.title = PRODUCT_NAME;
  }, []);

  // Global ⌘K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close profile menu on outside click / Escape
  useEffect(() => {
    if (!profileOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [profileOpen]);

  if (user && !canAccessPath(location.pathname, user.roles, user.staffType, user.permissions)) {
    return <Navigate to="/dashboard" replace />;
  }

  // UX only — API SubscriptionGuard is the real control
  if (user && isRestricted && !isSubscriptionOpenPath(location.pathname)) {
    return <Navigate to="/subscription" replace />;
  }

  if (user && needsClinicSetup(user) && location.pathname !== '/setup' && !location.pathname.startsWith('/subscription')) {
    return <Navigate to="/setup" replace />;
  }

  const closeMobile = () => setSidebarOpen(false);
  const roleLabel = primaryAppRole(roles, user?.staffType) || 'USER';
  const initials = userInitials(user?.name);

  return (
    <div className="h-screen overflow-hidden" style={{ background: 'var(--app-bg)', color: 'var(--text)' }}>
      <aside
        className={`sidebar-panel print:hidden fixed inset-y-0 left-0 z-50 border-r border-white/10 shadow-xl transition-all duration-300 ${
          collapsed ? 'w-[68px]' : 'w-64'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex flex-col h-full">
          <div
            className={`flex items-center border-b border-white/10 px-3 ${
              collapsed ? 'h-auto min-h-16 flex-col justify-center gap-1.5 py-2.5' : 'h-16 justify-between gap-2'
            }`}
          >
            {!collapsed ? (
              <Link to="/" onClick={closeMobile} className="flex min-w-0 items-center">
                <ProductLogo surface="dark" />
              </Link>
            ) : (
              <Link to="/" onClick={closeMobile} className="flex items-center justify-center">
                <ProductLogo variant="mark" surface="dark" />
              </Link>
            )}
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-1.5 rounded-lg border border-white/10 bg-white/5 text-white/70 hover:bg-white/15 hover:text-white transition-colors"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {!collapsed && (
            <div className="px-3 pt-3 pb-1">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="w-full flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/65 hover:bg-white/[0.11] hover:text-white transition-colors"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Search className="w-3.5 h-3.5 text-white/50 shrink-0" />
                  <span className="truncate">Quick jump…</span>
                </span>
                <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-white/60">
                  ⌘K
                </kbd>
              </button>
            </div>
          )}

          <nav className="sidebar-scroll flex-1 overflow-y-auto py-2.5 pb-6 px-2.5 space-y-1" role="navigation" aria-label="Main navigation">
            {filteredNav.map((item) => {
              const Icon = icons[item.icon as keyof typeof icons];
              const children = 'children' in item ? item.children : undefined;
              const branchOpen = Boolean(children) && Boolean(openMenus[item.name]);
              const sectionActive = Boolean(children) && sectionIsActive(item, location.pathname, location.search);
              if (children) {
                return (
                  <div key={item.name}>
                    <button
                      type="button"
                      className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                        sectionActive || branchOpen
                          ? 'nav-link-active shadow-sm'
                          : 'text-white/75 hover:text-white hover:bg-white/[0.08]'
                      } ${collapsed ? 'justify-center px-2' : ''}`}
                      title={collapsed ? item.name : undefined}
                      aria-expanded={branchOpen}
                      onClick={() => {
                        if (collapsed) {
                          setCollapsed(false);
                          setOpenMenus((menus) => ({ ...menus, [item.name]: true }));
                          return;
                        }
                        setOpenMenus((menus) => ({ ...menus, [item.name]: !menus[item.name] }));
                      }}
                    >
                      {sectionActive && (
                        <span
                          className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full"
                          style={{ background: 'var(--primary)' }}
                        />
                      )}
                      <Icon className="w-[17px] h-[17px] flex-shrink-0" aria-hidden="true" />
                      {!collapsed && <span className="truncate flex-1 text-left">{item.name}</span>}
                      {!collapsed && (
                        <ChevronDown className={`w-3.5 h-3.5 shrink-0 opacity-65 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${branchOpen ? 'rotate-180' : ''}`} />
                      )}
                    </button>
                    <div className={`sidebar-accordion ${branchOpen && !collapsed ? 'is-open' : ''}`}>
                      <div className="sidebar-accordion-panel">
                        <SidebarChildLinks
                          items={children}
                          pathname={location.pathname}
                          search={location.search}
                          onNavigate={closeMobile}
                          footer={item.href === '/patients' ? <SidebarPatientList onNavigate={closeMobile} /> : undefined}
                        />
                      </div>
                    </div>
                  </div>
                );
              }
              return (
                <NavLink
                  key={item.name}
                  to={item.href}
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `relative flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                      isActive
                        ? 'nav-link-active shadow-sm'
                        : 'text-white/75 hover:text-white hover:bg-white/[0.08]'
                    } ${collapsed ? 'justify-center px-2' : ''}`
                  }
                  title={collapsed ? item.name : undefined}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full"
                          style={{ background: 'var(--primary)' }}
                        />
                      )}
                      <Icon className="w-[17px] h-[17px] flex-shrink-0" aria-hidden="true" />
                      {!collapsed && <span className="truncate">{item.name}</span>}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="p-2.5 border-t border-white/10">
            <div className={`flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.05] border border-white/10 ${collapsed ? 'justify-center p-1.5' : ''}`}>
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-white ring-2 ring-white/15"
                style={{ background: 'var(--primary)' }}
              >
                {initials}
              </div>
              {!collapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-white truncate">{user?.name || 'User'}</p>
                  <p className="text-[10px] text-white/55 truncate uppercase tracking-wider">{roleLabel}</p>
                </div>
              )}
              {!collapsed && (
                <button
                  onClick={logout}
                  className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Logout"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] lg:hidden ui-fade-in"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <div
        className={`min-w-0 print:pl-0 transition-[padding] duration-300 ease-in-out ${
          collapsed ? 'lg:pl-[68px]' : 'lg:pl-64'
        }`}
      >
        <SubscriptionBanner />
        {user?.isSystemSupport && (
          <div
            className="print:hidden border-b px-4 py-2 text-xs sm:text-sm"
            style={{
              background: 'var(--warning-soft)',
              borderColor: 'var(--warning)',
              color: 'var(--warning-text)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <span className="font-semibold">Support session</span>
                {user.clinic?.name ? (
                  <>
                    {' '}
                    for <span className="font-semibold">{user.clinic.name}</span>
                  </>
                ) : null}
                — full ADMIN access for clinic support.
              </p>
              <button
                type="button"
                onClick={exitSupport}
                disabled={exitingSupport}
                className="shrink-0 rounded-md px-3 py-1 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                style={{ background: 'var(--warning)' }}
              >
                {exitingSupport ? 'Returning…' : 'Exit support'}
              </button>
            </div>
          </div>
        )}

        <header className="topbar-panel print:hidden sticky top-0 z-30 border-b">
          <div className="flex items-center justify-between gap-3 h-14 px-3 sm:px-5">
            {/* Left: mobile menu + breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors hover:bg-[var(--surface-muted)]"
                style={{ color: 'var(--muted)' }}
                aria-label="Open sidebar"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-1.5 text-sm min-w-0">
                {breadcrumb.parent && (
                  <>
                    <Link
                      to={breadcrumb.parentHref || '/dashboard'}
                      className="hidden sm:inline truncate hover:underline text-[13px]"
                      style={{ color: 'var(--muted)' }}
                    >
                      {breadcrumb.parent}
                    </Link>
                    <ChevronRight className="hidden sm:inline w-3.5 h-3.5 shrink-0 opacity-50" style={{ color: 'var(--muted)' }} />
                  </>
                )}
                <span className="font-semibold text-[13.5px] truncate" style={{ color: 'var(--text)' }}>
                  {breadcrumb.current}
                </span>
              </div>
            </div>

            {/* Right: Cmd+K trigger, theme toggle, notifications, refresh, profile menu */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden md:inline-flex items-center gap-2 h-8 px-2.5 rounded-lg border text-xs transition-colors hover:border-[var(--primary)]"
                style={{
                  background: 'var(--surface-muted)',
                  borderColor: 'var(--border)',
                  color: 'var(--muted)',
                }}
                aria-label="Open quick search"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="pr-4">Search…</span>
                <kbd
                  className="px-1.5 py-0.5 text-[10px] font-mono rounded border leading-none"
                  style={{
                    background: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--muted)',
                  }}
                >
                  ⌘K
                </kbd>
              </button>
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors hover:bg-[var(--surface-muted)]"
                style={{ color: 'var(--muted)' }}
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setTheme(theme === 'midnight' ? 'clinical-blue' : 'midnight')}
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors hover:bg-[var(--surface-muted)]"
                style={{ color: 'var(--muted)' }}
                aria-label={theme === 'midnight' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'midnight' ? 'Light mode' : 'Dark mode'}
              >
                {theme === 'midnight' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <NotificationBell />

              <button
                type="button"
                onClick={() => {
                  setRefreshing(true);
                  window.location.reload();
                }}
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors hover:bg-[var(--surface-muted)]"
                style={{ color: 'var(--muted)' }}
                aria-label="Refresh page"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>

              {/* Profile Menu */}
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-expanded={profileOpen}
                  aria-label="Account menu"
                  className="h-9 inline-flex items-center gap-2 pl-1.5 pr-2 rounded-lg border transition-colors hover:border-[var(--primary)]"
                  style={{
                    background: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <span
                    className="h-6 w-6 rounded-full inline-flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                    style={{ background: 'var(--primary)' }}
                  >
                    {initials}
                  </span>
                  <span className="hidden sm:inline text-xs font-medium truncate max-w-[8.5rem]">
                    {user?.name || 'User'}
                  </span>
                  <ChevronDown className={`hidden sm:inline w-3.5 h-3.5 opacity-60 transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
                </button>

                {profileOpen && (
                  <div
                    className="absolute right-0 mt-2 w-64 rounded-xl border overflow-hidden z-50 ui-scale-in"
                    style={{
                      background: 'var(--surface)',
                      borderColor: 'var(--border)',
                      boxShadow: 'var(--shadow-lg)',
                    }}
                  >
                    <div className="px-3.5 py-3 border-b" style={{ borderColor: 'var(--border)', background: 'var(--surface-muted)' }}>
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
                        {user?.name || 'User'}
                      </p>
                      <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--muted)' }}>
                        {user?.email || roleLabel}
                      </p>
                      <span
                        className="mt-1.5 inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                        style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)' }}
                      >
                        {roleLabel}
                      </span>
                    </div>

                    <div className="p-2.5 border-b" style={{ borderColor: 'var(--border)' }}>
                      <p className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                        Theme
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {THEMES.map((t) => {
                          const active = theme === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setTheme(t.id)}
                              className="flex items-center gap-2 px-2 py-1.5 rounded-lg border text-left text-[11px] font-medium transition-colors"
                              style={{
                                borderColor: active ? 'var(--primary)' : 'var(--border)',
                                background: active ? 'var(--primary-soft)' : 'var(--surface)',
                                color: active ? 'var(--primary-text)' : 'var(--text)',
                              }}
                            >
                              <span
                                className="h-3 w-3 rounded-full shrink-0 border border-black/10"
                                style={{ background: t.swatches[1] }}
                              />
                              <span className="truncate flex-1">{t.name.split(' ')[0]}</span>
                              {active && <Check className="w-3 h-3 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <Link
                        to="/change-password"
                        onClick={() => setProfileOpen(false)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors hover:bg-[var(--surface-muted)]"
                        style={{ color: 'var(--text)' }}
                      >
                        <KeyRound className="w-3.5 h-3.5" style={{ color: 'var(--muted)' }} />
                        Change password
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors hover:bg-[var(--danger-soft)]"
                        style={{ color: 'var(--danger)' }}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main
          className="p-3 sm:p-4 lg:p-5 pb-12 overflow-y-auto overflow-x-hidden print:p-0 print:h-auto print:overflow-visible"
          style={{ height: 'calc(100dvh - 3.5rem)' }}
        >
          <Outlet />
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
