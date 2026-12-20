import { useEffect, useState } from 'react';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { auditApi, type AuditLog } from '../../services/admin';
import { formatDateTime } from '../../lib/format';
import {
  EmptyState,
  FilterBar,
  PageHeader,
  StatusBadge,
  TableSkeleton,
  inferStatusTone,
} from '../../components/ui';

export function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [topActions, setTopActions] = useState<Array<{ action: string; count: number }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [list, stats] = await Promise.all([
        auditApi.list({ page, action: action || undefined, entityType: entityType || undefined }),
        auditApi.stats(),
      ]);
      setLogs(list.data);
      setTotal(list.meta.total);
      setTopActions(stats.topActions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit log');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, [page]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        subtitle={`${total} events recorded`}
        icon={<ShieldCheck className="w-6 h-6 text-indigo-600" />}
      />

      {topActions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {topActions.slice(0, 8).map((item) => (
            <button
              key={item.action}
              type="button"
              className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                action === item.action
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                  : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
              }`}
              onClick={() => { setAction(item.action === action ? '' : item.action); setPage(1); }}
            >
              {item.action} ({item.count})
            </button>
          ))}
        </div>
      )}

      <FilterBar>
        <input className="input flex-1 min-w-[200px]" placeholder="Action (e.g. INVOICE_CREATED)" value={action} onChange={(e) => setAction(e.target.value)} />
        <input className="input flex-1 min-w-[180px]" placeholder="Entity type" value={entityType} onChange={(e) => setEntityType(e.target.value)} />
        <button type="button" className="btn-primary" onClick={() => { setPage(1); load(); }}>Filter</button>
      </FilterBar>

      {error && <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2"><AlertCircle className="w-5 h-5" />{error}</div>}

      {isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : logs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ShieldCheck className="w-5 h-5" />}
            title="No matching audit events"
            description="Adjust the action or entity filters above."
          />
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-[var(--surface-muted)] text-left text-xs uppercase text-[var(--muted)] border-b border-[var(--border)]">
              <tr>
                <th className="p-3">When</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Action</th>
                <th className="p-3">Entity</th>
                <th className="p-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="p-3 whitespace-nowrap text-[var(--muted)]">{formatDateTime(log.createdAt)}</td>
                  <td className="p-3 text-[var(--text)]">{log.actor?.name || log.actor?.email || 'System'}</td>
                  <td className="p-3 font-medium text-[var(--text)]">{log.action}</td>
                  <td className="p-3 text-[var(--muted)]">{[log.entityType, log.entityId].filter(Boolean).join(' / ') || '—'}</td>
                  <td className="p-3">
                    <StatusBadge tone={inferStatusTone(log.result)}>{log.result}</StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
        <button type="button" className="btn-secondary" onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>
    </div>
  );
}
