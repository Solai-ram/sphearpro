import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ReportPrintFrame } from '../../components/reports/ReportPrintFrame';
import { cashDrawerApi, type CashDrawerDetailResponse } from '../../services/cashDrawer';

const DENOM_KEYS = ['500', '200', '100', '50', '20', '10', '5', '2', '1', 'coins'] as const;

function money(value?: number | string | null) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtDateTime(val?: string | null) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CashDrawerPrintPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<CashDrawerDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    cashDrawerApi
      .getSession(id)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load shift handover slip'))
      .finally(() => setLoading(false));
  }, [id]);

  const session = data?.session;
  const totals = data?.totals;
  const denoms = (session?.denominationJson || {}) as Record<string, number>;
  const hasDenoms = Object.values(denoms).some((v) => Number(v || 0) > 0);
  const variance = session?.variance ?? null;

  return (
    <ReportPrintFrame
      title="Cash Drawer Handover Slip"
      subtitle={session ? `Shift ${session.shiftDate} · ${session.user?.name || ''}` : 'Shift handover'}
      periodLabel={session ? `${fmtDateTime(session.openedAt)} → ${session.closedAt ? fmtDateTime(session.closedAt) : 'Open'}` : undefined}
      loading={loading}
      error={error}
      filters={
        <Link to="/billing/cash-drawer" className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-800">
          <ArrowLeft className="w-4 h-4" /> Back to Cash Drawer
        </Link>
      }
    >
      {session && totals && (
        <div className="space-y-5 text-sm text-gray-800">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-gray-200 p-3 bg-slate-50/50 text-xs">
            <div>
              <p className="text-gray-500 uppercase tracking-wide">Cashier</p>
              <p className="font-semibold text-gray-900 mt-0.5">{session.user?.name || '—'}</p>
              <p className="text-gray-500">{session.user?.staffType || ''}</p>
            </div>
            <div>
              <p className="text-gray-500 uppercase tracking-wide">Shift Date</p>
              <p className="font-semibold text-gray-900 mt-0.5">{session.shiftDate}</p>
              <p className="text-gray-500">Status: {session.status.replace('_', ' ')}</p>
            </div>
            <div>
              <p className="text-gray-500 uppercase tracking-wide">Handed Over To</p>
              <p className="font-semibold text-gray-900 mt-0.5">{session.handedOverToName || '—'}</p>
            </div>
            <div>
              <p className="text-gray-500 uppercase tracking-wide">Verified By</p>
              <p className="font-semibold text-gray-900 mt-0.5">{session.verifiedBy?.name || 'Pending'}</p>
              {session.verifiedAt && <p className="text-gray-500">{fmtDateTime(session.verifiedAt)}</p>}
            </div>
          </div>

          {/* Drawer Reconciliation Table */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-slate-100 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700">
                Cash Reconciliation Summary
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="px-3 py-2 text-gray-600">Opening Cash Float</td>
                    <td className="px-3 py-2 text-right font-medium">{money(session.openingFloat)}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-gray-600">+ Cash Collected</td>
                    <td className="px-3 py-2 text-right font-medium">{money(totals.cashCollected)}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-gray-600">− Cash Refunds (incl. unlinked)</td>
                    <td className="px-3 py-2 text-right font-medium text-red-600">− {money(totals.cashRefundTotal)}</td>
                  </tr>
                  <tr className="bg-slate-50 font-semibold">
                    <td className="px-3 py-2">Expected Cash in Drawer</td>
                    <td className="px-3 py-2 text-right">{money(session.expectedCash)}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-gray-600">Physically Counted Cash</td>
                    <td className="px-3 py-2 text-right font-semibold text-blue-700">
                      {session.countedCash == null ? '—' : money(session.countedCash)}
                    </td>
                  </tr>
                  <tr className="font-bold">
                    <td className="px-3 py-2">Variance (Counted − Expected)</td>
                    <td
                      className={`px-3 py-2 text-right ${
                        variance == null
                          ? 'text-gray-400'
                          : Math.abs(variance) < 0.01
                            ? 'text-emerald-700'
                            : variance < 0
                              ? 'text-red-600'
                              : 'text-amber-600'
                      }`}
                    >
                      {variance == null ? '—' : `${variance > 0 ? '+' : ''}${money(variance)}`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-slate-100 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700">
                All Modes Summary
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="px-3 py-2 text-gray-600">Cash</td>
                    <td className="px-3 py-2 text-right font-medium">{money(totals.byMethod.CASH)}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-gray-600">UPI</td>
                    <td className="px-3 py-2 text-right font-medium">{money(totals.byMethod.UPI)}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-gray-600">Card</td>
                    <td className="px-3 py-2 text-right font-medium">{money(totals.byMethod.CARD)}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-gray-600">Net Banking / Wallet / Other</td>
                    <td className="px-3 py-2 text-right font-medium">{money(totals.otherCollected)}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-gray-600">Total Refunds ({totals.refundCount})</td>
                    <td className="px-3 py-2 text-right font-medium text-red-600">− {money(totals.refundTotal)}</td>
                  </tr>
                  <tr className="bg-slate-50 font-bold">
                    <td className="px-3 py-2">Net Collected ({totals.paymentCount} receipts)</td>
                    <td className="px-3 py-2 text-right">{money(totals.netCollected)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Denomination Breakdown */}
          {hasDenoms && (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-slate-100 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700">
                Cash Denomination Breakdown
              </div>
              <div className="grid grid-cols-5 gap-2 p-3 text-xs">
                {DENOM_KEYS.map((key) => {
                  const val = Number(denoms[key] || 0);
                  if (!val) return null;
                  const amount = key === 'coins' ? val : Number(key) * val;
                  return (
                    <div key={key} className="rounded border border-gray-200 px-2 py-1.5">
                      <p className="font-semibold text-gray-800">{key === 'coins' ? 'Coins' : `₹${key} × ${val}`}</p>
                      <p className="text-gray-500">{money(amount)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notes */}
          {(session.varianceReason || session.closingNotes || session.verificationNotes) && (
            <div className="rounded-lg border border-gray-200 p-3 text-xs space-y-1">
              {session.varianceReason && (
                <p><strong>Variance Reason:</strong> {session.varianceReason}</p>
              )}
              {session.closingNotes && (
                <p><strong>Closing Notes:</strong> {session.closingNotes}</p>
              )}
              {session.verificationNotes && (
                <p><strong>Admin Verification Notes:</strong> {session.verificationNotes}</p>
              )}
            </div>
          )}

          {/* Receipts table */}
          <div className="border border-gray-200 rounded-lg overflow-hidden">
            <div className="bg-slate-100 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700">
              Shift Payment Receipts ({totals.payments.length})
            </div>
            {!totals.payments.length ? (
              <p className="p-4 text-xs text-gray-500 text-center">No payments recorded in this shift.</p>
            ) : (
              <table className="w-full text-[11px]">
                <thead className="bg-slate-50 text-gray-500 uppercase border-b border-gray-200">
                  <tr>
                    <th className="px-2.5 py-1.5 text-left">Time</th>
                    <th className="px-2.5 py-1.5 text-left">Invoice #</th>
                    <th className="px-2.5 py-1.5 text-left">Patient</th>
                    <th className="px-2.5 py-1.5 text-left">Mode</th>
                    <th className="px-2.5 py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {totals.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-2.5 py-1.5">{fmtDateTime(p.paidAt)}</td>
                      <td className="px-2.5 py-1.5 font-mono">{p.invoiceNumber}</td>
                      <td className="px-2.5 py-1.5">{p.patientName} ({p.patientNumber})</td>
                      <td className="px-2.5 py-1.5">{p.method}</td>
                      <td className="px-2.5 py-1.5 text-right font-medium">{money(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Refunds table */}
          {totals.refunds.length > 0 && (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-red-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-red-700">
                Refunds Processed ({totals.refunds.length})
              </div>
              <table className="w-full text-[11px]">
                <thead className="bg-slate-50 text-gray-500 uppercase border-b border-gray-200">
                  <tr>
                    <th className="px-2.5 py-1.5 text-left">Time</th>
                    <th className="px-2.5 py-1.5 text-left">Invoice #</th>
                    <th className="px-2.5 py-1.5 text-left">Patient</th>
                    <th className="px-2.5 py-1.5 text-left">Reason</th>
                    <th className="px-2.5 py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {totals.refunds.map((r) => (
                    <tr key={r.id}>
                      <td className="px-2.5 py-1.5">{fmtDateTime(r.refundedAt)}</td>
                      <td className="px-2.5 py-1.5 font-mono">{r.invoiceNumber}</td>
                      <td className="px-2.5 py-1.5">{r.patientName}</td>
                      <td className="px-2.5 py-1.5">{r.reason || '—'}</td>
                      <td className="px-2.5 py-1.5 text-right text-red-600 font-medium">− {money(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Signatures */}
          <div className="grid grid-cols-3 gap-6 pt-10 text-xs text-center">
            <div>
              <div className="border-t border-gray-400 pt-1.5 font-medium">Cashier Signature</div>
              <p className="text-gray-500">{session.user?.name || ''}</p>
            </div>
            <div>
              <div className="border-t border-gray-400 pt-1.5 font-medium">Received By</div>
              <p className="text-gray-500">{session.handedOverToName || 'Supervisor'}</p>
            </div>
            <div>
              <div className="border-t border-gray-400 pt-1.5 font-medium">Admin Verification</div>
              <p className="text-gray-500">{session.verifiedBy?.name || 'Clinic Admin'}</p>
            </div>
          </div>
        </div>
      )}
    </ReportPrintFrame>
  );
}

