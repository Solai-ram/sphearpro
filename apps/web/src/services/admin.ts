import { fetchApi, getAccessToken, API_BASE } from '../lib/api';

export interface Role {
  id: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  rolePermissions?: Array<{ permissionId: string; permission: Permission }>;
}

export interface Permission {
  id: string;
  name: string;
  module: string;
  action: string;
  description?: string | null;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  mobile?: string | null;
  status: string;
  staffType?: string | null;
  lastLoginAt?: string | null;
  roles?: Array<{ roleId: string; role: Role }>;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  patientId?: string | null;
  result?: string | null;
  createdAt: string;
  actor?: { id: string; name: string; email: string } | null;
  metadata?: Record<string, unknown> | null;
}

export interface Setting {
  id: string;
  key: string;
  value: unknown;
  group: string;
}

export const usersApi = {
  list(params?: { page?: number; limit?: number; search?: string; status?: string }) {
    const q = new URLSearchParams();
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.search) q.set('search', params.search);
    if (params?.status) q.set('status', params.status);
    return fetchApi<{ data: AdminUser[]; meta: { total: number; page: number; totalPages: number } }>(`/users?${q.toString()}`);
  },
  create(body: { email: string; password: string; name: string; username?: string; mobile?: string; staffType?: string; roleIds?: string[] }) {
    return fetchApi<AdminUser>('/users', { method: 'POST', body: JSON.stringify(body) });
  },
  update(id: string, body: Partial<Pick<AdminUser, 'name' | 'mobile' | 'email' | 'username' | 'staffType' | 'status'>>) {
    return fetchApi<AdminUser>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  disable(id: string) {
    return fetchApi<{ message: string }>(`/users/${id}`, { method: 'DELETE' });
  },
  resetPassword(id: string, newPassword: string) {
    return fetchApi<{ success: boolean }>(`/users/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
  },
  assignRoles(id: string, roleIds: string[]) {
    return fetchApi<AdminUser>(`/users/${id}/roles`, { method: 'POST', body: JSON.stringify({ roleIds }) });
  },
  getAccessProfile(id: string) {
    return fetchApi<{
      user: { id: string; name: string; email: string; staffType?: string | null; status: string };
      roleIds: string[];
      rolePermissionIds: string[];
      userOverrides: Array<{ permissionId: string; granted: boolean }>;
      effectivePermissionIds: string[];
    }>(`/users/${id}/access-profile`);
  },
  saveAccessProfile(id: string, body: { roleIds?: string[]; effectivePermissionIds: string[] }) {
    return fetchApi<{
      user: { id: string; name: string; email: string; staffType?: string | null; status: string };
      roleIds: string[];
      rolePermissionIds: string[];
      userOverrides: Array<{ permissionId: string; granted: boolean }>;
      effectivePermissionIds: string[];
    }>(`/users/${id}/permissions`, { method: 'PUT', body: JSON.stringify(body) });
  },
};

export const rolesApi = {
  list() {
    return fetchApi<{ data: Role[] }>('/roles?limit=100');
  },
  create(body: { name: string; description?: string }) {
    return fetchApi<Role>('/roles', { method: 'POST', body: JSON.stringify(body) });
  },
  assignPermissions(id: string, permissionIds: string[]) {
    return fetchApi<Role>(`/roles/${id}/permissions`, { method: 'POST', body: JSON.stringify({ permissionIds }) });
  },
};

export const permissionsApi = {
  list() {
    return fetchApi<{ data: Permission[] }>('/permissions?limit=200');
  },
};

export const auditApi = {
  list(params?: { page?: number; action?: string; entityType?: string }) {
    const q = new URLSearchParams();
    q.set('page', String(params?.page || 1));
    q.set('limit', '50');
    if (params?.action) q.set('action', params.action);
    if (params?.entityType) q.set('entityType', params.entityType);
    return fetchApi<{ data: AuditLog[]; meta: { total: number; page: number; totalPages: number } }>(`/audit?${q.toString()}`);
  },
  stats() {
    return fetchApi<{ total: number; topActions: Array<{ action: string; count: number }> }>('/audit/stats');
  },
};

export const settingsApi = {
  list() {
    return fetchApi<Setting[]>('/settings');
  },
  save(items: Array<{ key: string; value: unknown; group?: string }>) {
    return fetchApi<Setting[]>('/settings', { method: 'PATCH', body: JSON.stringify({ items }) });
  },
  async getLogo(): Promise<{ url: string | null; fileName: string; mimeType: string }> {
    // First check if a logo exists
    const meta = await fetchApi<{ url: string | null; fileName: string; mimeType: string; hasLogo?: boolean }>('/settings/logo');
    if (!meta.hasLogo || !meta.url) {
      return { url: null, fileName: meta.fileName || '', mimeType: meta.mimeType || '' };
    }
    // Fetch the actual image bytes through the proxy endpoint (with auth bearer header)
    try {
      const token = getAccessToken();
      const response = await fetch(`${API_BASE}/settings/logo/image`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) return { url: null, fileName: meta.fileName, mimeType: meta.mimeType };
      const blob = await response.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      return { url: dataUrl, fileName: meta.fileName, mimeType: meta.mimeType };
    } catch {
      return { url: null, fileName: meta.fileName, mimeType: meta.mimeType };
    }
  },
  async uploadLogo(file: File) {
    const token = getAccessToken();
    const form = new FormData();
    form.append('file', file);
    const response = await fetch(`${API_BASE}/settings/logo`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: 'include',
      body: form,
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Upload failed' }));
      throw new Error(error.message || 'Logo upload failed');
    }
    return response.json() as Promise<{ url: string | null; fileName: string; mimeType: string }>;
  },
  removeLogo() {
    return fetchApi<{ url: string | null; fileName: string; mimeType: string }>('/settings/logo', {
      method: 'DELETE',
    });
  },
};

export interface EmployeeProfile {
  id: string;
  clinicId: string;
  userId?: string | null;
  employeeCode?: string | null;
  name: string;
  staffType: string;
  specialization?: string | null;
  qualification?: string | null;
  registrationNumber?: string | null;
  department?: string | null;
  phone?: string | null;
  email?: string | null;
  isProvider: boolean;
  isActive: boolean;
  createdAt: string;
  user?: {
    id: string;
    email: string;
    status: string;
    lastLoginAt?: string | null;
    roles: { role: { id: string; name: string } }[];
  } | null;
}

export const staffMasterApi = {
  list(params?: {
    page?: number;
    limit?: number;
    search?: string;
    staffType?: string;
    hasLogin?: boolean;
    isActive?: boolean;
  }) {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.search) qs.set('search', params.search);
    if (params?.staffType) qs.set('staffType', params.staffType);
    if (params?.hasLogin !== undefined) qs.set('hasLogin', String(params.hasLogin));
    if (params?.isActive !== undefined) qs.set('isActive', String(params.isActive));
    const q = qs.toString();
    return fetchApi<{ data: EmployeeProfile[]; meta: { page: number; limit: number; total: number; totalPages: number } }>(
      `/staff${q ? `?${q}` : ''}`,
    );
  },

  create(data: {
    employeeCode?: string;
    name: string;
    staffType: string;
    specialization?: string;
    qualification?: string;
    registrationNumber?: string;
    department?: string;
    phone?: string;
    email?: string;
    isProvider?: boolean;
  }) {
    return fetchApi<EmployeeProfile>('/staff', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update(
    id: string,
    data: Partial<{
      employeeCode: string;
      name: string;
      staffType: string;
      specialization: string;
      qualification: string;
      registrationNumber: string;
      department: string;
      phone: string;
      email: string;
      isProvider: boolean;
      isActive: boolean;
    }>,
  ) {
    return fetchApi<EmployeeProfile>(`/staff/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  createLogin(
    staffId: string,
    data: {
      email?: string;
      password: string;
      mobile?: string;
      username?: string;
      roleIds?: string[];
    },
  ) {
    return fetchApi<EmployeeProfile>(`/staff/${staffId}/create-login`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};
