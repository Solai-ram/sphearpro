import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Globe, Loader2, ShieldCheck } from 'lucide-react';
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
  publishedAt: string;
}

export function PublicPrivacyNoticePage() {
  const { clinicId } = useParams<{ clinicId: string }>();
  const [clinicName, setClinicName] = useState('');
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [language, setLanguage] = useState<'en' | 'ta'>('en');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clinicId) return;
    fetchWithRetry(`/api/consent/public/notice/${encodeURIComponent(clinicId)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Unable to load Privacy Notice');
        setClinicName(data.clinic?.name || 'Hospital');
        setNotices(data.notices || []);
      })
      .catch((err: any) => setError(err?.message || 'Unable to load Privacy Notice'))
      .finally(() => setLoading(false));
  }, [clinicId]);

  const activeNotice = notices.find((n) => n.language === language) || notices[0];

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-sky-400" />
            <div>
              <div className="text-xs uppercase tracking-wider text-sky-300 font-semibold">
                DPDP Act, 2023 • Privacy Notice
              </div>
              <h1 className="text-lg font-bold">{clinicName}</h1>
            </div>
          </div>
          <div className="inline-flex rounded-lg bg-slate-800 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-3 py-1 rounded-md flex items-center gap-1 ${
                language === 'en' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              <Globe className="h-3.5 w-3.5" /> English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('ta')}
              className={`px-3 py-1 rounded-md ${
                language === 'ta' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              தமிழ்
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {error && <div className="text-sm text-rose-600">{error}</div>}
          {activeNotice && (
            <>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Version {activeNotice.version}</span>
                <span>Published {new Date(activeNotice.publishedAt).toLocaleDateString()}</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900">{activeNotice.title}</h2>
              <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {activeNotice.noticeBody}
              </div>
              {activeNotice.lawfulBasesSummary && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700">
                  <strong>Lawful Bases:</strong> {activeNotice.lawfulBasesSummary}
                </div>
              )}
              {(activeNotice.grievanceOfficerName || activeNotice.grievanceOfficerEmail || activeNotice.grievanceOfficerPhone) && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700">
                  <strong>Grievance Officer:</strong>{' '}
                  {[activeNotice.grievanceOfficerName, activeNotice.grievanceOfficerPhone, activeNotice.grievanceOfficerEmail]
                    .filter(Boolean)
                    .join(' • ')}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

