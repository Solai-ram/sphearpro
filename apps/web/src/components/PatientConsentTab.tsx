import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { consentApi, type PatientConsentRecord } from '../services/consent';
import { DpdpConsentRegistrationBox } from './DpdpConsentRegistrationBox';

interface Props {
  patientId: string;
  patientName: string;
  phone?: string | null;
  dateOfBirth?: string | null;
}

function ageFromDob(dob?: string | null): number | undefined {
  if (!dob) return undefined;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return undefined;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

export function PatientConsentTab({ patientId, patientName, phone, dateOfBirth }: Props) {
  const [consents, setConsents] = useState<PatientConsentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [withdrawingPurpose, setWithdrawingPurpose] = useState<
    'HEALTHCARE_PROCESSING' | 'MARKETING_PROMOTIONAL' | null
  >(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await consentApi.getPatientConsents(patientId);
      setConsents(res.consents || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load consent records');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleWithdraw = async () => {
    if (!withdrawingPurpose || reason.trim().length < 3) return;
    setSubmitting(true);
    setError(null);
    try {
      await consentApi.withdrawPatientConsent(patientId, {
        purposeCode: withdrawingPurpose,
        reason: reason.trim(),
      });
      setWithdrawingPurpose(null);
      setReason('');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to withdraw consent');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="card p-8 flex items-center justify-center text-sm text-slate-500 gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
        Loading DPDP consent records...
      </div>
    );
  }

  const hasAcceptedHealthcare = consents.some(
    (c) => c.purposeCode === 'HEALTHCARE_PROCESSING' && c.status === 'ACCEPTED',
  );

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!hasAcceptedHealthcare && (
        <div className="space-y-2">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            No active DPDP healthcare consent is currently recorded for this patient. Send a WhatsApp consent OTP below to capture it.
          </div>
          <DpdpConsentRegistrationBox
            patientId={patientId}
            patientName={patientName}
            phone={phone || ''}
            ageYears={ageFromDob(dateOfBirth)}
            onVerified={() => {
              void load();
            }}
          />
        </div>
      )}

      {withdrawingPurpose && (
        <div className="card p-4 border-amber-300 bg-amber-50/60 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <ShieldAlert className="h-4 w-4" />
            Withdraw Consent ({withdrawingPurpose === 'HEALTHCARE_PROCESSING' ? 'Healthcare Processing' : 'Marketing & Promotional'})
          </div>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for withdrawal (e.g., Patient requested opt-out)..."
            className="input w-full text-sm"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={submitting || reason.trim().length < 3}
              onClick={handleWithdraw}
              className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? 'Withdrawing...' : 'Confirm Withdrawal'}
            </button>
            <button
              type="button"
              onClick={() => {
                setWithdrawingPurpose(null);
                setReason('');
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="card divide-y divide-slate-100">
        {consents.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No consent history recorded yet.
          </div>
        ) : (
          consents.map((c) => (
            <div key={c.id} className="p-4 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 flex-1 min-w-[240px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {c.purposeCode === 'HEALTHCARE_PROCESSING'
                      ? 'Healthcare & Clinical Processing'
                      : 'Marketing & Promotional'}
                  </span>
                  {c.status === 'ACCEPTED' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Accepted
                    </span>
                  )}
                  {c.status === 'WITHDRAWN' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                      <XCircle className="h-3 w-3" /> Withdrawn
                    </span>
                  )}
                  {c.status === 'DECLINED' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      Declined (Optional)
                    </span>
                  )}
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                    Notice v{c.noticeVersion?.version || '1.0'} ({c.languageSelected.toUpperCase()})
                  </span>
                </div>
                <p className="text-xs text-slate-600">{c.consentStatementText}</p>
                <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-4 gap-y-1 pt-1">
                  <span>Lawful Basis: <strong>{c.lawfulBasis}</strong></span>
                  <span>Capture: <strong>{c.captureMethod}</strong></span>
                  {c.otpVerifiedAt && (
                    <span>OTP Verified: <strong>{new Date(c.otpVerifiedAt).toLocaleString()}</strong></span>
                  )}
                  {c.guardianName && (
                    <span>Guardian: <strong>{c.guardianName} ({c.guardianRelation})</strong></span>
                  )}
                </div>
                {c.withdrawnAt && (
                  <p className="text-xs text-rose-700 pt-1">
                    Withdrawn on {new Date(c.withdrawnAt).toLocaleString()} — {c.withdrawalReason}
                  </p>
                )}
              </div>

              {c.status === 'ACCEPTED' && (
                <button
                  type="button"
                  onClick={() => setWithdrawingPurpose(c.purposeCode)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Withdraw
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

