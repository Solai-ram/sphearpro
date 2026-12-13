import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  QrCode,
  Send,
  Unlink,
} from 'lucide-react';
import { whatsappApi, type WhatsappStatusResponse } from '../../services/whatsapp';

export function WhatsappLinkCard() {
  const [statusData, setStatusData] = useState<WhatsappStatusResponse | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [testPhone, setTestPhone] = useState('');
  const [testType, setTestType] = useState<'TEXT' | 'SAMPLE_BILL' | 'SAMPLE_REPORT'>('TEXT');
  const [testText, setTestText] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  const loadStatus = async () => {
    try {
      const s = await whatsappApi.getStatus();
      setStatusData(s);
      if (s.status === 'ready') {
        setQrCode(null);
        setLinking(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load WhatsApp status');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  useEffect(() => {
    if (!linking) return;
    const timer = setInterval(async () => {
      try {
        const s = await whatsappApi.getStatus();
        setStatusData(s);
        if (s.status === 'ready') {
          setQrCode(null);
          setLinking(false);
          setMessage('WhatsApp linked and ready.');
          return;
        }
        if (s.status === 'qr_ready') {
          const qr = await whatsappApi.getQr();
          if (qr.qrCode) setQrCode(qr.qrCode);
        }
      } catch {
        /* retry on next tick */
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [linking]);

  const handleLink = async () => {
    setError(null);
    setMessage(null);
    setLinking(true);
    try {
      const res = await whatsappApi.connect();
      if (res.status === 'ready') {
        await loadStatus();
        setLinking(false);
        setMessage(
          res.mocked
            ? 'WhatsApp linked in local mock mode (set OPENWA_API_KEY for live QR).'
            : 'WhatsApp is already connected.',
        );
        return;
      }
      if (res.status === 'qr_ready') {
        const qr = await whatsappApi.getQr();
        if (qr.qrCode) setQrCode(qr.qrCode);
      }
    } catch (err) {
      setLinking(false);
      setError(err instanceof Error ? err.message : 'Failed to start WhatsApp linking');
    }
  };

  const handleDisconnect = async () => {
    setError(null);
    setMessage(null);
    try {
      await whatsappApi.disconnect();
      setQrCode(null);
      setLinking(false);
      await loadStatus();
      setMessage('WhatsApp disconnected.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect WhatsApp');
    }
  };

  const toggleAutomation = async (
    field: 'whatsappAutoSendBills' | 'whatsappAutoSendReports',
    value: boolean,
  ) => {
    setError(null);
    try {
      const updated = await whatsappApi.updateAutomation({ [field]: value });
      setStatusData((prev) =>
        prev
          ? {
              ...prev,
              autoSendBills: updated.whatsappAutoSendBills,
              autoSendReports: updated.whatsappAutoSendReports,
            }
          : prev,
      );
      setMessage('WhatsApp automation settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update automation');
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPhone.trim()) return;
    setSendingTest(true);
    setError(null);
    setMessage(null);
    try {
      await whatsappApi.sendTest(testPhone.trim(), testType, testText.trim() || undefined);
      setMessage(`Test (${testType.replace('_', ' ')}) sent/queued to ${testPhone.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send test message');
    } finally {
      setSendingTest(false);
    }
  };

  const isConnected = statusData?.status === 'ready';

  return (
    <div className="card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="w-5 h-5 text-emerald-600" />
          <div>
            <h2 className="text-lg font-semibold text-gray-900">WhatsApp Integration (OpenWA)</h2>
            <p className="text-xs text-gray-500">
              Link your clinic WhatsApp by scanning a QR code to send bills and investigation reports automatically.
            </p>
          </div>
        </div>

        <span
          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
            isConnected
              ? 'bg-emerald-100 text-emerald-800'
              : linking
                ? 'bg-amber-100 text-amber-800'
                : 'bg-slate-100 text-slate-700'
          }`}
        >
          {loading ? 'Checking...' : isConnected ? 'Connected' : statusData?.status || 'Disconnected'}
        </span>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Connection / QR Code Section */}
      {!loading && statusData && !statusData.configured && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          OpenWA is not configured on this server yet. Set <code>OPENWA_BASE_URL</code> and{' '}
          <code>OPENWA_API_KEY</code> in <code>.env</code> (or run{' '}
          <code>ssh -L 2785:127.0.0.1:2785 root@200.234.45.171</code>) to scan a live QR code.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200">
        {isConnected ? (
          <div className="space-y-1">
            <p className="text-sm font-medium text-gray-900">
              Linked Number: <span className="font-mono">{statusData?.phoneNumber || 'Active'}</span>
            </p>
            {statusData?.mocked && (
              <p className="text-xs text-amber-700">
                Running in local mock mode (`OPENWA_API_KEY` not set). Messages log to API console.
              </p>
            )}
          </div>
        ) : (
          <div className="text-sm text-gray-600">
            {linking
              ? 'Waiting for QR code scan from your WhatsApp mobile app...'
              : 'Not linked yet. Click "Link WhatsApp" to generate a QR code.'}
          </div>
        )}

        <div className="flex gap-2">
          {!isConnected ? (
            <button
              type="button"
              onClick={handleLink}
              disabled={linking}
              className="btn-primary text-xs"
            >
              {linking ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <QrCode className="w-4 h-4 mr-1.5" />
              )}
              {linking ? 'Generating QR...' : 'Link WhatsApp'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDisconnect}
              className="btn-secondary text-xs text-red-700"
            >
              <Unlink className="w-3.5 h-3.5 mr-1" /> Disconnect
            </button>
          )}
        </div>
      </div>

      {qrCode && !isConnected && (
        <div className="flex flex-col items-center p-4 border rounded-xl bg-white space-y-2">
          <p className="text-xs font-medium text-gray-700">
            Open WhatsApp → Linked Devices → Link a Device and scan this QR code:
          </p>
          <img src={qrCode} alt="Scan with WhatsApp" className="w-56 h-56 border rounded-lg" />
        </div>
      )}

      {/* Automation Toggles */}
      <div className="space-y-3 pt-2 border-t border-gray-100">
        <h3 className="text-sm font-semibold text-gray-900">Automation Rules</h3>
        <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-gray-200 cursor-pointer hover:bg-gray-50">
          <div>
            <p className="text-sm font-medium text-gray-900">Auto-send Patient Bills & Payment Receipts</p>
            <p className="text-xs text-gray-500">
              Automatically send itemized bill / payment receipt on WhatsApp when an invoice or payment is recorded.
            </p>
          </div>
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={Boolean(statusData?.autoSendBills)}
            onChange={(e) => toggleAutomation('whatsappAutoSendBills', e.target.checked)}
          />
        </label>

        <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-gray-200 cursor-pointer hover:bg-gray-50">
          <div>
            <p className="text-sm font-medium text-gray-900">Auto-send Investigation & Lab Reports</p>
            <p className="text-xs text-gray-500">
              Automatically send Audiograms, Lab Reports, Therapy Assessments, and Prescriptions when uploaded.
            </p>
          </div>
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={Boolean(statusData?.autoSendReports)}
            onChange={(e) => toggleAutomation('whatsappAutoSendReports', e.target.checked)}
          />
        </label>
      </div>

      {/* Test Option */}
      <form onSubmit={handleSendTest} className="space-y-3 pt-3 border-t border-gray-100">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Test Option</h3>
          <p className="text-xs text-gray-500">
            Enter a WhatsApp number and choose what to test (Text message, Sample Bill, or Sample Investigation Report PDF).
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            required
            className="input text-xs"
            placeholder="Phone number (e.g. 9876543210)"
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
          />
          <select
            className="input text-xs"
            value={testType}
            onChange={(e) => setTestType(e.target.value as 'TEXT' | 'SAMPLE_BILL' | 'SAMPLE_REPORT')}
          >
            <option value="TEXT">Text Message</option>
            <option value="SAMPLE_BILL">Sample Bill / Receipt</option>
            <option value="SAMPLE_REPORT">Sample Report (PDF)</option>
          </select>
          <button type="submit" disabled={sendingTest || !testPhone.trim()} className="btn-primary text-xs">
            <Send className="w-3.5 h-3.5 mr-1" /> {sendingTest ? 'Sending...' : 'Send Test'}
          </button>
        </div>
        <input
          className="input w-full text-xs"
          placeholder="Optional custom message / caption (leave blank for default)"
          value={testText}
          onChange={(e) => setTestText(e.target.value)}
        />
      </form>
    </div>
  );
}

