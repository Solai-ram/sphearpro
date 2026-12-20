import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, ExternalLink, Package } from 'lucide-react';
import { formatDate, formatDateTime } from '../../../lib/format';
import type { TherapyCase } from '../../../types/therapy';
import { ATTENDED_STATUSES, CASE_BADGE, SESSION_BADGE, doctorLabel, friendlyLabel } from './historyShared';

export function TherapyCaseCard({
  therapyCase,
  canOpenCase,
}: {
  therapyCase: TherapyCase;
  canOpenCase: boolean;
}) {
  const [showSessions, setShowSessions] = useState(false);
  const sessions = [...(therapyCase.sessions || [])].sort(
    (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
  );
  const finished = sessions.filter((s) => s.status === 'COMPLETED');
  const attended = finished.filter((s) => s.attendance && ATTENDED_STATUSES.has(s.attendance.status));
  const attendancePercent = finished.length > 0 ? Math.round((attended.length / finished.length) * 100) : null;
  const packages = therapyCase.packages || [];
  const totalSessions = therapyCase._count?.sessions ?? sessions.length;

  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-base font-semibold text-gray-900">{therapyCase.title}</p>
            <span className={CASE_BADGE[therapyCase.status] || 'badge-gray'}>
              {friendlyLabel(therapyCase.status)}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {therapyCase.therapist?.name ? doctorLabel(therapyCase.therapist.name) : 'Doctor not assigned'}
            {' · started '}
            {formatDate(therapyCase.createdAt)}
            {' · '}
            {totalSessions} session{totalSessions === 1 ? '' : 's'}
            {attendancePercent != null ? ` · attendance ${attendancePercent}%` : ''}
          </p>
          {therapyCase.assessment && (
            <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap">{therapyCase.assessment}</p>
          )}
        </div>
        {canOpenCase && (
          <Link
            to={`/therapy/${therapyCase.id}`}
            className="btn-secondary text-xs font-semibold py-1.5 px-3 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 mr-1" />
            Open therapy case
          </Link>
        )}
      </div>

      {packages.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Packages</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {packages.map((pkg) => {
              const total = Number(pkg.totalSessions || 0);
              const used = Number(pkg.usedSessions || 0);
              const remaining =
                pkg.remainingSessions != null ? Number(pkg.remainingSessions) : Math.max(0, total - used);
              const percent = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
              return (
                <div key={pkg.id} className="rounded-lg border border-gray-200 p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-gray-900 flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-gray-400" />
                      {pkg.package?.name || 'Therapy package'}
                    </p>
                  </div>
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>
                      {used}/{total} used
                    </span>
                    <span className={remaining === 0 ? 'text-rose-700 font-semibold' : 'font-medium'}>
                      {remaining} left
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full rounded-full bg-indigo-600" style={{ width: `${percent}%` }} />
                  </div>
                  <p className="text-[11px] text-gray-400">
                    Purchased {formatDate(pkg.purchasedAt)}
                    {pkg.expiryDate ? ` · expires ${formatDate(pkg.expiryDate)}` : ''}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        {sessions.length === 0 ? (
          <p className="text-xs text-gray-500 italic">No therapy sessions scheduled yet.</p>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowSessions((value) => !value)}
              className="text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              {showSessions ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {showSessions ? 'Hide sessions' : `Show sessions (${sessions.length})`}
            </button>
            {showSessions && (
              <div className="mt-2 overflow-x-auto border border-gray-200 rounded-lg">
                <table className="min-w-full text-xs">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Doctor</th>
                      <th className="px-3 py-2 text-left">Coverage</th>
                      <th className="px-3 py-2 text-left">Status</th>
                      <th className="px-3 py-2 text-left">Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sessions.map((session) => (
                      <tr key={session.id}>
                        <td className="px-3 py-2 whitespace-nowrap text-gray-700">
                          {formatDateTime(session.scheduledAt)}
                        </td>
                        <td className="px-3 py-2 text-gray-700">
                          {session.doctor?.name ? doctorLabel(session.doctor.name) : '—'}
                        </td>
                        <td className="px-3 py-2 text-gray-600">
                          {session.patientPackageId ? 'Package' : 'Session-wise'}
                        </td>
                        <td className="px-3 py-2">
                          <span className={SESSION_BADGE[session.status] || 'badge-gray'}>
                            {friendlyLabel(session.status)}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-gray-700">
                          {session.attendance ? friendlyLabel(session.attendance.status) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

