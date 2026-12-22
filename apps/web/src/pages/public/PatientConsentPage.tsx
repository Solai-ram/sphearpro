import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Globe, Loader2, ShieldCheck, UserCheck } from 'lucide-react';
import { fetchWithRetry } from '../../lib/api';

interface NoticeItem {
  id: string;
  version: string;
  language: 'en' | 'ta';
  title: string;
  noticeBody: string;
  statementText: string;
  lawfulBasesSummary?: string | null;
  grievanceOfficerName?: string | null;
  grievanceOfficerEmail?: string | null;
  grievanceOfficerPhone?: string | null;
}

interface SessionData {
  clinic: { id: string; name: string; phone?: string | null; email?: string | null };
  patientName?: string | null;
  mobileMasked: string;
  isMinor: boolean;
  guardianName?: string | null;
  guardianRelation?: string | null;
  expiresAt: string;
  expired: boolean;
  verified: boolean;
  notices: NoticeItem[];
}

export function PatientConsentPage() {
  const { token } = useParams<{ token: string }>();
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [language, setLanguage] = useState<'en' | 'ta'>('en');
  const [affirmativeChecked, setAffirmativeChecked] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [otp, setOtp] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('');
  const [guardianMobile, setGuardianMobile] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    noticeVersion: string;
    otpVerifiedAt: string;
  } | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetchWithRetry(`/api/consent/public/session/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Unable to load consent session');
        setSession(data);
        if (data.guardianName) setGuardianName(data.guardianName);
        if (data.guardianRelation) setGuardianRelation(data.guardianRelation);
      })
      .catch((err: any) => setError(err?.message || 'Unable to load consent session'))
      .finally(() => setLoading(false));
  }, [token]);

  const activeNotice =
    session?.notices.find((n) => n.language === language) || session?.notices[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!affirmativeChecked) {
      setError(
        language === 'ta'
          ? 'தயவுசெய்து தனியுரிமை அறிவிப்பைப் படித்து ஒப்புதல் பெட்டியைத் தேர்ந்தெடுக்கவும்.'
          : 'Please read the Privacy Notice and check the consent box before verifying OTP.',
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetchWithRetry(`/api/consent/public/session/${encodeURIComponent(token)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          otp: otp.trim(),
          language,
          affirmativeChecked,
          marketingOptIn,
          ...(session?.isMinor
            ? {
                guardianName: guardianName.trim(),
                guardianRelation: guardianRelation.trim(),
                guardianMobile: guardianMobile.trim() || undefined,
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to verify OTP');
      setSubmittedResult({
        noticeVersion: data.noticeVersion,
        otpVerifiedAt: data.otpVerifiedAt,
      });
    } catch (err: any) {
      setError(err?.message || 'OTP verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex items-center gap-2 text-slate-600 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-sky-600" />
          Loading Privacy Notice...
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 bg-white p-6 text-center space-y-3 shadow-sm">
          <AlertCircle className="h-10 w-10 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Consent Link Unavailable</h1>
          <p className="text-sm text-slate-600">{error || 'This consent link is invalid or has expired.'}</p>
        </div>
      </div>
    );
  }

  if (submittedResult || session.verified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-lg w-full rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {language === 'ta' ? 'ஒப்புதல் & OTP சரிபார்ப்பு முடிந்தது' : 'Consent Recorded & OTP Verified'}
          </h1>
          <p className="text-sm text-slate-600">
            {language === 'ta'
              ? `${session.clinic.name} மருத்துவமனையில் உங்கள் தனியுரிமை ஒப்புதல் வெற்றிகரமாகப் பதிவு செய்யப்பட்டது.`
              : `Your DPDP privacy consent for ${session.clinic.name} has been recorded. You may now return this screen to the front-office desk or close this page.`}
          </p>
          {submittedResult && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
              <div>Notice Version: <strong>v{submittedResult.noticeVersion}</strong></div>
              <div>Verified At: <strong>{new Date(submittedResult.otpVerifiedAt).toLocaleString()}</strong></div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="bg-slate-900 text-white px-5 py-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-sky-400 shrink-0" />
            <div>
              <div className="text-xs uppercase tracking-wider text-sky-300 font-semibold">
                DPDP Act, 2023 • Patient Consent
              </div>
              <h1 className="text-base sm:text-lg font-bold">{session.clinic.name}</h1>
            </div>
          </div>

          <div className="inline-flex rounded-lg bg-slate-800 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-3 py-1 rounded-md transition flex items-center gap-1 ${
                language === 'en' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" /> English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('ta')}
              className={`px-3 py-1 rounded-md transition ${
                language === 'ta' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              தமிழ்
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs text-slate-700">
            <span>
              {session.patientName ? (
                <>Patient: <strong>{session.patientName}</strong> • </>
              ) : null}
              Mobile: <strong>{session.mobileMasked}</strong>
            </span>
            {activeNotice && <span>Notice v{activeNotice.version}</span>}
          </div>

          {session.expired && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800">
              This OTP has expired. Please ask front-office staff to resend a fresh OTP.
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {activeNotice && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">{activeNotice.title}</h2>
              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {activeNotice.noticeBody}
              </div>
              {activeNotice.lawfulBasesSummary && (
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600">
                  <strong className="text-slate-800">Lawful Basis:</strong> {activeNotice.lawfulBasesSummary}
                </div>
              )}
              {(activeNotice.grievanceOfficerName || activeNotice.grievanceOfficerEmail || activeNotice.grievanceOfficerPhone) && (
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600">
                  <strong className="text-slate-800">Grievance Officer:</strong>{' '}
                  {[activeNotice.grievanceOfficerName, activeNotice.grievanceOfficerPhone, activeNotice.grievanceOfficerEmail]
                    .filter(Boolean)
                    .join(' • ')}
                </div>
              )}
            </div>
          )}

          {session.isMinor && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-800">
                <UserCheck className="h-4 w-4" />
                {language === 'ta'
                  ? 'பெற்றோர் / சட்டப்பூர்வ பாதுகாவலர் ஒப்புதல் (< 18 வயது)'
                  : 'Parent / Legal Guardian Consent (Patient < 18 yrs)'}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="Guardian Full Name *"
                  className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <input
                  type="text"
                  required
                  value={guardianRelation}
                  onChange={(e) => setGuardianRelation(e.target.value)}
                  placeholder="Relationship (e.g. Mother) *"
                  className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <input
                  type="tel"
                  value={guardianMobile}
                  onChange={(e) => setGuardianMobile(e.target.value)}
                  placeholder="Guardian Mobile (optional)"
                  className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>
          )}

          {/* Mandatory Healthcare Processing Consent (NEVER pre-selected) */}
          <label className="flex items-start gap-3 rounded-xl border-2 border-slate-200 bg-white p-4 cursor-pointer hover:border-sky-400 transition">
            <input
              type="checkbox"
              checked={affirmativeChecked}
              onChange={(e) => setAffirmativeChecked(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0"
            />
            <span className="text-sm text-slate-800 leading-relaxed font-medium">
              {activeNotice?.statementText}
            </span>
          </label>

          {/* Separate Optional Marketing & Promotional Consent */}
          <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => setMarketingOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0"
            />
            <span className="text-xs text-slate-600 leading-relaxed">
              {language === 'ta'
                ? '(விருப்பம்) மருத்துவமனை முகாம்கள், சுகாதார விழிப்புணர்வு மற்றும் விளம்பரத் தகவல்களைப் பெற ஒப்புக்கொள்கிறேன். (மருத்துவ சிகிச்சைக்கு இது கட்டாயமில்லை.)'
                : '(Optional) I consent to receive promotional, health camp, and awareness communications from the hospital. This is separate and not required for medical care.'}
            </span>
          </label>

          <div className="space-y-2 pt-1">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
              {language === 'ta'
                ? `உங்கள் கைபேசிக்கு (${session.mobileMasked}) அனுப்பப்பட்ட 6-இலக்க OTP`
                : `Enter 6-Digit OTP sent to ${session.mobileMasked}`}
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="sm:w-48 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center font-mono text-lg tracking-[0.25em] text-slate-900 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || session.expired || !affirmativeChecked || otp.length < 4}
                className="flex-1 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {language === 'ta' ? 'ஒப்புதல் & OTP உறுதிசெய்' : 'Verify OTP & Give Consent'}
              </button>
            </div>
            {!affirmativeChecked && (
              <p className="text-[11px] text-amber-700">
                {language === 'ta'
                  ? 'OTP சரிபார்க்கும் முன் மேலுள்ள ஒப்புதல் பெட்டியைத் தேர்ந்தெடுக்க வேண்டும்.'
                  : 'You must personally check the consent statement above before verifying the OTP.'}
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

