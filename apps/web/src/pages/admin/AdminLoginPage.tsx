import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { ProductLogo } from '../../components/ProductLogo';
import { QrCodeDataUrl } from '../../components/QrCodeDataUrl';
import { fetchWithRetry, setAccessToken } from '../../lib/api';

type Step = 'CREDENTIALS' | 'MFA_VERIFY' | 'MFA_SETUP' | 'BACKUP_CODES';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, ready, refresh } = useAuth();

  const [step, setStep] = useState<Step>('CREDENTIALS');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [mfaToken, setMfaToken] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [secret, setSecret] = useState('');
  const [otpauthUri, setOtpauthUri] = useState('');
  const [code, setCode] = useState('');
  const [useBackup, setUseBackup] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (ready && user?.roles.includes('SUPER_ADMIN')) {
    return <Navigate to="/admin/platform" replace />;
  }

  const handleCredentials = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithRetry('/api/auth/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Invalid credentials');
      }
      if (data.mfaRequired && data.mfaToken) {
        setMfaToken(data.mfaToken);
        setCode('');
        setUseBackup(false);
        setStep('MFA_VERIFY');
      } else if (data.mfaSetupRequired && data.setupToken) {
        setSetupToken(data.setupToken);
        setSecret(data.secret || '');
        setOtpauthUri(data.otpauthUri || '');
        setCode('');
        setStep('MFA_SETUP');
      } else {
        throw new Error('Unexpected response from admin auth');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfa = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithRetry('/api/auth/admin/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ mfaToken, code: code.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Verification failed');
      }
      if (!data.accessToken) {
        throw new Error('Incomplete login response');
      }
      setAccessToken(data.accessToken);
      await refresh();
      navigate('/admin/platform', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSetup = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithRetry('/api/auth/admin/mfa/confirm-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ setupToken, code: code.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'MFA setup failed');
      }
      if (!data.accessToken) {
        throw new Error('Incomplete MFA setup response');
      }
      setAccessToken(data.accessToken);
      await refresh();
      if (Array.isArray(data.backupCodes) && data.backupCodes.length > 0) {
        setBackupCodes(data.backupCodes);
        setStep('BACKUP_CODES');
      } else {
        navigate('/admin/platform', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'MFA setup failed');
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (text: string, which: 'secret' | 'codes') => {
    await navigator.clipboard.writeText(text);
    if (which === 'secret') {
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } else {
      setCopiedCodes(true);
      setTimeout(() => setCopiedCodes(false), 2000);
    }
  };

  const downloadBackupCodes = () => {
    const content = [
      'SPHEAR Master Admin — MFA Backup Recovery Codes',
      `Account: ${email}`,
      'Each code can be used ONCE if you lose your authenticator app.',
      '',
      ...backupCodes,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sphear-admin-mfa-backup-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      data-theme="midnight"
      className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4"
    >
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.14),_transparent_60%)]" />
      <div className="relative w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <ProductLogo className="h-9 w-auto max-w-[150px]" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-sky-300 ring-1 ring-sky-500/30">
            <ShieldCheck className="h-3.5 w-3.5" /> Master Admin + MFA
          </span>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-3 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'CREDENTIALS' && (
          <form onSubmit={handleCredentials} className="space-y-4">
            <div>
              <h1 className="text-xl font-bold text-white">Developer &amp; Platform Sign In</h1>
              <p className="mt-1 text-xs text-slate-400">
                Unified access to Platform Console, all clinics, and HIS administration.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Username or Email</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoFocus
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-2.5 pl-9 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Continue to MFA
            </button>
          </form>
        )}

        {step === 'MFA_VERIFY' && (
          <form onSubmit={handleVerifyMfa} className="space-y-4">
            <div>
              <h1 className="text-xl font-bold text-white">Two-Factor Verification</h1>
              <p className="mt-1 text-xs text-slate-400">
                {useBackup
                  ? 'Enter one of your single-use 8-character recovery codes.'
                  : 'Enter the 6-digit code from your authenticator app.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {useBackup ? 'Backup Recovery Code' : '6-Digit Authenticator Code'}
              </label>
              <div className="relative">
                <KeyRound className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoFocus
                  inputMode={useBackup ? 'text' : 'numeric'}
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={useBackup ? 'XXXX-XXXX' : '123456'}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-2.5 pl-9 pr-3 text-center font-mono text-lg tracking-widest text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Verify &amp; Enter Console
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setUseBackup((b) => !b);
                  setCode('');
                  setError(null);
                }}
                className="text-sky-400 hover:underline"
              >
                {useBackup ? 'Use authenticator app instead' : 'Use a backup recovery code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('CREDENTIALS');
                  setError(null);
                }}
                className="text-slate-400 hover:text-slate-200"
              >
                Back
              </button>
            </div>
          </form>
        )}

        {step === 'MFA_SETUP' && (
          <form onSubmit={handleConfirmSetup} className="space-y-4">
            <div>
              <h1 className="text-xl font-bold text-white">Set Up Admin MFA</h1>
              <p className="mt-1 text-xs text-slate-400">
                Scan this QR code in Google Authenticator, Authy, or 1Password, then enter the 6-digit code.
              </p>
            </div>

            <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              {otpauthUri && <QrCodeDataUrl value={otpauthUri} size={176} />}
              <div className="w-full flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">
                <code className="text-[11px] font-mono text-sky-300 break-all">{secret}</code>
                <button
                  type="button"
                  onClick={() => copyText(secret, 'secret')}
                  className="shrink-0 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1"
                >
                  {copiedSecret ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedSecret ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Confirm 6-Digit Code
              </label>
              <input
                type="text"
                required
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-2.5 px-3 text-center font-mono text-lg tracking-widest text-white placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Enable MFA &amp; Generate Backup Codes
            </button>
          </form>
        )}

        {step === 'BACKUP_CODES' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-xl font-bold text-white">Save Your Backup Codes</h1>
              <p className="mt-1 text-xs text-amber-300">
                Shown once only. Store these safely — each code works once if you lose your authenticator app.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3 font-mono text-xs text-sky-200">
              {backupCodes.map((c) => (
                <div key={c} className="rounded bg-slate-900 px-2.5 py-1.5 text-center">
                  {c}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => copyText(backupCodes.join('\n'), 'codes')}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 inline-flex items-center justify-center gap-1.5"
              >
                {copiedCodes ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCodes ? 'Copied' : 'Copy all'}
              </button>
              <button
                type="button"
                onClick={downloadBackupCodes}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 inline-flex items-center justify-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                Download .txt
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate('/admin/platform', { replace: true })}
              className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 transition"
            >
              I Saved My Codes — Open Console
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

