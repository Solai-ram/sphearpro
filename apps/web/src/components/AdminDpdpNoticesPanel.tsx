import { useEffect, useState } from 'react';
import { CheckCircle2, Globe, Loader2, ShieldCheck } from 'lucide-react';
import { consentApi, type ConsentNoticeVersion } from '../services/consent';

export function AdminDpdpNoticesPanel() {
  const [notices, setNotices] = useState<ConsentNoticeVersion[]>([]);
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [version, setVersion] = useState('1.0');
  const [title, setTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [statementText, setStatementText] = useState('');
  const [lawfulBasesSummary, setLawfulBasesSummary] = useState('');
  const [grievanceOfficerName, setGrievanceOfficerName] = useState('');
  const [grievanceOfficerEmail, setGrievanceOfficerEmail] = useState('');
  const [grievanceOfficerPhone, setGrievanceOfficerPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadNotices = async (selectedLang: 'en' | 'ta') => {
    setLoading(true);
    try {
      const list = await consentApi.getNotices();
      setNotices(list);
      const current = list.find((n) => n.language === selectedLang) || list[0];
      if (current) {
        setVersion(current.version);
        setTitle(current.title);
        setNoticeBody(current.noticeBody);
        setStatementText(current.statementText);
        setLawfulBasesSummary(current.lawfulBasesSummary || '');
        setGrievanceOfficerName(current.grievanceOfficerName || '');
        setGrievanceOfficerEmail(current.grievanceOfficerEmail || '');
        setGrievanceOfficerPhone(current.grievanceOfficerPhone || '');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load DPDP Privacy Notices');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotices(lang);
  }, []);

  const switchLanguage = (nextLang: 'en' | 'ta') => {
    setLang(nextLang);
    setSavedMsg(null);
    const found = notices.find((n) => n.language === nextLang);
    if (found) {
      setVersion(found.version);
      setTitle(found.title);
      setNoticeBody(found.noticeBody);
      setStatementText(found.statementText);
      setLawfulBasesSummary(found.lawfulBasesSummary || '');
      setGrievanceOfficerName(found.grievanceOfficerName || '');
      setGrievanceOfficerEmail(found.grievanceOfficerEmail || '');
      setGrievanceOfficerPhone(found.grievanceOfficerPhone || '');
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      await consentApi.publishNotice({
        language: lang,
        version: version.trim(),
        title: title.trim(),
        noticeBody: noticeBody.trim(),
        statementText: statementText.trim(),
        lawfulBasesSummary: lawfulBasesSummary.trim() || undefined,
        grievanceOfficerName: grievanceOfficerName.trim() || undefined,
        grievanceOfficerEmail: grievanceOfficerEmail.trim() || undefined,
        grievanceOfficerPhone: grievanceOfficerPhone.trim() || undefined,
      });
      await loadNotices(lang);
      setSavedMsg(`Published ${lang.toUpperCase()} Privacy Notice v${version.trim()}`);
    } catch (err: any) {
      setError(err?.message || 'Failed to publish notice version');
    } finally {
      setSaving(false);
    }
  };

  return (
    <details className="card p-4 space-y-3">
      <summary className="cursor-pointer flex items-center justify-between gap-2 font-semibold text-sm text-gray-900">
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-sky-600" />
          DPDP Act Privacy Notice &amp; Consent Versions (English &amp; Tamil)
        </span>
        <span className="text-xs font-normal text-gray-500">Click to expand</span>
      </summary>

      {loading ? (
        <div className="py-4 flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading notices...
        </div>
      ) : (
        <div className="space-y-3 pt-2 border-t border-gray-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-gray-200 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => switchLanguage('en')}
                className={`px-3 py-1 rounded-md inline-flex items-center gap-1 ${
                  lang === 'en' ? 'bg-sky-600 text-white font-semibold' : 'text-gray-600'
                }`}
              >
                <Globe className="w-3.5 h-3.5" /> English
              </button>
              <button
                type="button"
                onClick={() => switchLanguage('ta')}
                className={`px-3 py-1 rounded-md ${
                  lang === 'ta' ? 'bg-sky-600 text-white font-semibold' : 'text-gray-600'
                }`}
              >
                தமிழ் (Tamil)
              </button>
            </div>
            <div className="text-xs text-gray-500">
              Update version number (e.g. <code>1.1</code>) when publishing material notice changes.
            </div>
          </div>

          {error && <div className="text-xs text-rose-600">{error}</div>}
          {savedMsg && (
            <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5" /> {savedMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <div>
              <label className="label">Version</label>
              <input className="input" value={version} onChange={(e) => setVersion(e.target.value)} />
            </div>
            <div className="sm:col-span-3">
              <label className="label">Notice Title</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="label">Privacy Notice Body</label>
            <textarea
              rows={5}
              className="input text-xs"
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
            />
          </div>

          <div>
            <label className="label">Affirmative Consent Statement</label>
            <textarea
              rows={2}
              className="input text-xs"
              value={statementText}
              onChange={(e) => setStatementText(e.target.value)}
            />
          </div>

          <div>
            <label className="label">Lawful Bases Summary (Non-Consent Statutory Processing)</label>
            <input
              className="input text-xs"
              value={lawfulBasesSummary}
              onChange={(e) => setLawfulBasesSummary(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div>
              <label className="label">Grievance Officer Name</label>
              <input
                className="input"
                value={grievanceOfficerName}
                onChange={(e) => setGrievanceOfficerName(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Grievance Officer Email</label>
              <input
                className="input"
                value={grievanceOfficerEmail}
                onChange={(e) => setGrievanceOfficerEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Grievance Officer Phone</label>
              <input
                className="input"
                value={grievanceOfficerPhone}
                onChange={(e) => setGrievanceOfficerPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handlePublish}
              className="btn-primary px-4 py-2 text-xs font-semibold"
            >
              {saving ? 'Publishing...' : `Publish ${lang.toUpperCase()} Notice`}
            </button>
          </div>
        </div>
      )}
    </details>
  );
}

