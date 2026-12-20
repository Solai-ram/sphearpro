import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, Plus, Search, Trash2, X, Calendar, Settings2 } from 'lucide-react';
import { appointmentsApi, type DayBoard, type SlotTemplate } from '../../services/appointments';
import { therapyApi } from '../../services/therapy';
import { useAuth } from '../../auth/AuthContext';
import type { TherapyCase, TherapySession } from '../../types/therapy';
import { EmptyState, PageHeader, TableSkeleton } from '../../components/ui';

const CARD_COLORS = [
  'bg-blue-50 border-blue-200 text-blue-950',
  'bg-emerald-50 border-emerald-200 text-emerald-950',
  'bg-amber-50 border-amber-200 text-amber-950',
  'bg-rose-50 border-rose-200 text-rose-950',
  'bg-cyan-50 border-cyan-200 text-cyan-950',
];

function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function todayKey() {
  return toDateKey(new Date());
}

function moveDate(date: string, amount: number) {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + amount);
  return toDateKey(value);
}

function sessionTime(session: TherapySession) {
  const value = new Date(session.scheduledAt);
  return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
}

function minutes(value: string) {
  const [hours, mins] = value.split(':').map(Number);
  return hours * 60 + mins;
}

function fallbackSlots(): SlotTemplate[] {
  return Array.from({ length: 11 }, (_, index) => {
    const start = 9 * 60 + index * 45;
    const end = start + 45;
    const format = (total: number) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    return {
      id: `fallback-${index}`,
      label: `${format(start)}–${format(end)}`,
      startTime: format(start),
      endTime: format(end),
      sortOrder: index,
      isActive: true,
    };
  });
}

function colorFor(value: string) {
  const hash = [...value].reduce((total, char) => total + char.charCodeAt(0), 0);
  return CARD_COLORS[hash % CARD_COLORS.length];
}

function SessionCard({
  session,
  duration,
  onOpen,
  compact = false,
  canEdit = true,
}: {
  session: TherapySession;
  duration: number;
  onOpen: () => void;
  compact?: boolean;
  canEdit?: boolean;
}) {
  return (
    <button
      type="button"
      draggable={canEdit}
      onDragStart={(event) => {
        if (!canEdit) return;
        event.dataTransfer.setData('text/session-id', session.id);
        event.dataTransfer.effectAllowed = 'move';
      }}
      onClick={onOpen}
      title={[
        session.therapyCase?.patient?.name || 'Patient',
        `${sessionTime(session)} · ${duration}m`,
        session.therapyCase?.title || 'Therapy',
      ].join('\n')}
      className={`w-full h-full rounded-md border text-left ${canEdit ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} overflow-hidden ${
        compact ? 'px-1.5 py-0.5 flex flex-col justify-center' : 'p-2'
      } ${colorFor(session.therapyCaseId)}`}
    >
      {compact ? (
        <>
          <div className="flex items-center justify-between gap-1 min-w-0">
            <p className="font-semibold truncate leading-tight text-[11px]">
              {session.therapyCase?.patient?.name || 'Patient'}
            </p>
            <span className="text-[9px] text-black/60 shrink-0 leading-none">
              {sessionTime(session)}
            </span>
          </div>
          <p className="truncate leading-tight text-black/55 text-[10px]">
            {session.therapyCase?.title || 'Therapy'}
          </p>
        </>
      ) : (
        <>
          <p className="font-semibold truncate leading-tight text-xs">
            {session.therapyCase?.patient?.name || 'Patient'}
          </p>
          <p className="truncate leading-tight text-black/60 text-[11px] mt-0.5">
            {sessionTime(session)} · {duration}m
          </p>
          <p className="truncate leading-tight text-black/55 text-[11px] mt-0.5">
            {session.therapyCase?.title || 'Therapy'}
          </p>
        </>
      )}
    </button>
  );
}

