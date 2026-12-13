import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import {
  permissionsApi,
  rolesApi,
  usersApi,
  type AdminUser,
  type Permission,
  type Role,
} from '../../services/admin';

type Tab = 'users' | 'roles';

export function RolesPage() {
  const [tab, setTab] = useState<Tab>('users');
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // User-wise state
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userRoleIds, setUserRoleIds] = useState<Set<string>>(new Set());
  const [userEffectiveIds, setUserEffectiveIds] = useState<Set<string>>(new Set());
  const [initialUserRoleIds, setInitialUserRoleIds] = useState<Set<string>>(new Set());
  const [initialUserEffectiveIds, setInitialUserEffectiveIds] = useState<Set<string>>(new Set());
  const [loadingUserProfile, setLoadingUserProfile] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [confirmUserSave, setConfirmUserSave] = useState(false);

  // Role-wise state
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [roleChecked, setRoleChecked] = useState<Set<string>>(new Set());
  const [initialRoleChecked, setInitialRoleChecked] = useState<Set<string>>(new Set());
  const [savingRole, setSavingRole] = useState(false);
  const [confirmRoleSave, setConfirmRoleSave] = useState(false);
  const [newRole, setNewRole] = useState({ name: '', description: '' });

  const clinicRoles = useMemo(
    () => roles.filter((r) => r.name !== 'SUPER_ADMIN'),
    [roles],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const permission of permissions) {
      const list = map.get(permission.module) || [];
      list.push(permission);
      map.set(permission.module, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [permissions]);

  const permissionNameById = useMemo(
    () => new Map(permissions.map((p) => [p.id, p.name])),
    [permissions],
  );

  const roleDefaultPermissionIds = useMemo(() => {
    const set = new Set<string>();
    for (const r of clinicRoles) {
      if (!userRoleIds.has(r.id)) continue;
      for (const rp of r.rolePermissions || []) {
        set.add(rp.permissionId || rp.permission.id);
      }
    }
    return set;
  }, [clinicRoles, userRoleIds]);

  const flash = (msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage(null), 4000);
  };

  const loadUserProfile = async (userId: string) => {
    setSelectedUserId(userId);
    setLoadingUserProfile(true);
    setError(null);
    try {
      const profile = await usersApi.getAccessProfile(userId);
      const rSet = new Set(profile.roleIds);
      const eSet = new Set(profile.effectivePermissionIds);
      setUserRoleIds(rSet);
      setInitialUserRoleIds(new Set(rSet));
      setUserEffectiveIds(eSet);
      setInitialUserEffectiveIds(new Set(eSet));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user access profile');
    } finally {
      setLoadingUserProfile(false);
    }
  };

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [roleRes, permRes, userRes] = await Promise.all([
        rolesApi.list(),
        permissionsApi.list(),
        usersApi.list({ limit: 100 }),
      ]);
      setRoles(roleRes.data);
      setPermissions(permRes.data);
      setUsers(userRes.data);

      const firstRole = roleRes.data.find((r) => r.name !== 'SUPER_ADMIN');
      if (firstRole && !selectedRoleId) {
        setSelectedRoleId(firstRole.id);
        const ids = new Set(
          firstRole.rolePermissions?.map((rp) => rp.permissionId || rp.permission.id) || [],
        );
        setRoleChecked(ids);
        setInitialRoleChecked(new Set(ids));
      }

      if (userRes.data.length > 0 && !selectedUserId) {
        await loadUserProfile(userRes.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load access control data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.staffType || '').toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  const selectedUser = users.find((u) => u.id === selectedUserId) || null;
  const selectedRole = clinicRoles.find((r) => r.id === selectedRoleId) || null;

  // Compute pending diff for User Save confirmation
  const userDiff = useMemo(() => {
    const addedPerms: string[] = [];
    const removedPerms: string[] = [];
    for (const id of userEffectiveIds) {
      if (!initialUserEffectiveIds.has(id)) {
        addedPerms.push(permissionNameById.get(id) || id);
      }
    }
    for (const id of initialUserEffectiveIds) {
      if (!userEffectiveIds.has(id)) {
        removedPerms.push(permissionNameById.get(id) || id);
      }
    }
    const rolesChanged =
      userRoleIds.size !== initialUserRoleIds.size ||
      [...userRoleIds].some((id) => !initialUserRoleIds.has(id));
    return { addedPerms, removedPerms, rolesChanged };
  }, [userEffectiveIds, initialUserEffectiveIds, userRoleIds, initialUserRoleIds, permissionNameById]);

  const hasUserChanges =
    userDiff.rolesChanged || userDiff.addedPerms.length > 0 || userDiff.removedPerms.length > 0;

  const toggleUserRole = (role: Role) => {
    const nextRoles = new Set(userRoleIds);
    const removing = nextRoles.has(role.id);
    if (removing) nextRoles.delete(role.id);
    else nextRoles.add(role.id);

    setUserRoleIds(nextRoles);

    // Compute new role defaults and apply cleanly to effective set
    const nextDefaults = new Set<string>();
    for (const r of clinicRoles) {
      if (!nextRoles.has(r.id)) continue;
      for (const rp of r.rolePermissions || []) {
        nextDefaults.add(rp.permissionId || rp.permission.id);
      }
    }
    setUserEffectiveIds(nextDefaults);
  };

  const toggleUserPermission = (permId: string) => {
    setUserEffectiveIds((prev) => {
      const next = new Set(prev);
      if (next.has(permId)) next.delete(permId);
      else next.add(permId);
      return next;
    });
  };

  const toggleUserModule = (modulePerms: Permission[]) => {
    const allChecked = modulePerms.every((p) => userEffectiveIds.has(p.id));
    setUserEffectiveIds((prev) => {
      const next = new Set(prev);
      for (const p of modulePerms) {
        if (allChecked) next.delete(p.id);
        else next.add(p.id);
      }
      return next;
    });
  };

  const resetUserToRoleDefaults = () => {
    setUserEffectiveIds(new Set(roleDefaultPermissionIds));
  };

  const commitUserSave = async () => {
    if (!selectedUserId) return;
    setSavingUser(true);
    setError(null);
    try {
      await usersApi.saveAccessProfile(selectedUserId, {
        roleIds: [...userRoleIds],
        effectivePermissionIds: [...userEffectiveIds],
      });
      setConfirmUserSave(false);
      await loadUserProfile(selectedUserId);
      const userRes = await usersApi.list({ limit: 100 });
      setUsers(userRes.data);
      flash(`Saved access rights for ${selectedUser?.name || 'user'}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save user rights');
    } finally {
      setSavingUser(false);
    }
  };

  // Role-wise helpers
  const selectRole = (role: Role) => {
    setSelectedRoleId(role.id);
    const ids = new Set(role.rolePermissions?.map((rp) => rp.permissionId || rp.permission.id) || []);
    setRoleChecked(ids);
    setInitialRoleChecked(new Set(ids));
  };

  const toggleRolePerm = (id: string) => {
    setRoleChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleRoleModule = (modulePerms: Permission[]) => {
    const allChecked = modulePerms.every((p) => roleChecked.has(p.id));
    setRoleChecked((prev) => {
      const next = new Set(prev);
      for (const p of modulePerms) {
        if (allChecked) next.delete(p.id);
        else next.add(p.id);
      }
      return next;
    });
  };

  const roleDiff = useMemo(() => {
    const added: string[] = [];
    const removed: string[] = [];
    for (const id of roleChecked) {
      if (!initialRoleChecked.has(id)) added.push(permissionNameById.get(id) || id);
    }
    for (const id of initialRoleChecked) {
      if (!roleChecked.has(id)) removed.push(permissionNameById.get(id) || id);
    }
    return { added, removed };
  }, [roleChecked, initialRoleChecked, permissionNameById]);

  const commitRoleSave = async () => {
    if (!selectedRole) return;
    setSavingRole(true);
    setError(null);
    try {
      const updated = await rolesApi.assignPermissions(selectedRole.id, [...roleChecked]);
      setConfirmRoleSave(false);
      const roleRes = await rolesApi.list();
      setRoles(roleRes.data);
      selectRole(updated);
      flash(`Updated default permissions for role "${selectedRole.name}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save role permissions');
    } finally {
      setSavingRole(false);
    }
  };

  const createRole = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const role = await rolesApi.create(newRole);
      setNewRole({ name: '', description: '' });
      const roleRes = await rolesApi.list();
      setRoles(roleRes.data);
      selectRole(role);
      flash(`Created role "${role.name}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create role');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Shield className="w-6 h-6 text-indigo-600" /> Access Control Panel
          </h1>
          <p className="text-sm text-gray-500">
            Manage user-wise module rights (with role defaults & overrides) or configure default permissions per role.
          </p>
        </div>

        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium flex items-center gap-1.5 ${
              tab === 'users' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
            }`}
          >
            <Users className="w-4 h-4" /> User-Wise Rights
          </button>
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium flex items-center gap-1.5 ${
              tab === 'roles' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
            }`}
          >
            <Shield className="w-4 h-4" /> Role Defaults
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 text-red-700 flex gap-2 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 flex gap-2 text-sm">
          <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{message}</span>
        </div>
      )}

      {isLoading ? (
        <div className="p-12 flex justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        </div>
      ) : tab === 'users' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* User Selector List */}
          <div className="card p-4 space-y-3 h-fit">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className="input pl-9 w-full text-sm"
                placeholder="Search user name, email, type..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
            <div className="divide-y max-h-[540px] overflow-y-auto">
              {filteredUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => loadUserProfile(u.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors ${
                    selectedUserId === u.id
                      ? 'bg-indigo-50 text-indigo-900'
                      : 'hover:bg-gray-50 text-gray-800'
                  }`}
                >
                  <div className="font-medium text-sm">{u.name}</div>
                  <div className="text-xs text-gray-500">
                    {u.staffType || 'STAFF'} • {(u.roles || []).map((r) => r.role.name).join(', ') || 'No role'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* User Rights Checkboxes */}
          <div className="card p-6 lg:col-span-2 space-y-5">
            {!selectedUser ? (
              <p className="text-sm text-gray-500">Select a user to manage their access rights.</p>
            ) : loadingUserProfile ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">{selectedUser.name}</h2>
                    <p className="text-xs text-gray-500">
                      {selectedUser.email} • {selectedUser.staffType || 'STAFF'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={resetUserToRoleDefaults}
                      className="btn-secondary text-xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reset to Role Defaults
                    </button>
                    <button
                      type="button"
                      disabled={!hasUserChanges || savingUser}
                      onClick={() => setConfirmUserSave(true)}
                      className="btn-primary text-xs"
                    >
                      Save User Rights
                    </button>
                  </div>
                </div>

                {/* Role Checkboxes */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Assigned Roles (sets default permissions)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {clinicRoles.map((r) => {
                      const active = userRoleIds.has(r.id);
                      return (
                        <label
                          key={r.id}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                            active
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-800'
                              : 'bg-white border-gray-200 text-gray-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleUserRole(r)}
                          />
                          {r.name}
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Module Permission Checkboxes */}
                <div className="space-y-4">
                  {grouped.map(([mod, perms]) => {
                    const allChecked = perms.every((p) => userEffectiveIds.has(p.id));
                    return (
                      <div key={mod} className="border rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                            {mod}
                          </span>
                          <label className="flex items-center gap-1.5 text-xs text-indigo-700 cursor-pointer font-medium">
                            <input
                              type="checkbox"
                              checked={allChecked}
                              onChange={() => toggleUserModule(perms)}
                            />
                            Select all
                          </label>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {perms.map((p) => {
                            const isChecked = userEffectiveIds.has(p.id);
                            const fromRole = roleDefaultPermissionIds.has(p.id);
                            const isExtraGrant = isChecked && !fromRole;
                            const isRevoked = !isChecked && fromRole;
                            return (
                              <label
                                key={p.id}
                                className="flex items-center justify-between gap-2 text-xs p-1.5 rounded hover:bg-gray-50 cursor-pointer"
                              >
                                <span className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleUserPermission(p.id)}
                                  />
                                  <span className="text-gray-800">{p.description || p.name}</span>
                                </span>
                                {isExtraGrant && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                                    Extra
                                  </span>
                                )}
                                {isRevoked && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-semibold">
                                    Revoked
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Role Defaults Tab */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-4">
            <div className="card divide-y">
              {clinicRoles.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => selectRole(role)}
                  className={`w-full text-left p-4 flex items-center justify-between ${
                    selectedRoleId === role.id ? 'bg-indigo-50 text-indigo-800' : 'hover:bg-gray-50'
                  }`}
                >
                  <div>
                    <p className="font-medium text-sm">{role.name}</p>
                    <p className="text-xs text-gray-500">{role.description || 'Role'}</p>
                  </div>
                  <span className="text-xs text-gray-500">
                    {role.rolePermissions?.length || 0} perms
                  </span>
                </button>
              ))}
            </div>

            <form onSubmit={createRole} className="card p-4 space-y-3">
              <h2 className="font-semibold text-sm">Create Custom Role</h2>
              <input
                className="input text-sm w-full"
                placeholder="Role name"
                value={newRole.name}
                onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                required
              />
              <input
                className="input text-sm w-full"
                placeholder="Description"
                value={newRole.description}
                onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
              />
              <button className="btn-secondary w-full text-sm" type="submit">
                <Plus className="w-4 h-4 mr-1.5" /> Create Role
              </button>
            </form>
          </div>

          <div className="card p-6 lg:col-span-2 space-y-4">
            {!selectedRole ? (
              <p className="text-sm text-gray-500">Select a role to configure its default permissions.</p>
            ) : (
              <>
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h2 className="font-semibold text-lg text-gray-900">{selectedRole.name}</h2>
                    <p className="text-xs text-gray-500">
                      Default permissions inherited by all users with this role.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={(roleDiff.added.length === 0 && roleDiff.removed.length === 0) || savingRole}
                    onClick={() => setConfirmRoleSave(true)}
                    className="btn-primary text-xs"
                  >
                    Save Role Defaults
                  </button>
                </div>

                <div className="space-y-4">
                  {grouped.map(([mod, perms]) => {
                    const allChecked = perms.every((p) => roleChecked.has(p.id));
                    return (
                      <div key={mod} className="border rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                            {mod}
                          </span>
                          <label className="flex items-center gap-1.5 text-xs text-indigo-700 cursor-pointer font-medium">
                            <input
                              type="checkbox"
                              checked={allChecked}
                              onChange={() => toggleRoleModule(perms)}
                            />
                            Select all
                          </label>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {perms.map((p) => (
                            <label key={p.id} className="flex items-center gap-2 text-xs p-1">
                              <input
                                type="checkbox"
                                checked={roleChecked.has(p.id)}
                                onChange={() => toggleRolePerm(p.id)}
                              />
                              <span>{p.description || p.name}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal for User Save */}
      {confirmUserSave && selectedUser && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">Confirm Access Changes</h3>
              <button type="button" onClick={() => setConfirmUserSave(false)}>
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <p className="text-sm text-gray-600">
              Review the permission changes for <strong>{selectedUser.name}</strong> before saving:
            </p>
            <div className="space-y-2 text-xs max-h-56 overflow-y-auto bg-gray-50 p-3 rounded-lg">
              {userDiff.rolesChanged && (
                <p className="font-medium text-indigo-800">• Assigned roles updated</p>
              )}
              {userDiff.addedPerms.length > 0 && (
                <div>
                  <p className="font-semibold text-emerald-700">
                    Granting ({userDiff.addedPerms.length}):
                  </p>
                  <p className="text-gray-700">{userDiff.addedPerms.join(', ')}</p>
                </div>
              )}
              {userDiff.removedPerms.length > 0 && (
                <div>
                  <p className="font-semibold text-rose-700">
                    Revoking ({userDiff.removedPerms.length}):
                  </p>
                  <p className="text-gray-700">{userDiff.removedPerms.join(', ')}</p>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="btn-ghost text-sm"
                onClick={() => setConfirmUserSave(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingUser}
                onClick={commitUserSave}
                className="btn-primary text-sm"
              >
                {savingUser ? 'Saving...' : 'Confirm & Save Rights'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Role Save */}
      {confirmRoleSave && selectedRole && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">Confirm Role Defaults</h3>
              <button type="button" onClick={() => setConfirmRoleSave(false)}>
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <p className="text-sm text-gray-600">
              Update default permissions for role <strong>{selectedRole.name}</strong>?
            </p>
            <div className="space-y-2 text-xs max-h-56 overflow-y-auto bg-gray-50 p-3 rounded-lg">
              {roleDiff.added.length > 0 && (
                <div>
                  <p className="font-semibold text-emerald-700">
                    Adding ({roleDiff.added.length}):
                  </p>
                  <p className="text-gray-700">{roleDiff.added.join(', ')}</p>
                </div>
              )}
              {roleDiff.removed.length > 0 && (
                <div>
                  <p className="font-semibold text-rose-700">
                    Removing ({roleDiff.removed.length}):
                  </p>
                  <p className="text-gray-700">{roleDiff.removed.join(', ')}</p>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="btn-ghost text-sm"
                onClick={() => setConfirmRoleSave(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingRole}
                onClick={commitRoleSave}
                className="btn-primary text-sm"
              >
                {savingRole ? 'Saving...' : 'Confirm & Save Role'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
