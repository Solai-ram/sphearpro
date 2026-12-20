export type AppRole = 'ADMIN' | 'DOCTOR' | 'RECEPTIONIST' | 'BILLING' | 'INVENTORY';

export type NavChild = {
  name: string;
  href: string;
  /** If omitted, inherits parent module roles */
  roles?: readonly AppRole[];
  permission?: string;
  children?: readonly NavChild[];
};

export type NavItem = {
  name: string;
  href: string;
  icon: string;
  roles: readonly AppRole[];
  permission?: string;
  children?: readonly NavChild[];
};

/**
 * Module visibility by job role.
 * ADMIN sees everything; other roles only their modules / sub-items.
 */
export const navigation: readonly NavItem[] = [
  {
    name: 'Dashboard',
    href: '/dashboard',
    icon: 'dashboard',
    roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING', 'INVENTORY'],
  },
  {
    name: 'Doctor Dashboard',
    href: '/doctor/dashboard',
    icon: 'dashboard',
    roles: ['ADMIN', 'DOCTOR'],
  },
  {
    name: 'My sessions',
    href: '/doctor/sessions',
    icon: 'day',
    roles: ['DOCTOR'],
  },
  {
    name: 'Patients',
    href: '/patients',
    icon: 'patients',
    roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING'],
    children: [
      {
        name: 'New OP registration',
        href: '/patients/new?intent=op',
        roles: ['ADMIN', 'RECEPTIONIST'],
      },
      {
        name: 'OP review registration',
        href: '/patients/op-review',
        roles: ['ADMIN', 'RECEPTIONIST'],
      },
      {
        name: 'Service masters',
        href: '/patients/services',
        roles: ['ADMIN'],
      },
      {
        name: 'OP reports',
        href: '/reports/op',
        roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING'],
      },
      {
        name: 'OP receipt reprint',
        href: '/patients/receipt-reprint',
        roles: ['ADMIN', 'RECEPTIONIST', 'BILLING'],
      },
      {
        name: 'Cash drawer',
        href: '/billing/cash-drawer',
        roles: ['RECEPTIONIST'],
        permission: 'billing.payment.view',
      },
      {
        name: 'Patient search',
        href: '/patients/lookup',
        roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING'],
      },
      {
        name: 'Patients Modify',
        href: '/patients/modify',
        roles: ['ADMIN', 'RECEPTIONIST'],
      },
    ],
  },
  {
    name: 'Appointments',
    href: '/appointments/day',
    icon: 'appointments',
    roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'],
    children: [
      {
        name: 'Day schedule',
        href: '/appointments/day',
        roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'],
      },
      {
        name: 'All appointments',
        href: '/appointments',
        roles: ['ADMIN', 'RECEPTIONIST'],
      },
    ],
  },
  {
    name: 'Therapy',
    href: '/therapy',
    icon: 'therapy',
    roles: ['ADMIN', 'RECEPTIONIST'],
    permission: 'therapy.case.view',
    children: [
      { name: 'Therapy Dashboard', href: '/therapy/dashboard', roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'] },
      { name: 'Therapy registration', href: '/therapy/new', roles: ['ADMIN', 'RECEPTIONIST'] },
      { name: 'Therapy cases', href: '/therapy', roles: ['ADMIN', 'RECEPTIONIST'] },
      { name: 'Group sessions', href: '/therapy/group-sessions', roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'] },
      { name: 'Therapy masters', href: '/therapy/packages', roles: ['ADMIN'] },
      { name: 'SOAP templates', href: '/therapy/soap-templates', roles: ['ADMIN'] },
    ],
  },
  {
    name: 'Audio',
    href: '/lab',
    icon: 'lab',
    roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'],
    permission: 'lab.view',
    children: [
      { name: 'Dashboard', href: '/lab', roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'] },
      {
        name: 'Audio masters',
        href: '/lab/procedures/new',
        roles: ['ADMIN'],
      },
    ],
  },
  {
    name: 'Billing',
    href: '/billing',
    icon: 'billing',
    roles: ['ADMIN', 'BILLING'],
    permission: 'billing.invoice.view',
    children: [
      { name: 'New billing', href: '/billing/new', roles: ['ADMIN', 'BILLING'] },
      { name: 'Invoices', href: '/billing', roles: ['ADMIN', 'BILLING'] },
      { name: 'Billing report', href: '/billing/report', roles: ['ADMIN', 'BILLING'] },
      { name: 'Revenue report', href: '/billing/revenue', roles: ['ADMIN', 'BILLING'] },
      { name: 'Cash drawer', href: '/billing/cash-drawer', roles: ['ADMIN', 'BILLING'], permission: 'billing.payment.view' },
      { name: 'User-wise collection', href: '/billing/user-collection', roles: ['ADMIN', 'BILLING'], permission: 'billing.payment.view' },
    ],
  },
  {
    name: 'Inventory',
    href: '/inventory',
    icon: 'inventory',
    roles: ['ADMIN', 'INVENTORY'],
    permission: 'inventory.product.view',
    children: [
      { name: 'Overview', href: '/inventory', roles: ['ADMIN', 'INVENTORY'] },
      { name: 'Item master', href: '/inventory/items', roles: ['ADMIN'] },
      { name: 'Stock report', href: '/inventory/stock', roles: ['ADMIN', 'INVENTORY'] },
      { name: 'Sales report', href: '/inventory/sales', roles: ['ADMIN', 'INVENTORY'] },
      { name: 'Stock entry', href: '/inventory/movements', roles: ['ADMIN', 'INVENTORY'] },
      { name: 'Item returns', href: '/inventory/returns', roles: ['ADMIN', 'INVENTORY'] },
      { name: 'Return report', href: '/inventory/returns-report', roles: ['ADMIN', 'INVENTORY'] },
    ],
  },
  {
    name: 'Documents',
    href: '/documents',
    icon: 'documents',
    roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING'],
    permission: 'documents.view',
  },
  {
    name: 'Attendance',
    href: '/attendance',
    icon: 'attendance',
    roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING', 'INVENTORY'],
    children: [
      {
        name: 'Today',
        href: '/attendance',
        roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING', 'INVENTORY'],
      },
      {
        name: 'My history',
        href: '/attendance/history',
        roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING', 'INVENTORY'],
      },
      {
        name: 'Leave',
        href: '/attendance/leave',
        roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING', 'INVENTORY'],
      },
      { name: 'Dashboard', href: '/admin/attendance', roles: ['ADMIN'] },
      { name: 'Leave & holidays', href: '/admin/attendance/leave', roles: ['ADMIN'] },
      { name: 'Settings', href: '/admin/attendance/settings', roles: ['ADMIN'] },
      { name: 'Devices', href: '/admin/attendance/devices', roles: ['ADMIN'] },
      { name: 'Reports', href: '/admin/attendance/reports', roles: ['ADMIN'] },
    ],
  },
  // WhatsApp communication is not available in v1 — hidden from nav
  {
    name: 'AI',
    href: '/ai',
    icon: 'ai',
    roles: ['ADMIN', 'DOCTOR'],
  },
  {
    name: 'Reports',
    href: '/reports',
    icon: 'reports',
    roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING', 'INVENTORY'],
    children: [
      { name: 'OP clinical reports', href: '/reports/clinical', roles: ['ADMIN', 'DOCTOR'] },
      { name: 'OP visits reports', href: '/reports/op', roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'] },
      { name: 'Therapy reports', href: '/reports/therapy', roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'] },
      { name: 'Audio reports', href: '/reports/lab', roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'] },
      { name: 'Billing reports', href: '/reports/billing', roles: ['ADMIN', 'BILLING'] },
      { name: 'Revenue reports', href: '/reports/revenue', roles: ['ADMIN', 'BILLING'] },
      { name: 'User-wise collection', href: '/reports/user-collection', roles: ['ADMIN', 'BILLING'], permission: 'billing.payment.view' },
      { name: 'Stock reports', href: '/reports/stock', roles: ['ADMIN', 'INVENTORY'] },
      { name: 'Sales reports', href: '/reports/sales', roles: ['ADMIN', 'INVENTORY'] },
      { name: 'Item returns reports', href: '/reports/returns', roles: ['ADMIN', 'INVENTORY'] },
      { name: 'AI usage reports', href: '/reports/ai', roles: ['ADMIN'] },
    ],
  },
  { name: 'Employees & Doctors', href: '/employees', icon: 'users', roles: ['ADMIN'] },
  { name: 'Users', href: '/users', icon: 'users', roles: ['ADMIN'] },
  { name: 'Roles', href: '/roles', icon: 'roles', roles: ['ADMIN'] },
  {
    name: 'Subscription',
    href: '/subscription',
    icon: 'billing',
    roles: ['ADMIN'],
    children: [
      { name: 'Overview', href: '/subscription', roles: ['ADMIN'] },
      { name: 'Checkout', href: '/subscription/checkout', roles: ['ADMIN'] },
      { name: 'Payments', href: '/subscription/payments', roles: ['ADMIN'] },
      { name: 'Invoices', href: '/subscription/invoices', roles: ['ADMIN'] },
    ],
  },
  { name: 'Audit', href: '/audit', icon: 'audit', roles: ['ADMIN'] },
  {
    name: 'WhatsApp',
    href: '/whatsapp/monitor',
    icon: 'communication',
    roles: ['ADMIN', 'RECEPTIONIST', 'BILLING'],
  },
  { name: 'Settings', href: '/settings', icon: 'settings', roles: ['ADMIN'] },
];

const JOB_ROLES: AppRole[] = ['DOCTOR', 'RECEPTIONIST', 'BILLING', 'INVENTORY'];

export const DASHBOARD_WIDGETS: Record<AppRole, string[]> = {
  ADMIN: [
    'total_patients',
    'today_op',
    'active_therapy',
    'today_revenue',
    'outstanding',
    'total_discount',
    'low_stock',
    'ai_usage',
  ],
  DOCTOR: ['total_patients', 'today_op', 'active_therapy'],
  RECEPTIONIST: ['total_patients', 'today_op', 'active_therapy'],
  BILLING: ['today_revenue', 'outstanding', 'total_discount', 'total_patients'],
  INVENTORY: ['low_stock', 'today_revenue'],
};

function hrefPath(href: string) {
  return href.split('?')[0];
}

function pathMatches(path: string, href: string) {
  const base = hrefPath(href);
  return path === base || path.startsWith(`${base}/`);
}

function childRoles(parent: NavItem, child: NavChild): readonly AppRole[] {
  return child.roles || parent.roles;
}

export function effectiveRoles(roles: string[] = [], staffType?: string | null) {
  const next = [...roles];
  if (staffType === 'THERAPIST') {
    if (!next.includes('DOCTOR')) next.push('DOCTOR');
    return next;
  }
  if (staffType && !next.includes(staffType)) next.push(staffType);
  return next;
}

/** Job the user is working as. Staff type wins so extra roles do not unlock admin menus. */
export function primaryAppRole(roles: string[] = [], staffType?: string | null): AppRole | null {
  if (roles.includes('SUPER_ADMIN') && !roles.includes('ADMIN')) return null;
  if (staffType === 'THERAPIST') return 'DOCTOR';
  if (staffType && (JOB_ROLES as string[]).includes(staffType)) {
    return staffType as AppRole;
  }
  const all = effectiveRoles(roles, staffType);
  if (all.includes('ADMIN') || staffType === 'ADMIN') return 'ADMIN';
  const found = JOB_ROLES.find((role) => all.includes(role));
  return found || null;
}

/** Extra detail routes that belong to a module but are not listed as nav children. */
function extraAllowedPath(path: string, role: AppRole): boolean {
  // Patient profile / documents / OP receipt
  if (
    /^\/patients\/[^/]+$/.test(path) ||
    /^\/patients\/[^/]+\/(edit|documents|history)$/.test(path) ||
    path.startsWith('/patients/op-receipt/') ||
    path.startsWith('/patients/op-visit/') ||
    path === '/patients/op-new'
  ) {
    return (['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'BILLING'] as AppRole[]).includes(role);
  }
  // Appointment detail / assign flow
  if (path.startsWith('/appointments/assign/') || /^\/appointments\/[^/]+$/.test(path)) {
    if (path.startsWith('/appointments/assign/')) {
      return (['ADMIN', 'RECEPTIONIST'] as AppRole[]).includes(role);
    }
    return (['ADMIN', 'DOCTOR', 'RECEPTIONIST'] as AppRole[]).includes(role);
  }
  // Therapy case detail
  if (/^\/therapy\/[^/]+$/.test(path)) {
    return (['ADMIN', 'RECEPTIONIST'] as AppRole[]).includes(role);
  }
  // Doctor session workspace & SOAP/group therapy pages
  if (
    path.startsWith('/doctor/sessions/') ||
    path === '/therapy/dashboard' ||
    path === '/therapy/group-sessions'
  ) {
    return role === 'DOCTOR' || role === 'ADMIN';
  }
  if (path === '/therapy/soap-templates' || path === '/appointments/slots') {
    return role === 'ADMIN';
  }
  if (path === '/setup' || path.startsWith('/setup/')) {
    return role === 'ADMIN';
  }
  // Billing receipt print (accessible to Receptionist after Therapy Registration too)
  if (/^\/billing\/[^/]+\/print$/.test(path) || /^\/billing\/cash-drawer\/[^/]+\/print$/.test(path)) {
    return (['ADMIN', 'BILLING', 'RECEPTIONIST'] as AppRole[]).includes(role);
  }
  // Billing invoice detail
  if (path.startsWith('/billing/')) {
    return (['ADMIN', 'BILLING'] as AppRole[]).includes(role);
  }
  return false;
}

function hasEntryAccess(
  allowedRoles: readonly AppRole[],
  role: AppRole,
  requiredPermission?: string,
  permissions?: readonly string[],
) {
  if (role === 'ADMIN') return true;
  if (permissions && requiredPermission) {
    return permissions.includes(requiredPermission);
  }
  return allowedRoles.includes(role);
}

export function canAccessPath(
  path: string,
  roles: string[] = [],
  staffType?: string | null,
  permissions?: readonly string[],
) {
  if (path === '/change-password') return true;
  if (
    path === '/admin/platform' ||
    path.startsWith('/admin/platform/') ||
    path === '/platform' ||
    path.startsWith('/platform/') ||
    path === '/admin/security'
  ) {
    return roles.includes('SUPER_ADMIN');
  }

  const role = roles.includes('SUPER_ADMIN')
    ? 'ADMIN'
    : primaryAppRole(roles, staffType);
  if (!role) return false;
  if (role === 'ADMIN') return true;
  if (path.startsWith('/dashboard-builder')) return false;
  if (/^\/billing\/[^/]+\/print$/.test(path) || /^\/billing\/cash-drawer\/[^/]+\/print$/.test(path)) {
    return (['ADMIN', 'BILLING', 'RECEPTIONIST'] as AppRole[]).includes(role);
  }

  // Prefer longest / most specific nav href (children before parents).
  type Candidate = { href: string; roles: readonly AppRole[]; permission?: string };
  const candidates: Candidate[] = [];
  for (const item of navigation) {
    for (const child of item.children || []) {
      candidates.push({
        href: hrefPath(child.href),
        roles: childRoles(item, child),
        permission: child.permission ?? item.permission,
      });
    }
    candidates.push({ href: hrefPath(item.href), roles: item.roles, permission: item.permission });
  }

  const matches = candidates.filter((c) => pathMatches(path, c.href));
  if (matches.length) {
    const maxLen = Math.max(...matches.map((c) => c.href.length));
    const top = matches.filter((c) => c.href.length === maxLen);
    // Same path can be listed as parent + child (e.g. /patients, /appointments) — allow if any entry permits the role/permission.
    return top.some((c) => hasEntryAccess(c.roles, role, c.permission, permissions));
  }

  return extraAllowedPath(path, role);
}

export function navForUser(
  roles: string[] = [],
  staffType?: string | null,
  permissions?: readonly string[],
): NavItem[] {
  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const role = isSuperAdmin ? 'ADMIN' : primaryAppRole(roles, staffType);
  if (!role) return [];

  const clinicNav = navigation
    .filter((item) => hasEntryAccess(item.roles, role, item.permission, permissions))
    .map((item) => {
      if (!item.children?.length) return { ...item };
      const children = item.children.filter((child) =>
        hasEntryAccess(childRoles(item, child), role, child.permission ?? item.permission, permissions),
      );
      if (!children.length) {
        // Module allowed but no visible children — keep parent link only when href itself is useful
        return { ...item, children: undefined };
      }
      return { ...item, children };
    })
    .filter((item) => {
      // Drop empty parent sections that only existed for children the role cannot see
      if (item.children && item.children.length === 0) return false;
      return true;
    });

  if (!isSuperAdmin) return clinicNav;

  const platformModule: NavItem = {
    name: 'Platform',
    href: '/admin/platform',
    icon: 'roles',
    roles: ['ADMIN'],
    children: [
      { name: 'Overview', href: '/admin/platform' },
      { name: 'Clinics', href: '/admin/platform/subscriptions' },
      { name: 'SaaS Payments', href: '/admin/platform/payments' },
      { name: 'SaaS Invoices', href: '/admin/platform/invoices' },
      { name: 'Webhooks', href: '/admin/platform/webhooks' },
      { name: 'Platform Audit', href: '/admin/platform/audit' },
      { name: 'Admin MFA Security', href: '/admin/security' },
    ],
  };

  return [platformModule, ...clinicNav];
}

export const HOME_SCREEN_OPTIONS: ReadonlyArray<{ path: string; label: string; description: string }> = [
  { path: '/dashboard', label: 'Dashboard (Default)', description: 'Clinic overview & quick stats' },
  { path: '/doctor-dashboard', label: 'Doctor Dashboard', description: 'Consultation counts & performance summaries' },
  { path: '/doctor/sessions', label: 'My Patients (Doctor)', description: 'Assigned therapy sessions & SOAP queue' },
  { path: '/patients/new?intent=op', label: 'New OP Registration', description: 'Front-desk OP patient registration & billing' },
  { path: '/patients/op-review', label: 'OP Review Registration', description: 'Follow-up & review OP visits' },
  { path: '/patients/lookup', label: 'Patient Search', description: 'Quick patient lookup & history' },
  { path: '/appointments/day', label: 'Day Schedule', description: 'Doctor-wise therapy slot scheduler' },
  { path: '/therapy', label: 'Therapy Dashboard', description: 'Therapy cases, active packages & sessions' },
  { path: '/therapy/register', label: 'Therapy Registration', description: 'Enroll patient into therapy packages' },
  { path: '/therapy/cases', label: 'Therapy Cases', description: 'Manage therapy episodes & progress' },
  { path: '/audio', label: 'Audio / Audiology', description: 'Audiometry queue & reports' },
  { path: '/billing', label: 'Billing & Invoices', description: 'Invoices, receipts & due collection' },
];

export function resolveHomeScreen(
  homeScreen: string | null | undefined,
  roles: string[] = [],
  staffType?: string | null,
  permissions?: readonly string[],
): string {
  const candidate = (homeScreen || '').trim();
  if (!candidate.startsWith('/')) return '/dashboard';
  const pathname = candidate.split('?')[0] || '/dashboard';
  if (canAccessPath(pathname, roles, staffType, permissions)) {
    return candidate;
  }
  return '/dashboard';
}
