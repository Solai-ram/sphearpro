import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle, Plus, Users } from 'lucide-react';
import { soapApi } from '../../services/soap';
import { therapyApi } from '../../services/therapy';
import type { GroupSessionDetail } from '../../types/soap';
import type { TherapyCase, TherapyType } from '../../types/therapy';

export function GroupSessionsPage() {
  const [groups, setGroups] = useState<GroupSessionDetail[]>([]);
  const [cases, setCases] = useState<TherapyCase[]>([]);
  const [types, setTypes] = useState<TherapyType[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<GroupSessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [therapyTypeId, setTherapyTypeId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [selectedCaseIds, setSelectedCaseIds] = useState<string[]>([]);
  const [sharedActivities, setSharedActivities] = useState('');

  const [editSharedActivities, setEditSharedActivities] = useState('');
  const [editPeerInteraction, setEditPeerInteraction] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [g, c, t] = await Promise.all([
        soapApi.listGroupSessions(),
        therapyApi.getCases({ status: 'ACTIVE', limit: 100 }),
        therapyApi.getTypes(),
      ]);
      setGroups(g);
      setCases(c.data || []);
      setTypes(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load group sessions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openGroup = async (id: string) => {
    try {
      const detail = await soapApi.getGroupSession(id);
      setSelectedGroup(detail);
      setEditSharedActivities(detail.sharedActivities || '');
      setEditPeerInteraction(detail.sharedPeerInteraction || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load group details');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await soapApi.createGroupSession({
        title: title.trim(),
        therapyTypeId: therapyTypeId || null,
        scheduledAt,
        durationMinutes: Number(durationMinutes) || 45,
        participantCaseIds: selectedCaseIds,
        sharedActivities: sharedActivities.trim() || undefined,
      });
      setShowCreate(false);
      setTitle('');
      setSelectedCaseIds([]);
      setSharedActivities('');
      setMessage('Group session created with isolated per-child sessions.');
      await load();
      setSelectedGroup(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group session');
    }
  };

  const handleSyncShared = async (applyToDraftNotes: boolean) => {
    if (!selectedGroup) return;
    setError(null);
    try {
      const updated = await soapApi.updateGroupSharedContent(selectedGroup.id, {
        sharedActivities: editSharedActivities,
        sharedPeerInteraction: editPeerInteraction,
        applyToDraftNotes,
      });
      setSelectedGroup(updated);
      setMessage(
        applyToDraftNotes
          ? 'Shared activities updated and synced to unlocked participant drafts.'
          : 'Shared group description saved.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update shared group details');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-600" /> Group Therapy Sessions
          </h1>
          <p className="text-sm text-gray-500">
            Shared activity description across participants, with separate isolated SOAP reports per child.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setShowCreate(!showCreate)}>
          <Plus className="w-4 h-4 mr-1.5" /> New Group Session
        </button>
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

      {showCreate && (
        <form onSubmit={handleCreate} className="card p-5 space-y-4 border border-indigo-200">
          <h2 className="font-semibold text-gray-900">Create Group Session</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              required
              className="input"
              placeholder="Group title (e.g. Social Communication)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <select
              className="input"
              value={therapyTypeId}
              onChange={(e) => setTherapyTypeId(e.target.value)}
            >
              <option value="">Therapy type...</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <input
              required
              type="datetime-local"
              className="input"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
            <input
              type="number"
              className="input"
              placeholder="Duration (min)"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
            />
          </div>

          <textarea
            rows={2}
            className="input w-full text-sm"
            placeholder="Shared group activities (turn-taking game, greetings role-play...)"
            value={sharedActivities}
            onChange={(e) => setSharedActivities(e.target.value)}
          />

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">
              Select participating child cases ({selectedCaseIds.length} selected)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 border rounded-lg">
              {cases.map((c) => {
                const checked = selectedCaseIds.includes(c.id);
                return (
                  <label key={c.id} className="flex items-center gap-2 text-xs p-1.5 rounded hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedCaseIds((prev) =>
                          checked ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                        )
                      }
                    />
                    <span>
                      <strong>{c.patient?.name}</strong> — {c.title}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost text-xs" onClick={() => setShowCreate(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary text-xs">
              Create Group Session
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-gray-700">Group Sessions</h3>
          {loading ? (
            <div className="card p-4 text-xs text-gray-500">Loading...</div>
          ) : groups.length === 0 ? (
            <div className="card p-4 text-xs text-gray-500">No group sessions yet.</div>
          ) : (
            groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => openGroup(g.id)}
                className={`card p-3 w-full text-left space-y-1 border ${
                  selectedGroup?.id === g.id ? 'border-indigo-500 bg-indigo-50/40' : ''
                }`}
              >
                <div className="font-semibold text-sm text-gray-900">{g.title}</div>
                <div className="text-xs text-gray-500">
                  {new Date(g.scheduledAt).toLocaleString('en-IN')} • {g.sessions.length} children
                </div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-2">
          {!selectedGroup ? (
            <div className="card p-8 text-center text-sm text-gray-500">
              Select a group session to manage shared activities and open each child's isolated SOAP report.
            </div>
          ) : (
            <div className="card p-5 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{selectedGroup.title}</h3>
                <p className="text-xs text-gray-500">
                  {selectedGroup.therapyType?.name || 'Group Therapy'} •{' '}
                  {new Date(selectedGroup.scheduledAt).toLocaleString('en-IN')}
                </p>
              </div>

              <div className="space-y-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <label className="block text-xs font-semibold text-slate-700">
                  Shared Group Activities & Peer Interaction
                </label>
                <textarea
                  rows={2}
                  className="input w-full text-sm bg-white"
                  placeholder="Shared activities..."
                  value={editSharedActivities}
                  onChange={(e) => setEditSharedActivities(e.target.value)}
                />
                <input
                  className="input w-full text-sm bg-white"
                  placeholder="Peer interaction observations..."
                  value={editPeerInteraction}
                  onChange={(e) => setEditPeerInteraction(e.target.value)}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleSyncShared(false)}
                    className="btn-secondary text-xs"
                  >
                    Save Shared
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSyncShared(true)}
                    className="btn-primary text-xs"
                  >
                    Save & Sync to Child Drafts
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-gray-900">
                  Participant Child Notes (Strictly Isolated)
                </h4>
                <div className="divide-y border rounded-lg">
                  {selectedGroup.sessions.map((s) => {
                    const note = s.notes?.[0];
                    return (
                      <div key={s.id} className="p-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {s.therapyCase.patient.name} ({s.therapyCase.patient.patientNumber})
                          </p>
                          <p className="text-xs text-gray-500">
                            {s.therapyCase.title} • Session: {s.status} • Note:{' '}
                            {note ? note.status : 'Not started'}
                          </p>
                        </div>
                        <Link to={`/doctor/sessions/${s.id}`} className="btn-secondary text-xs">
                          Open Child SOAP Note
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

