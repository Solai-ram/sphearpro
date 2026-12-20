import { useEffect, useState } from 'react';
import { AlertCircle, MessageSquare, RefreshCw } from 'lucide-react';
import { communicationApi, type CommunicationMessage } from '../../services/communication';
import {
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
  TableSkeleton,
  Tabs,
  inferStatusTone,
  toast,
} from '../../components/ui';

export function CommunicationPage() {
  const [messages, setMessages] = useState<CommunicationMessage[]>([]);
  const [metrics, setMetrics] = useState<{ waiting: number; active: number; completed: number; failed: number } | null>(null);
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [list, queue] = await Promise.all([
        communicationApi.getMessages({ status: status || undefined }),
        communicationApi.getMetrics().catch(() => null),
      ]);
      setMessages(list.data);
      setMetrics(queue);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load messages');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, [status]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communication"
        subtitle="WhatsApp reminders, invoices, and receipts"
        icon={<MessageSquare className="w-6 h-6 text-indigo-600" />}
        actions={
          <button type="button" className="btn-secondary" onClick={load}>
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh
          </button>
        }
      />

      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <StatCard label="Waiting" value={metrics.waiting} tone="neutral" />
          <StatCard label="Active" value={metrics.active} tone="info" />
          <StatCard label="Completed" value={metrics.completed} tone="success" />
          <StatCard label="Failed" value={metrics.failed} tone={metrics.failed > 0 ? 'danger' : 'neutral'} />
        </div>
      )}

      {error && <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2"><AlertCircle className="w-5 h-5" />{error}</div>}

      <Tabs
        variant="pill"
        items={[
          { id: '', label: 'All' },
          { id: 'QUEUED', label: 'Queued' },
          { id: 'SENT', label: 'Sent' },
          { id: 'DELIVERED', label: 'Delivered' },
          { id: 'READ', label: 'Read' },
          { id: 'FAILED', label: 'Failed' },
        ]}
        value={status}
        onChange={setStatus}
      />

      {isLoading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : messages.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<MessageSquare className="w-5 h-5" />}
            title="No messages yet"
            description="Create an invoice or trigger a clinic event to queue WhatsApp notifications."
          />
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead className="bg-[var(--surface-muted)] text-left text-xs uppercase text-[var(--muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">To</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Message</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {messages.map((m) => (
                <tr key={m.id} className="align-top hover:bg-[var(--surface-muted)]/60">
                  <td className="px-4 py-3 whitespace-nowrap text-[var(--muted)]">{new Date(m.createdAt).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-[var(--text)]">{m.patient?.name || '—'}</td>
                  <td className="px-4 py-3 text-[var(--muted)]">{m.type.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3 font-mono text-[var(--text)]">{m.to}</td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={inferStatusTone(m.status)}>{m.status}</StatusBadge>
                  </td>
                  <td className="px-4 py-3 max-w-md whitespace-pre-wrap text-[var(--text)]">{m.content}</td>
                  <td className="px-4 py-3 text-right">
                    {m.status === 'FAILED' && (
                      <button
                        type="button"
                        className="btn-ghost text-blue-600"
                        onClick={async () => {
                          await communicationApi.resend(m.id);
                          toast.success('Message requeued.');
                          await load();
                        }}
                      >
                        Resend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
