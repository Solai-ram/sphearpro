import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, ExternalLink, Stethoscope } from 'lucide-react';
import { formatDate, formatDateTime } from '../../../lib/format';
import type { OpCase } from '../../../types/clinical';
import { doctorLabel, friendlyLabel } from './historyShared';

export function VisitCard({
  opCase,
  canOpenReceipt,
  canOpenVisit,
}: {
  opCase: OpCase;
  canOpenReceipt: boolean;
  canOpenVisit: boolean;
}) {
  const [open, setOpen] = useState(false);
  const diagnoses = opCase.diagnoses || [];
  const notes = opCase.notes || [];
  const prescriptions = opCase.prescriptions || [];
  const visitLog = opCase.visits || [];
  const followUps = opCase.followUps || [];
  const vitalsEntries =
    opCase.vitals && typeof opCase.vitals === 'object'
      ? Object.entries(opCase.vitals).filter(
          ([key, value]) =>
            key !== 'paymentMethod' && value !== undefined && value !== null && value !== '' && typeof value !== 'object',
        )
      : [];
  const hasDetails =
    diagnoses.length > 0 ||
    notes.length > 0 ||
    prescriptions.length > 0 ||
    visitLog.length > 0 ||
    followUps.length > 0 ||
    vitalsEntries.length > 0;

  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-gray-900">{formatDateTime(opCase.createdAt)}</p>
            <span className={opCase.status === 'CLOSED' ? 'badge-gray' : 'badge-info'}>
              {opCase.status || 'OPEN'}
            </span>
            {opCase.invoiceNumber && (
              <span className="text-xs text-gray-500 font-mono">Invoice {opCase.invoiceNumber}</span>
            )}
          </div>
          <p className="text-sm text-gray-700 mt-1">{opCase.chiefComplaint || 'OP visit'}</p>
          <p className="text-xs text-gray-500 mt-1">
            {opCase.provider?.name ? doctorLabel(opCase.provider.name) : 'Doctor not assigned'}
            {diagnoses.length > 0
              ? ` · ${diagnoses
                  .slice(0, 2)
                  .map((d) => d.description)
                  .join(', ')}`
              : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canOpenVisit && (
            <Link
              to={`/patients/op-visit/${opCase.id}`}
              className="btn-secondary text-xs font-semibold py-1.5 px-3"
            >
              <Stethoscope className="w-3.5 h-3.5 mr-1" />
              Open visit
            </Link>
          )}
          {canOpenReceipt && (
            <Link
              to={`/patients/op-receipt/${opCase.id}`}
              className="btn-secondary text-xs font-semibold py-1.5 px-3"
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1" />
              Receipt
            </Link>
          )}
          {hasDetails && (
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="btn-outline text-xs font-semibold py-1.5 px-3"
            >
              {open ? <ChevronUp className="w-3.5 h-3.5 mr-1" /> : <ChevronDown className="w-3.5 h-3.5 mr-1" />}
              {open ? 'Hide details' : 'View details'}
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="border-t border-gray-100 pt-3 space-y-3">
          {vitalsEntries.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Vitals</p>
              <div className="flex flex-wrap gap-2">
                {vitalsEntries.map(([key, value]) => (
                  <span
                    key={key}
                    className="text-xs bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-gray-700"
                  >
                    <span className="text-gray-500">{friendlyLabel(key)}:</span> {String(value)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {diagnoses.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Diagnoses</p>
              <ul className="space-y-1">
                {diagnoses.map((d) => (
                  <li key={d.id} className="text-sm text-gray-800">
                    {d.code && <span className="font-mono text-xs text-gray-500 mr-1.5">{d.code}</span>}
                    {d.description}
                    <span className="ml-2 text-[11px] text-gray-400">{d.type}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {notes.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Clinical notes</p>
              <div className="space-y-2">
                {notes.map((note) => (
                  <div key={note.id} className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
                    <p className="text-sm text-slate-800 whitespace-pre-wrap">{note.content}</p>
                    <p className="text-[11px] text-gray-400 mt-1">{formatDateTime(note.createdAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {prescriptions.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Prescriptions</p>
              <div className="space-y-2">
                {prescriptions.map((prescription) => (
                  <div key={prescription.id} className="rounded-lg border border-gray-200 p-2.5">
                    {prescription.notes && (
                      <p className="text-xs text-gray-600 mb-2 whitespace-pre-wrap">{prescription.notes}</p>
                    )}
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="text-gray-500">
                          <tr>
                            <th className="text-left py-1 pr-3">Drug</th>
                            <th className="text-left py-1 pr-3">Dosage</th>
                            <th className="text-left py-1 pr-3">Frequency</th>
                            <th className="text-left py-1 pr-3">Duration</th>
                            <th className="text-left py-1">Instructions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(prescription.items || []).map((item) => (
                            <tr key={item.id} className="border-t border-gray-100">
                              <td className="py-1 pr-3 font-medium text-gray-900">{item.drugName}</td>
                              <td className="py-1 pr-3 text-gray-700">{item.dosage || '—'}</td>
                              <td className="py-1 pr-3 text-gray-700">{item.frequency || '—'}</td>
                              <td className="py-1 pr-3 text-gray-700">{item.duration || '—'}</td>
                              <td className="py-1 text-gray-700">{item.instructions || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1.5">{formatDateTime(prescription.createdAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {visitLog.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Visit log</p>
              <ul className="space-y-1.5">
                {visitLog.map((visit) => (
                  <li key={visit.id} className="text-sm text-gray-700">
                    <span className="text-xs text-gray-500 mr-2">{formatDateTime(visit.visitedAt)}</span>
                    {visit.notes || '—'}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {followUps.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">Follow-ups</p>
              <ul className="space-y-1.5">
                {followUps.map((followUp) => (
                  <li key={followUp.id} className="text-sm text-gray-700 flex flex-wrap items-center gap-2">
                    <span>{formatDate(followUp.dueDate)}</span>
                    <span className="badge-gray">{friendlyLabel(followUp.status)}</span>
                    {followUp.reason && <span className="text-gray-600">{followUp.reason}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!hasDetails && <p className="text-xs text-gray-500 italic">No further details recorded for this visit.</p>}
        </div>
      )}
    </div>
  );
}