export function AppointmentDaySchedulerPage() {
  const navigate = useNavigate();
  const { hasRole, hasPermission } = useAuth();
  const canEditSchedule = hasRole('ADMIN', 'RECEPTIONIST') || hasPermission('therapy.session.create');
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get('date') || todayKey();
  const [board, setBoard] = useState<DayBoard | null>(null);
  const [doctorFilter, setDoctorFilter] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Assign Patient Slots modal state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [caseQuery, setCaseQuery] = useState('');
  const [caseResults, setCaseResults] = useState<TherapyCase[]>([]);
  const [searchingCases, setSearchingCases] = useState(false);
  const [selectedCase, setSelectedCase] = useState<TherapyCase | null>(null);
  const [slotRows, setSlotRows] = useState<Array<{ startTime: string; doctorId: string }>>([]);
  const [assigningSlots, setAssigningSlots] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  useEffect(() => {
    if (!showAssignModal) return;
    const timer = setTimeout(async () => {
      setSearchingCases(true);
      try {
        const res = await therapyApi.getCases({
          status: 'ACTIVE',
          search: caseQuery.trim() || undefined,
          limit: 20,
        });
        setCaseResults(res.data || []);
      } catch {
        setCaseResults([]);
      } finally {
        setSearchingCases(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [showAssignModal, caseQuery]);

  const openAssignModal = (prefillDoctorId?: string, prefillStartTime?: string) => {
    const defaultTime = prefillStartTime || slots[0]?.startTime || '09:00';
    const defaultDoc = prefillDoctorId || board?.doctors[0]?.id || '';
    setSelectedCase(null);
    setCaseQuery('');
    setAssignError(null);
    setSlotRows([{ startTime: defaultTime, doctorId: defaultDoc }]);
    setShowAssignModal(true);
  };

  const handleAssignSlots = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || slotRows.length === 0) return;
    const validRows = slotRows.filter((r) => r.startTime && r.doctorId);
    if (validRows.length === 0) {
      setAssignError('Select at least one time slot and doctor.');
      return;
    }
    setAssigningSlots(true);
    setAssignError(null);
    try {
      for (const row of validRows) {
        const scheduledAt = new Date(`${date}T${row.startTime}:00`).toISOString();
        await appointmentsApi.addSlot(selectedCase.id, {
          scheduledAt,
          doctorId: row.doctorId,
        });
      }
      setShowAssignModal(false);
      await load();
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Failed to assign slots');
    } finally {
      setAssigningSlots(false);
    }
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setBoard(await appointmentsApi.dayBoard(date));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load day schedule');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [date]);

  const doctors = useMemo(
    () => board?.doctors.filter((doctor) => !doctorFilter || doctor.id === doctorFilter) || [],
    [board, doctorFilter],
  );

  const slots = useMemo(() => {
    if (!board) return [];
    const templates = board.slotTemplates.length ? [...board.slotTemplates] : fallbackSlots();
    const known = new Set(templates.map((slot) => slot.startTime));
    board.sessions.forEach((session) => {
      const startTime = sessionTime(session);
      if (!known.has(startTime)) {
        const end = minutes(startTime) + 45;
        templates.push({
          id: `session-${startTime}`,
          label: startTime,
          startTime,
          endTime: `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`,
          sortOrder: end,
          isActive: true,
        });
        known.add(startTime);
      }
    });
    return templates.sort((a, b) => minutes(a.startTime) - minutes(b.startTime));
  }, [board]);

  const sessions = board?.sessions || [];
  const unassigned = sessions.filter((session) => !session.doctorId);

  const sessionsForCell = (doctorId: string, startTime: string) => sessions.filter(
    (session) => session.doctorId === doctorId && sessionTime(session) === startTime,
  );

  const dropSession = async (event: DragEvent, doctorId: string, slot: SlotTemplate) => {
    event.preventDefault();
    const sessionId = event.dataTransfer.getData('text/session-id');
    const session = sessions.find((row) => row.id === sessionId);
    if (!session) return;

    setSavingId(sessionId);
    setError(null);
    try {
      const availability = await appointmentsApi.availability(doctorId, date, sessionId);
      const isAvailable = availability.slots.some((row) => row.startTime === slot.startTime);
      const occupant = sessionsForCell(doctorId, slot.startTime).find((row) => row.id !== sessionId);
      if (occupant) {
        setError('This doctor already has a patient in that slot. Pick another time.');
        return;
      }
      if (!isAvailable) {
        setError('Doctor not available for this slot');
        return;
      }
      const scheduledAt = new Date(`${date}T${slot.startTime}:00`).toISOString();
      const updated = await appointmentsApi.assignDoctor(sessionId, doctorId, scheduledAt);
      setBoard((current) => current
        ? { ...current, sessions: current.sessions.map((row) => (row.id === updated.id ? updated : row)) }
        : current);
    } catch (dropError) {
      setError(dropError instanceof Error ? dropError.message : 'Failed to move appointment');
    } finally {
      setSavingId(null);
    }
  };

  const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-2.5 ui-fade-in">
      <PageHeader
        title="Day schedule"
        subtitle={
          canEditSchedule
            ? 'Assign therapy patients to doctors by time slot — drag cards to reassign.'
            : 'View daily doctor schedule (read-only).'
        }
        actions={
          <>
            <Link to="/appointments/calendar" className="btn-secondary text-xs py-1.5 px-3 min-h-0 h-8">
              <Calendar className="w-3.5 h-3.5 mr-1.5" />
              Calendar
            </Link>
            {hasRole('ADMIN') && (
              <Link to="/appointments/slots" className="btn-secondary text-xs py-1.5 px-3 min-h-0 h-8">
                <Settings2 className="w-3.5 h-3.5 mr-1.5" />
                Slot timings
              </Link>
            )}
            {canEditSchedule && (
              <button
                type="button"
                onClick={() => openAssignModal()}
                className="btn-primary text-xs py-1.5 px-3 min-h-0 h-8"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Assign Patient Slots
              </button>
            )}
          </>
        }
      />

      <div className="card p-2 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-secondary text-xs py-1 px-2.5 min-h-0 h-8" onClick={() => setSearchParams({ date: todayKey() })}>Today</button>
        <button type="button" className="btn-secondary py-1 px-2 min-h-0 h-8" onClick={() => setSearchParams({ date: moveDate(date, -1) })} aria-label="Previous day">
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <button type="button" className="btn-secondary py-1 px-2 min-h-0 h-8" onClick={() => setSearchParams({ date: moveDate(date, 1) })} aria-label="Next day">
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <input type="date" className="input w-auto py-1 min-h-0 h-8 text-xs tnum" value={date} onChange={(event) => setSearchParams({ date: event.target.value })} />
        <span className="text-xs sm:text-sm font-medium" style={{ color: 'var(--text)' }}>{dateLabel}</span>
        {board && unassigned.length === 0 && (
          <span className="badge-gray text-[11px] sm:ml-auto tnum">Unassigned: 0</span>
        )}
        <select
          className={`input w-full sm:w-52 py-1 min-h-0 h-8 text-xs ${board && unassigned.length === 0 ? '' : 'sm:ml-auto'}`}
          value={doctorFilter}
          onChange={(event) => setDoctorFilter(event.target.value)}
        >
          <option value="">All doctors</option>
          {board?.doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
        </select>
      </div>

      {error && (
        <div
          className="p-3 rounded-xl border flex items-center gap-2 text-sm"
          style={{ background: 'var(--danger-soft)', borderColor: 'var(--danger)', color: 'var(--danger-text)' }}
        >
          <AlertCircle className="w-5 h-5 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : !board ? (
        <div className="card">
          <EmptyState icon={<Calendar className="w-5 h-5" />} title="Schedule could not be loaded" description="Try refreshing the page or choosing another date." />
        </div>
      ) : (
        <>
          {unassigned.length > 0 && (
            <section className="card p-2.5">
              <div className="flex items-center gap-2 mb-1.5">
                <h2 className="text-xs font-semibold text-gray-900">Unassigned</h2>
                <span className="badge-gray">{unassigned.length}</span>
                {savingId && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />}
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {unassigned.map((session) => {
                  const slot = slots.find((row) => row.startTime === sessionTime(session));
                  return (
                    <div key={session.id} className="w-44 shrink-0">
                      <SessionCard
                        session={session}
                        duration={slot ? minutes(slot.endTime) - minutes(slot.startTime) : 45}
                        canEdit={canEditSchedule}
                        onOpen={() => navigate(canEditSchedule ? `/appointments/${session.id}` : `/doctor/sessions/${session.id}`)}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="card overflow-hidden">
            <div className="overflow-x-auto">
              <div
                className="grid"
                style={{
                  // ≤7 doctors: fill the card width. >7: widen so ~7 fit, then horizontal scroll.
                  width: doctors.length > 7 ? `${(doctors.length / 7) * 100}%` : '100%',
                  gridTemplateColumns: `4.25rem repeat(${Math.max(doctors.length, 1)}, minmax(0, 1fr))`,
                }}
              >
                <div
                  className="sticky top-0 left-0 z-20 border-b border-r px-2 py-1.5 text-[11px] font-semibold"
                  style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  Time
                </div>
                {doctors.map((doctor) => (
                  <div
                    key={doctor.id}
                    className="sticky top-0 z-10 border-b border-r px-2 py-1.5 min-w-0"
                    style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                  >
                    <p className="text-xs font-semibold truncate leading-tight" style={{ color: 'var(--text)' }}>
                      Dr. {doctor.name.replace(/^Dr\.?\s*/i, '')}
                    </p>
                    <p className="text-[10px] truncate leading-tight" style={{ color: 'var(--muted)' }}>
                      {doctor.specialization || 'Doctor'}
                    </p>
                  </div>
                ))}

                {slots.flatMap((slot) => [
                  <div
                    key={`time-${slot.id}`}
                    className="sticky left-0 z-[5] border-b border-r px-2 py-1 h-[2.65rem] flex flex-col justify-center tnum text-[11px] font-medium leading-tight"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    <span>{slot.startTime}</span>
                    <span className="text-[9px] leading-tight" style={{ color: 'var(--muted)' }}>{slot.endTime}</span>
                  </div>,
                  ...doctors.map((doctor) => {
                    const cellSessions = sessionsForCell(doctor.id, slot.startTime);
                    // One doctor can only have one visit per slot — show first, flag extras
                    const primary = cellSessions[0];
                    const clashCount = cellSessions.length;
                    return (
                      <div
                        key={`${slot.id}-${doctor.id}`}
                        className="h-[2.65rem] min-w-0 border-b border-r p-0.5 hover:bg-[var(--primary-soft)] group relative transition-colors"
                        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                        onDragOver={(event) => {
                          if (!canEditSchedule) return;
                          event.preventDefault();
                          event.dataTransfer.dropEffect = 'move';
                        }}
                        onDrop={(event) => {
                          if (!canEditSchedule) return;
                          dropSession(event, doctor.id, slot);
                        }}
                      >
                        {primary ? (
                          <div className="h-full min-h-0 relative">
                            <SessionCard
                              session={primary}
                              duration={minutes(slot.endTime) - minutes(slot.startTime)}
                              compact
                              canEdit={canEditSchedule}
                              onOpen={() => navigate(canEditSchedule ? `/appointments/${primary.id}` : `/doctor/sessions/${primary.id}`)}
                            />
                            {clashCount > 1 && (
                              <span
                                className="absolute -top-0.5 -right-0.5 badge-danger text-[9px] px-1"
                                title={`${clashCount} overlapping bookings — reassign one`}
                              >
                                +{clashCount - 1}
                              </span>
                            )}
                          </div>
                        ) : canEditSchedule ? (
                          <button
                            type="button"
                            onClick={() => openAssignModal(doctor.id, slot.startTime)}
                            title={`Assign patient to ${doctor.name} at ${slot.startTime}`}
                            className="w-full h-full flex items-center justify-center opacity-0 group-hover:opacity-100 text-blue-500 hover:bg-blue-50/60 rounded transition-opacity"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        ) : null}
                      </div>
                    );
                  }),
                ])}
              </div>
            </div>
          </section>
        </>
      )}

      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleAssignSlots} className="card max-w-lg w-full p-5 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Assign Patient Slots</h2>
                <p className="text-xs text-gray-500">{dateLabel}</p>
              </div>
              <button type="button" onClick={() => setShowAssignModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {assignError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" /> {assignError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">1. Select Therapy Patient *</label>
              {selectedCase ? (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-sm">
                  <div>
                    <span className="font-semibold text-emerald-900">{selectedCase.patient?.name}</span>
                    <span className="text-xs text-emerald-700 ml-2">({selectedCase.title})</span>
                  </div>
                  <button type="button" onClick={() => setSelectedCase(null)} className="text-xs text-blue-600 font-medium">
                    Change
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      className="input pl-9 text-xs py-2"
                      placeholder="Search active therapy patient or case..."
                      value={caseQuery}
                      onChange={(e) => setCaseQuery(e.target.value)}
                    />
                  </div>
                  <div className="border rounded-lg max-h-36 overflow-y-auto divide-y bg-white">
                    {searchingCases ? (
                      <div className="p-3 text-center text-xs text-gray-500">Loading patients...</div>
                    ) : caseResults.length === 0 ? (
                      <div className="p-3 text-center text-xs text-gray-500">No active therapy cases found.</div>
                    ) : (
                      caseResults.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCase(c)}
                          className="w-full text-left px-3 py-2 hover:bg-blue-50/60 flex items-center justify-between text-xs"
                        >
                          <span className="font-medium text-gray-900">
                            {c.patient?.name || 'Patient'}{' '}
                            <span className="text-gray-400 font-mono">({c.patient?.patientNumber})</span>
                          </span>
                          <span className="text-gray-500 truncate max-w-[180px]">{c.title}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-gray-700">2. Assign Time Slots &amp; Doctors *</label>
                <button
                  type="button"
                  onClick={() =>
                    setSlotRows((prev) => [
                      ...prev,
                      {
                        startTime: slots[prev.length % Math.max(slots.length, 1)]?.startTime || '10:00',
                        doctorId: board?.doctors[prev.length % Math.max(board.doctors.length, 1)]?.id || '',
                      },
                    ])
                  }
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add another slot
                </button>
              </div>

              <div className="space-y-2">
                {slotRows.map((row, idx) => {
                  const takenTimes = new Set(
                    slotRows
                      .filter((_, i) => i !== idx)
                      .map((r) => r.startTime)
                      .concat(
                        selectedCase
                          ? sessions
                              .filter((s) => s.therapyCaseId === selectedCase.id && s.status !== 'CANCELLED')
                              .map((s) => sessionTime(s))
                          : [],
                      ),
                  );
                  return (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      className="input text-xs py-1.5 col-span-5"
                      value={row.startTime}
                      onChange={(e) =>
                        setSlotRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, startTime: e.target.value } : r)),
                        )
                      }
                    >
                      {slots.map((s) => (
                        <option key={s.id} value={s.startTime} disabled={takenTimes.has(s.startTime)}>
                          {s.label || `${s.startTime}–${s.endTime}`}{takenTimes.has(s.startTime) ? ' (Booked)' : ''}
                        </option>
                      ))}
                    </select>
                    <select
                      className="input text-xs py-1.5 col-span-6"
                      value={row.doctorId}
                      onChange={(e) =>
                        setSlotRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, doctorId: e.target.value } : r)),
                        )
                      }
                    >
                      <option value="">Select doctor...</option>
                      {(board?.doctors || []).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={slotRows.length <= 1}
                      onClick={() => setSlotRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 p-1.5 text-gray-400 hover:text-red-600 disabled:opacity-30"
                      title="Remove slot"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button type="button" className="btn-secondary text-xs" onClick={() => setShowAssignModal(false)}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={assigningSlots || !selectedCase}
                className="btn-primary text-xs"
              >
                {assigningSlots ? 'Assigning...' : `Save & Assign ${slotRows.length} Slot${slotRows.length > 1 ? 's' : ''}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
