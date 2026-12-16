import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import { whatsappApi, type WhatsappMonitorMessage, type WhatsappMonitorResponse } from '../../services/whatsapp';

const STATUS_BADGE: Record<string, string> = {
  QUEUED: 'bg-slate-100 text-slate-700',
  SENT: 'bg-blue-100 text-blue-700',
  DELIVERED: 'bg-emerald-100 text-emerald-700',
  READ: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-rose-100 text-rose-700',
};

function formatDateTime(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatPhone(value: string) {
  if (!value) return '—';
  const digits = value.replace(/^91(?=\d{10}$)/, '');
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  return value;
}

export function WhatsappMonitorPage() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<WhatsappMonitorResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const load = async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setIsLoading(true);
    setError(null);
    try {
      const res = await whatsappApi.getMonitor({
        page,
        limit: 20,
        status: status || undefined,
        search: appliedSearch.trim() || undefined,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load WhatsApp delivery data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status, appliedSearch]);

  const applySearch = () => {
    setPage(1);
    setAppliedSearch(search);
  };

  const resetFilters = () => {
    setSearch('');
    setAppliedSearch('');
    setStatus('');
    setPage(1);
  };

  const handleResend = async (message: WhatsappMonitorMessage) => {
    if (!message.invoiceId) return;
    setResendingId(message.id);
    setError(null);
    setNotice(null);
    try {
      await whatsappApi.sendInvoiceBill(message.invoiceId);
      setNotice(`Invoice PDF sent again to ${formatPhone(message.to)}.`);
      await load({ silent: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resend failed');
      await load({ silent: true });
    } finally {
      setResendingId(null);
    }
  };

  const summary = data?.summary;
  const messages = data?.data || [];
  const meta = data?.meta;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <MessageSquare className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">WhatsApp Delivery Monitor</h1>
            <p className="text-sm text-gray-500">
              Track invoice PDFs sent to patients on WhatsApp. Resend failed messages.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/settings" className="btn-secondary px-3 py-2 text-xs">
            WhatsApp settings
          </Link>
          <button
            type="button"
            onClick={() => load()}
            disabled={isLoading}
            className="btn-primary px-4 py-2 text-xs"
          >
            {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Refresh
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-gray-500">Total messages</p>
            <p className="text-xl font-bold text-gray-900">{summary?.total ?? 0}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-gray-500">Queued</p>
            <p className="text-xl font-bold text-gray-900">{summary?.queued ?? 0}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Send className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-gray-500">Sent</p>
            <p className="text-xl font-bold text-gray-900">{summary?.sent ?? 0}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-gray-500">Delivered / Read</p>
            <p className="text-xl font-bold text-gray-900">
              {(summary?.delivered ?? 0) + (summary?.read ?? 0)}
            </p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <XCircle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-gray-500">Failed</p>
            <p className="text-xl font-bold text-gray-900">{summary?.failed ?? 0}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* Filters + table */}
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-gray-100 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { value: '', label: 'All' },
              { value: 'SENT', label: 'Sent' },
              { value: 'DELIVERED', label: 'Delivered' },
              { value: 'READ', label: 'Read' },
              { value: 'FAILED', label: 'Failed' },
              { value: 'QUEUED', label: 'Queued' },
            ].map((option) => (
              <button
                key={option.value || 'all'}
                type="button"
                onClick={() => {
                  setStatus(option.value);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  status === option.value
                    ? 'bg-blue-600 text-white'
                    : 'border border-gray-200 bg-white text-gray-600 hover:border-blue-300 hover:text-blue-700'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search patient, phone, invoice..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && applySearch()}
                className="input pl-9 text-sm"
              />
            </div>
            <button type="button" onClick={applySearch} className="btn-secondary px-3 py-1.5 text-xs">
              Search
            </button>
            <button type="button" onClick={resetFilters} className="btn-secondary px-3 py-1.5 text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="whitespace-nowrap px-3 py-3">When</th>
                <th className="whitespace-nowrap px-3 py-3">Patient</th>
                <th className="whitespace-nowrap px-3 py-3">Invoice</th>
                <th className="whitespace-nowrap px-3 py-3">To</th>
                <th className="whitespace-nowrap px-3 py-3">Status</th>
                <th className="whitespace-nowrap px-3 py-3">Reason / details</th>
                <th className="whitespace-nowrap px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={`skeleton-${i}`} className="border-b border-slate-100">
                    <td colSpan={7} className="px-3 py-3">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : messages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-medium text-slate-700">No WhatsApp bill messages found</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Send an invoice PDF on WhatsApp from the invoice page. Messages will appear here.
                    </p>
                  </td>
                </tr>
              ) : (
                messages.map((m) => {
                  const badge = STATUS_BADGE[m.status] || 'bg-slate-100 text-slate-700';
                  return (
                    <tr key={m.id} className="border-b border-slate-100 last:border-b-0 hover:bg-blue-50/40">
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">
                        {formatDateTime(m.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        {m.patient ? (
                          <Link to={`/patients/${m.patient.id}`} className="font-medium text-blue-700 hover:underline">
                            {m.patient.name}
                          </Link>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                        {m.patient?.patientNumber && (
                          <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                            {m.patient.patientNumber}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        {m.invoice ? (
                          <Link
                            to={`/billing/${m.invoice.id}`}
                            className="font-mono text-xs font-semibold text-blue-700 hover:underline"
                          >
                            {m.invoice.invoiceNumber}
                          </Link>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-700">
                        {formatPhone(m.to)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badge}`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="max-w-[16rem] px-3 py-2.5 text-xs text-slate-600">
                        {m.status === 'FAILED' ? (
                          <span className="text-rose-700" title={m.failureReason || ''}>
                            {m.failureReason || 'Unknown failure'}
                          </span>
                        ) : (
                          <span className="text-slate-500">
                            {m.mediaFilename || m.type.replace('_', ' ').toLowerCase()}
                            {m.sentAt ? ` · sent ${formatDateTime(m.sentAt)}` : ''}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        {m.invoiceId ? (
                          <button
                            type="button"
                            onClick={() => handleResend(m)}
                            disabled={resendingId === m.id}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                              m.status === 'FAILED'
                                ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 hover:bg-rose-100'
                                : 'border border-gray-200 bg-white text-gray-600 hover:border-blue-300 hover:text-blue-700'
                            }`}
                          >
                            {resendingId === m.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5" />
                            )}
                            {m.status === 'FAILED' ? 'Send again' : 'Resend'}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.total > 0 && (
          <div className="flex flex-col items-center justify-between gap-2 border-t border-gray-100 bg-gray-50/70 px-4 py-3 text-xs text-gray-600 sm:flex-row">
            <span>
              Showing <strong className="text-gray-800">{(meta.page - 1) * meta.limit + 1}</strong> to{' '}
              <strong className="text-gray-800">{Math.min(meta.page * meta.limit, meta.total)}</strong> of{' '}
              <strong className="text-gray-800">{meta.total}</strong> messages
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary px-3 py-1 text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-1 font-medium">
                Page {meta.page} of {meta.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                className="btn-secondary px-3 py-1 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
