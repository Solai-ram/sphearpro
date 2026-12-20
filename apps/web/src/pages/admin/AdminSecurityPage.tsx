import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { fetchApi } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { QrCodeDataUrl } from '../../components/QrCodeDataUrl';
import { CardSkeleton, PageHeader, StatCard, StatusBadge, toast } from '../../components/ui';

type MfaStatus = {
  mfaEnabled: boolean;
  mfaVerifiedAt: string | null;
  remainingBackupCodes: number;
};

export function AdminSecurityPage() {
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Rotate TOTP
  const [setupData, setSetupData] = useState<{
    secret: string;
    otpauthUri: string;
    setupToken: string;
  } | null>(null);
  const [setupCode, setSetupCode] = useState('');
  const [rotating, setRotating] = useState(false);

  // Regenerate backup codes
  const [regenCode, setRegenCode] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const [newBackupCodes, setNewBackupCodes] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchApi<MfaStatus>('/auth/admin/mfa/status');
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load MFA status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const startRotation = async () => {
    setError(null);
    setRotating(true);
    try {
      const res = await fetchApi<{ secret: string; otpauthUri: string; setupToken: string }>(
        '/auth/admin/mfa/setup',
        { method: 'POST' },
      );
      setSetupData(res);
      setSetupCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start MFA rotation');
    } finally {
      setRotating(false);
    }
  };

  const confirmRotation = async (e: FormEvent) => {
    e.preventDefault();
    if (!setupData) return;
    setRotating(true);
    setError(null);
    try {
      const res = await fetchApi<{ backupCodes?: string[] }>('/auth/admin/mfa/confirm-setup', {
        method: 'POST',
        body: JSON.stringify({ setupToken: setupData.setupToken, code: setupCode.trim() }),
      });
      setSetupData(null);
      setSetupCode('');
      if (res.backupCodes) setNewBackupCodes(res.backupCodes);
      toast.success('Authenticator rotated & new backup codes generated.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm new authenticator');
    } finally {
      setRotating(false);
    }
  };

  const handleRegenerateCodes = async (e: FormEvent) => {
    e.preventDefault();
    setRegenerating(true);
    setError(null);
    try {
      const res = await fetchApi<{ backupCodes: string[] }>(
        '/auth/admin/mfa/regenerate-backup-codes',
        {
          method: 'POST',
          body: JSON.stringify({ code: regenCode.trim() }),
        },
      );
      setNewBackupCodes(res.backupCodes);
      setRegenCode('');
      toast.success('Backup recovery codes regenerated.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate backup codes');
    } finally {
      setRegenerating(false);
    }
  };

  const downloadCodes = (codes: string[]) => {
    const blob = new Blob(
      ['SPHEAR Master Admin — MFA Backup Codes\n\n', ...codes.map((c) => `${c}\n`)],
      { type: 'text/plain;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sphear-admin-mfa-backup-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Master Admin MFA Security"
        subtitle="Manage TOTP authenticator app and single-use backup recovery codes for /admin/login."
        icon={<ShieldCheck className="w-6 h-6 text-indigo-600" />}
        backTo="/admin/platform"
      />

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <CardSkeleton rows={4} />
      ) : status ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="MFA Status"
              value={<StatusBadge tone={status.mfaEnabled ? 'success' : 'warning'}>{status.mfaEnabled ? 'Enabled' : 'Not enrolled'}</StatusBadge>}
              icon={<ShieldCheck className="w-4 h-4" />}
              tone={status.mfaEnabled ? 'success' : 'warning'}
            />
            <StatCard
              label="Last Enrolled"
              value={status.mfaVerifiedAt ? formatDateTime(status.mfaVerifiedAt) : '—'}
              tone="neutral"
            />
            <StatCard
              label="Unused Backup Codes"
              value={`${status.remainingBackupCodes} / 8`}
              icon={<KeyRound className="w-4 h-4" />}
              tone={status.remainingBackupCodes <= 2 ? 'warning' : 'primary'}
            />
          </div>

          {newBackupCodes && (
            <div className="card p-5 space-y-3 border-amber-300 bg-amber-50/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--text)]">
                  New Backup Recovery Codes (Save Now — Shown Once)
                </h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn-secondary text-xs"
                    onClick={async () => {
                      await navigator.clipboard.writeText(newBackupCodes.join('\n'));
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                  >
                    {copied ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary text-xs"
                    onClick={() => downloadCodes(newBackupCodes)}
                  >
                    <Download className="w-3.5 h-3.5 mr-1" /> Download .txt
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
                {newBackupCodes.map((c) => (
                  <div key={c} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-center">
                    {c}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="card p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">Rotate Authenticator App</h2>
                <p className="text-xs text-[var(--muted)] mt-1">
                  Generate a new QR code if you are switching phones or authenticator apps.
                </p>
              </div>
              {!setupData ? (
                <button type="button" className="btn-secondary" onClick={startRotation} disabled={rotating}>
                  {rotating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                  Generate New QR Secret
                </button>
              ) : (
                <form onSubmit={confirmRotation} className="space-y-3">
                  <div className="flex justify-center">
                    <QrCodeDataUrl value={setupData.otpauthUri} size={160} />
                  </div>
                  <p className="text-xs font-mono break-all text-[var(--muted)] bg-[var(--surface-muted)] p-2 rounded-lg">
                    {setupData.secret}
                  </p>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    placeholder="Enter 6-digit code from new app"
                    className="input"
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button type="button" className="btn-secondary" onClick={() => setSetupData(null)}>
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary" disabled={rotating}>
                      {rotating ? 'Confirming…' : 'Confirm New Authenticator'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="card p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">Regenerate Backup Codes</h2>
                <p className="text-xs text-[var(--muted)] mt-1">
                  Invalidate all old backup codes and issue 8 fresh recovery codes.
                </p>
              </div>
              <form onSubmit={handleRegenerateCodes} className="space-y-3">
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  placeholder="Current 6-digit authenticator code"
                  className="input"
                  value={regenCode}
                  onChange={(e) => setRegenCode(e.target.value)}
                />
                <button type="submit" className="btn-primary" disabled={regenerating || !status.mfaEnabled}>
                  {regenerating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <KeyRound className="w-4 h-4 mr-2" />}
                  Regenerate 8 Codes
                </button>
              </form>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

