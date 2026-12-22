import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { consentApi, type ConsentNoticeVersion } from '../services/consent';
import { fetchWithRetry } from '../lib/api';
import { QrCodeDataUrl } from './QrCodeDataUrl';

interface Props {
  patientName: string;
  phone: string;
  ageYears?: number;
  patientId?: string;
  guardianName?: string;
  guardianRelation?: string;
  guardianMobile?: string;
  onVerified: (token: string) => void;
}

export function DpdpConsentRegistrationBox({
  patientName,
  phone,
  ageYears,
  patientId,
  guardianName: propGuardianName,
  guardianRelation: propGuardianRelation,
  guardianMobile: propGuardianMobile,
  onVerified,
}: Props) {
  const isMinor = typeof ageYears === 'number' && !Number.isNaN(ageYears) && ageYears < 18;
  const [localGuardianName, setLocalGuardianName] = useState('');
  const [localGuardianRelation, setLocalGuardianRelation] = useState('');
  const [localGuardianMobile, setLocalGuardianMobile] = useState('');

  const effectiveGuardianName = (propGuardianName ?? localGuardianName).trim();
  const effectiveGuardianRelation = (propGuardianRelation ?? localGuardianRelation).trim();
  const effectiveGuardianMobile = (propGuardianMobile ?? localGuardianMobile).trim();

  const [notices, setNotices] = useState<ConsentNoticeVersion[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [language, setLanguage] = useState<'en' | 'ta'>('en');
  const [showFullNotice, setShowFullNotice] = useState(true);
  const [affirmativeChecked, setAffirmativeChecked] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [otp, setOtp] = useState('');

  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<{
    token: string;
    consentUrl: string;
    mobileMasked: string;
    devOtpPreview?: string;
  } | null>(null);
  const [verified, setVerified] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    consentApi
      .getNotices()
      .then((list) => setNotices(list || []))
      .catch(() => setNotices([]));
  }, []);

  useEffect(() => {
    if (!session?.token || verified) return;
    const timer = window.setInterval(async () => {
      try {
        const status = await consentApi.getOtpStatus(session.token);
        if (status.verified) {
          setVerified(true);
          onVerified(session.token);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [session?.token, verified, onVerified]);

  const activeNotice = notices.find((n) => n.language === language) || notices[0];
  const targetMobile = phone.trim() || (isMinor ? effectiveGuardianMobile : '');

  const handleSendOtp = async () => {
    if (!targetMobile) {
      setError(
        isMinor
          ? 'Enter patient or guardian mobile number first to send the WhatsApp consent OTP.'
          : 'Enter patient mobile number first to send the WhatsApp consent OTP.',
      );
      return;
    }
    if (isMinor && (!effectiveGuardianName || !effectiveGuardianRelation || !effectiveGuardianMobile)) {
      setError(
        'Guardian Name, Relation, and Guardian Mobile Number are mandatory for patients under 18 years.',
      );
      return;
    }
    setSending(true);
    setError(null);
    setVerified(false);
    setOtp('');
    try {
      const res = await consentApi.sendOtp({
        mobileNumber: targetMobile,
        patientId,
        patientName: patientName.trim() || undefined,
        ageYears,
        isMinor,
        guardianName: isMinor ? effectiveGuardianName : undefined,
        guardianRelation: isMinor ? effectiveGuardianRelation : undefined,
        guardianMobile: isMinor ? effectiveGuardianMobile : undefined,
        originUrl: window.location.origin,
      });
      setSession({
        token: res.token,
        consentUrl: res.consentUrl,
        mobileMasked: res.mobileMasked,
        devOtpPreview: res.devOtpPreview,
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to send WhatsApp consent OTP');
    } finally {
      setSending(false);
    }
  };

  const handleVerifyInline = async () => {
    if (!session?.token) return;
    if (!affirmativeChecked) {
      setError('Patient must personally read the Privacy Notice and check the consent box before verifying OTP.');
      return;
    }
    if (otp.trim().length < 4) {
      setError('Enter the 6-digit OTP sent on WhatsApp.');
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const res = await fetchWithRetry(
        `/api/consent/public/session/${encodeURIComponent(session.token)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            otp: otp.trim(),
            language,
            affirmativeChecked,
            marketingOptIn,
            captureMethod: isMinor ? 'GUARDIAN_SCREEN_WHATSAPP_OTP' : 'PATIENT_SCREEN_WHATSAPP_OTP',
            ...(isMinor
              ? {
                  guardianName: effectiveGuardianName,
                  guardianRelation: effectiveGuardianRelation,
                  guardianMobile: effectiveGuardianMobile,
                }
              : {}),
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'OTP verification failed');
      setVerified(true);
      onVerified(session.token);
    } catch (err: any) {
      setError(err?.message || 'OTP verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handleCopy = () => {
    if (!session?.consentUrl) return;
    navigator.clipboard.writeText(session.consentUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const handleCheckNow = async () => {
    if (!session?.token) return;
    try {
      const status = await consentApi.getOtpStatus(session.token);
      if (status.verified) {
        setVerified(true);
        onVerified(session.token);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not check status');
    }
  };

  return (
    <section className="rounded-xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-sky-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            DPDP Act Patient Consent &amp; Privacy Notice (WhatsApp OTP)
          </h3>
          <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            Optional
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {expanded && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 ${
                  language === 'en' ? 'bg-sky-600 text-white font-semibold' : 'text-slate-600'
                }`}
              >
                <Globe className="h-3 w-3" /> English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`px-2.5 py-1 rounded-md ${
                  language === 'ta' ? 'bg-sky-600 text-white font-semibold' : 'text-slate-600'
                }`}
              >
                தமிழ்
              </button>
            </div>
          )}

          {verified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" /> Consent Accepted &amp; OTP Verified
            </span>
          ) : session ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              <Loader2 className="h-3 w-3 animate-spin" /> Waiting for Consent &amp; OTP
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => setExpanded((p) => !p)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {expanded ? 'Hide' : 'Capture Consent'}
          </button>
        </div>
      </div>

      {!expanded ? null : (
        <div className="space-y-3.5">

      {/* Show inline guardian inputs only if parent form did not pass them */}
      {isMinor && !verified && propGuardianName === undefined && (
        <div className="rounded-lg border border-indigo-200 bg-white p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
            <UserCheck className="h-3.5 w-3.5" />
            Minor (&lt; 18 yrs) — Parent / Legal Guardian Details Required
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={localGuardianName}
              onChange={(e) => setLocalGuardianName(e.target.value)}
              placeholder="Guardian Name *"
              className="input text-sm"
            />
            <input
              type="text"
              value={localGuardianRelation}
              onChange={(e) => setLocalGuardianRelation(e.target.value)}
              placeholder="Relation (e.g. Mother) *"
              className="input text-sm"
            />
            <input
              type="tel"
              value={localGuardianMobile}
              onChange={(e) => setLocalGuardianMobile(e.target.value)}
              placeholder="Guardian Number *"
              className="input text-sm"
            />
          </div>
        </div>
      )}

      {/* Privacy Notice + Unchecked Consent Checkboxes */}
      {activeNotice && !verified && (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              {activeNotice.title} (v{activeNotice.version})
            </span>
            <button
              type="button"
              onClick={() => setShowFullNotice((p) => !p)}
              className="text-xs font-medium text-sky-600 hover:underline"
            >
              {showFullNotice ? 'Hide Notice' : 'Read Privacy Notice'}
            </button>
          </div>

          {showFullNotice && (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
              {activeNotice.noticeBody}
            </div>
          )}

          {/* Mandatory Affirmative Consent Checkbox (NEVER pre-selected) */}
          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3 cursor-pointer hover:border-sky-400">
            <input
              type="checkbox"
              checked={affirmativeChecked}
              onChange={(e) => setAffirmativeChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0"
            />
            <div className="space-y-0.5">
              <span className="block text-xs font-medium text-slate-800 leading-relaxed">
                {activeNotice.statementText}
              </span>
              <span className="block text-[11px] text-amber-700">
                * Patient (or Guardian if &lt;18) must personally check this box. Staff must not check on their behalf.
              </span>
            </div>
          </label>

          {/* Separate Optional Marketing Checkbox */}
          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => setMarketingOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0"
            />
            <span className="text-[11px] text-slate-600 leading-relaxed">
              {language === 'ta'
                ? '(விருப்பம்) மருத்துவமனை முகாம்கள் மற்றும் விளம்பரத் தகவல்களைப் பெற ஒப்புக்கொள்கிறேன்.'
                : '(Optional) I consent to receive marketing and promotional communications from the hospital (separate from healthcare).'}
            </span>
          </label>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {!verified && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSendOtp}
            disabled={sending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            {session ? 'Resend Consent OTP' : 'Send Consent OTP (WhatsApp)'}
          </button>

          {session && (
            <>
              <a
                href={session.consentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Patient Screen
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copied' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={handleCheckNow}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Check Status
              </button>
            </>
          )}
        </div>
      )}

      {session && !verified && (
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-white p-3">
          <div className="rounded border border-slate-100 overflow-hidden">
            <QrCodeDataUrl value={session.consentUrl} size={96} />
          </div>
          <div className="text-xs text-slate-600 space-y-2 flex-1 min-w-[220px]">
            <p>
              WhatsApp Privacy Notice &amp; OTP sent to <strong>{session.mobileMasked}</strong>.
              {session.devOtpPreview && (
                <span className="ml-2 inline-block rounded bg-amber-100 px-2 py-0.5 font-mono text-amber-900">
                  Local Dev Mock OTP: <strong>{session.devOtpPreview}</strong>
                </span>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit OTP"
                className="w-40 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm tracking-widest text-slate-900"
              />
              <button
                type="button"
                disabled={verifying || !affirmativeChecked || otp.trim().length < 4}
                onClick={handleVerifyInline}
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {verifying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Verify OTP &amp; Accept Consent
              </button>
            </div>
          </div>
        </div>
      )}
        </div>
      )}
    </section>
  );
}
