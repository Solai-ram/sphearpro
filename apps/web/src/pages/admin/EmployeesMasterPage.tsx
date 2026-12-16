import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle,
  Edit2,
  KeyRound,
  Plus,
  Search,
  Shield,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  rolesApi,
  staffMasterApi,
  usersApi,
  type EmployeeProfile,
  type Role,
} from '../../services/admin';
import { fetchApi } from '../../lib/api';
import type { ClinicSeatUsage } from '../subscription/types';

const STAFF_TYPES = [
  'DOCTOR',
  'THERAPIST',
  'RECEPTIONIST',
  'BILLING',
  'INVENTORY',
  'ADMIN',
  'OTHER',
] as const;

export function EmployeesMasterPage() {
  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [seats, setSeats] = useState<ClinicSeatUsage | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loginFilter, setLoginFilter] = useState<'all' | 'with' | 'without'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Add / Edit Employee Modal
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState<EmployeeProfile | null>(null);
  const [empForm, setEmpForm] = useState({
    employeeCode: '',
    name: '',
    staffType: 'DOCTOR',
    specialization: '',
    qualification: '',
    registrationNumber: '',
    department: '',
    phone: '',
    email: '',
    isProvider: true,
    isActive: true,
  });
  const [savingEmp, setSavingEmp] = useState(false);

  // Create Login Modal
  const [loginTarget, setLoginTarget] = useState<EmployeeProfile | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRoleIds, setLoginRoleIds] = useState<string[]>([]);
  const [creatingLogin, setCreatingLogin] = useState(false);

  // Edit Roles Modal (for existing login)
  const [roleTarget, setRoleTarget] = useState<EmployeeProfile | null>(null);
  const [editRoleIds, setEditRoleIds] = useState<string[]>([]);

  const clinicRoles = useMemo(
    () => roles.filter((r) => r.name !== 'SUPER_ADMIN'),
    [roles],
  );

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [staffRes, roleRes, subRes] = await Promise.all([
        staffMasterApi.list({
          limit: 100,
          search: search.trim() || undefined,
          staffType: typeFilter || undefined,
          hasLogin:
            loginFilter === 'with' ? true : loginFilter === 'without' ? false : undefined,
        }),
        rolesApi.list(),
        fetchApi<{ seats?: ClinicSeatUsage }>('/subscription').catch(() => null),
      ]);
      setEmployees(staffRes.data);
      setRoles(roleRes.data);
      setSeats(subRes?.seats || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      load();
    }, 300);
    return () => clearTimeout(timer);
  }, [typeFilter, loginFilter, search]);

  const flash = (msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage(null), 4000);
  };

  const openCreateEmployee = () => {
    setEditingEmp(null);
    setEmpForm({
      employeeCode: '',
      name: '',
      staffType: 'DOCTOR',
      specialization: '',
      qualification: '',
      registrationNumber: '',
      department: '',
      phone: '',
      email: '',
      isProvider: true,
      isActive: true,
    });
    setShowEmpModal(true);
  };

  const openEditEmployee = (emp: EmployeeProfile) => {
    setEditingEmp(emp);
    setEmpForm({
      employeeCode: emp.employeeCode || '',
      name: emp.name,
      staffType: emp.staffType,
      specialization: emp.specialization || '',
      qualification: emp.qualification || '',
      registrationNumber: emp.registrationNumber || '',
      department: emp.department || '',
      phone: emp.phone || '',
      email: emp.email || '',
      isProvider: emp.isProvider,
      isActive: emp.isActive,
    });
    setShowEmpModal(true);
  };

  const handleSaveEmployee = async (e: FormEvent) => {
    e.preventDefault();
    setSavingEmp(true);
    setError(null);
    try {
      const payload = {
        employeeCode: empForm.employeeCode.trim() || undefined,
        name: empForm.name.trim(),
        staffType: empForm.staffType,
        specialization: empForm.specialization.trim() || undefined,
        qualification: empForm.qualification.trim() || undefined,
        registrationNumber: empForm.registrationNumber.trim() || undefined,
        department: empForm.department.trim() || undefined,
        phone: empForm.phone.trim() || undefined,
        email: empForm.email.trim() || undefined,
        isProvider: empForm.isProvider,
      };
      if (editingEmp) {
        await staffMasterApi.update(editingEmp.id, { ...payload, isActive: empForm.isActive });
        flash(`Updated "${empForm.name}"`);
      } else {
        await staffMasterApi.create(payload);
        flash(`Added "${empForm.name}" to Employee Master`);
      }
      setShowEmpModal(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save employee');
    } finally {
      setSavingEmp(false);
    }
  };

  const openCreateLogin = (emp: EmployeeProfile) => {
    setLoginTarget(emp);
    setLoginEmail(emp.email || '');
    setLoginMobile(emp.phone || '');
    setLoginPassword('');
    const matchedRole = clinicRoles.find(
      (r) => r.name.toUpperCase() === emp.staffType.toUpperCase(),
    );
    setLoginRoleIds(matchedRole ? [matchedRole.id] : []);
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let pwd = 'Sp@';
    for (let i = 0; i < 7; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    setLoginPassword(pwd);
  };

  const handleCreateLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!loginTarget) return;
    setCreatingLogin(true);
    setError(null);
    try {
      await staffMasterApi.createLogin(loginTarget.id, {
        email: loginEmail.trim(),
        mobile: loginMobile.trim() || undefined,
        password: loginPassword,
        roleIds: loginRoleIds,
      });
      flash(`Created login for "${loginTarget.name}" (${loginEmail})`);
      setLoginTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create login');
    } finally {
      setCreatingLogin(false);
    }
  };

  const openManageRoles = (emp: EmployeeProfile) => {
    setRoleTarget(emp);
    setEditRoleIds((emp.user?.roles || []).map((r) => r.role.id));
  };

  const handleSaveRoles = async () => {
    if (!roleTarget?.user) return;
    setError(null);
    try {
      await usersApi.assignRoles(roleTarget.user.id, editRoleIds);
      flash(`Updated roles for "${roleTarget.name}"`);
      setRoleTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update roles');
    }
  };

  const handleToggleUserStatus = async (emp: EmployeeProfile) => {
    if (!emp.user) return;
    const nextStatus = emp.user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await usersApi.update(emp.user.id, { status: nextStatus });
      flash(`${emp.name} login set to ${nextStatus}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update login status');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-600" /> Employee & Doctor Master
          </h1>
          <p className="text-sm text-gray-500">
            Add doctors and staff first, then create user logins directly from the employee list.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {seats && (
            <div className="text-xs px-3 py-1.5 rounded-lg border bg-white text-gray-700">
              Staff seats: <strong>{seats.usedStaffUsers}/{seats.maxStaffUsers}</strong> • Admin seats:{' '}
              <strong>{seats.usedAdminUsers}/{seats.maxAdminUsers}</strong>
            </div>
          )}
          <Link to="/users" className="btn-secondary text-sm">
            User Logins
          </Link>
          <button type="button" onClick={openCreateEmployee} className="btn-primary text-sm">
            <Plus className="w-4 h-4 mr-1.5" /> Add Employee / Doctor
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Filters */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className="input pl-9 w-full text-sm"
            placeholder="Search name, code, specialization, email, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
          />
        </div>
        <select
          className="input text-sm"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="">All Staff Types</option>
          {STAFF_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          className="input text-sm"
          value={loginFilter}
          onChange={(e) => setLoginFilter(e.target.value as 'all' | 'with' | 'without')}
        >
          <option value="all">All Login States</option>
          <option value="with">Has Login</option>
          <option value="without">No Login Yet</option>
        </select>
        <button type="button" onClick={load} className="btn-secondary text-sm">
          Search
        </button>
      </div>

      {/* Employee List */}
      <div className="card overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Employee / Doctor</th>
              <th className="px-4 py-3 text-left">Type & Credentials</th>
              <th className="px-4 py-3 text-left">Contact</th>
              <th className="px-4 py-3 text-left">Login Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  Loading employees...
                </td>
              </tr>
            ) : employees.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No employees found. Click "Add Employee / Doctor" to create one.
                </td>
              </tr>
            ) : (
              employees.map((emp) => (
                <tr key={emp.id} className="hover:bg-gray-50/60">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-gray-900">{emp.name}</div>
                    <div className="text-xs text-gray-500">
                      {emp.employeeCode ? `#${emp.employeeCode} • ` : ''}
                      {emp.department || 'General'}
                      {!emp.isActive && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-gray-200 text-gray-700">
                          Inactive
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                        {emp.staffType}
                      </span>
                      {emp.isProvider && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                          Provider
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {[emp.qualification, emp.specialization, emp.registrationNumber]
                        .filter(Boolean)
                        .join(' • ') || '—'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600">
                    <div>{emp.email || '—'}</div>
                    <div>{emp.phone || '—'}</div>
                  </td>
                  <td className="px-4 py-3">
                    {emp.user ? (
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                            emp.user.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          <UserCheck className="w-3 h-3" /> {emp.user.status}
                        </span>
                        <div className="text-xs text-gray-500">
                          {emp.user.roles.map((r) => r.role.name).join(', ') || 'No roles'}
                        </div>
                      </div>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-600">
                        No Login
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditEmployee(emp)}
                      className="btn-ghost text-xs"
                    >
                      <Edit2 className="w-3.5 h-3.5 mr-1" /> Edit
                    </button>
                    {!emp.user ? (
                      <button
                        type="button"
                        onClick={() => openCreateLogin(emp)}
                        className="btn-primary text-xs"
                      >
                        <KeyRound className="w-3.5 h-3.5 mr-1" /> Create Login
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openManageRoles(emp)}
                          className="btn-secondary text-xs"
                        >
                          <Shield className="w-3.5 h-3.5 mr-1" /> Roles
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(emp)}
                          className="btn-ghost text-xs"
                        >
                          {emp.user.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Employee Modal */}
      {showEmpModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEmployee}
            className="bg-white rounded-xl max-w-xl w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">
                {editingEmp ? `Edit ${editingEmp.name}` : 'Add Employee / Doctor'}
              </h3>
              <button type="button" onClick={() => setShowEmpModal(false)}>
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Full Name *</label>
                <input
                  required
                  className="input w-full text-sm"
                  value={empForm.name}
                  onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Staff Type *</label>
                <select
                  className="input w-full text-sm"
                  value={empForm.staffType}
                  onChange={(e) => {
                    const st = e.target.value;
                    setEmpForm({
                      ...empForm,
                      staffType: st,
                      isProvider: st === 'DOCTOR' || st === 'THERAPIST',
                    });
                  }}
                >
                  {STAFF_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Employee Code</label>
                <input
                  className="input w-full text-sm"
                  value={empForm.employeeCode}
                  onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value })}
                  placeholder="EMP-001"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Department</label>
                <input
                  className="input w-full text-sm"
                  value={empForm.department}
                  onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}
                  placeholder="Speech / OT / Front Desk"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Qualification</label>
                <input
                  className="input w-full text-sm"
                  value={empForm.qualification}
                  onChange={(e) => setEmpForm({ ...empForm, qualification: e.target.value })}
                  placeholder="MASLP / BOT / MBBS"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Registration No. (RCI / Medical)
                </label>
                <input
                  className="input w-full text-sm"
                  value={empForm.registrationNumber}
                  onChange={(e) => setEmpForm({ ...empForm, registrationNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Specialization</label>
                <input
                  className="input w-full text-sm"
                  value={empForm.specialization}
                  onChange={(e) => setEmpForm({ ...empForm, specialization: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Phone</label>
                <input
                  className="input w-full text-sm"
                  value={empForm.phone}
                  onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  className="input w-full text-sm"
                  value={empForm.email}
                  onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={empForm.isProvider}
                  onChange={(e) => setEmpForm({ ...empForm, isProvider: e.target.checked })}
                />
                Clinical Provider (Doctor / Therapist)
              </label>
              {editingEmp && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={empForm.isActive}
                    onChange={(e) => setEmpForm({ ...empForm, isActive: e.target.checked })}
                  />
                  Active
                </label>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-ghost text-sm" onClick={() => setShowEmpModal(false)}>
                Cancel
              </button>
              <button type="submit" disabled={savingEmp} className="btn-primary text-sm">
                {savingEmp ? 'Saving...' : 'Save Employee'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Login Modal */}
      {loginTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateLogin}
            className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">
                Create Login for {loginTarget.name}
              </h3>
              <button type="button" onClick={() => setLoginTarget(null)}>
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="text-xs text-gray-500">
              Staff Type: <strong>{loginTarget.staffType}</strong>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Login Email *</label>
              <input
                required
                type="email"
                className="input w-full text-sm"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Mobile</label>
              <input
                className="input w-full text-sm"
                value={loginMobile}
                onChange={(e) => setLoginMobile(e.target.value)}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-gray-700">Password *</label>
                <button
                  type="button"
                  onClick={generatePassword}
                  className="text-xs text-indigo-600 hover:underline"
                >
                  Generate password
                </button>
              </div>
              <input
                required
                minLength={6}
                className="input w-full text-sm font-mono"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Min 6 characters"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Assign Roles</label>
              <div className="flex flex-wrap gap-2">
                {clinicRoles.map((r) => {
                  const active = loginRoleIds.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() =>
                        setLoginRoleIds((prev) =>
                          active ? prev.filter((x) => x !== r.id) : [...prev, r.id],
                        )
                      }
                      className={`px-2.5 py-1 rounded text-xs font-medium border ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-gray-700 border-gray-300'
                      }`}
                    >
                      {r.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-ghost text-sm" onClick={() => setLoginTarget(null)}>
                Cancel
              </button>
              <button type="submit" disabled={creatingLogin} className="btn-primary text-sm">
                {creatingLogin ? 'Creating...' : 'Create Login'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manage Roles Modal */}
      {roleTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">Roles for {roleTarget.name}</h3>
              <button type="button" onClick={() => setRoleTarget(null)}>
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {clinicRoles.map((r) => {
                const active = editRoleIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() =>
                      setEditRoleIds((prev) =>
                        active ? prev.filter((x) => x !== r.id) : [...prev, r.id],
                      )
                    }
                    className={`px-2.5 py-1 rounded text-xs font-medium border ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    {r.name}
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-ghost text-sm" onClick={() => setRoleTarget(null)}>
                Cancel
              </button>
              <button type="button" onClick={handleSaveRoles} className="btn-primary text-sm">
                Save Roles
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
