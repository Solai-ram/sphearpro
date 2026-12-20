import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Loader2,
  Search,
  Users,
  Wallet,
  Banknote,
  Smartphone,
  CreditCard,
} from 'lucide-react';
import { HospitalReportQueryBar, type ReportDateRange } from '../../components/reports/HospitalReportQueryBar';
import { cashDrawerApi, type UserCollectionReportResponse } from '../../services/cashDrawer';
import { PageHeader } from '../../components/ui';

function toIso(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function money(value?: number | string | null) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtDateTime(val?: string | null) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const CATEGORY_LABEL: Record<string, string> = {
  ALL: 'All categories',
  OP_VISIT: 'OP / Consultation',
  THERAPY_PACKAGE: 'Therapy Package',
  THERAPY_SESSION: 'Therapy Session',
  LAB_TEST: 'Audio / Lab',
  PRODUCT: 'Product / Device',
  OTHER: 'Other',
};

const METHOD_LABEL: Record<string, string> = {
  ALL: 'All modes',
  CASH: 'Cash',
  UPI: 'UPI',
  CARD: 'Card',
  NET_BANKING: 'Net Banking',
  WALLET: 'Wallet',
  OTHER: 'Other',
};

export function UserCollectionReportPage() {
  const today = toIso();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [userId, setUserId] = useState('ALL');
  const [method, setMethod] = useState('ALL');
  const [billableType, setBillableType] = useState('ALL');
  const [activeTab, setActiveTab] = useState<'summary' | 'transactions'>('summary');
  const [txSearch, setTxSearch] = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);

  const [data, setData] = useState<UserCollectionReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    setPage(1);
    cashDrawerApi
      .userCollectionReport({
        period: 'custom',
        startDate,
        endDate,
        userId,
        method,
        billableType,
      })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load user-wise collection report'))
      .finally(() => setLoading(false));
  }, [startDate, endDate, userId, method, billableType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReset = () => {
    setStartDate(today);
    setEndDate(today);
    setUserId('ALL');
    setMethod('ALL');
    setBillableType('ALL');
    setTxSearch('');
    setPage(1);
  };

  const filteredPayments = useMemo(() => {
    const list = data?.payments || [];
    const q = txSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.cashierName.toLowerCase().includes(q) ||
        p.patientName.toLowerCase().includes(q) ||
        p.patientNumber.toLowerCase().includes(q) ||
        p.invoiceNumber.toLowerCase().includes(q) ||
        (p.reference || '').toLowerCase().includes(q),
    );
  }, [data, txSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const pagedPayments = filteredPayments.slice((page - 1) * pageSize, page * pageSize);

  const handleExportCsv = () => {
    if (!data) return;
    if (activeTab === 'summary') {
      const headers = [
        'User Name',
        'Role',
        'Receipts',
        'Cash',
        'UPI',
        'Card',
        'Other',
        'Gross Collected',
        'Refunds',
        'Net Collected',
        'Opening Float',
        'Counted Cash',
        'Variance',
        'Drawer Status',
      ];
      const rows = data.byUser.map((u) => {
        const other = u.byMethod.NET_BANKING + u.byMethod.WALLET + u.byMethod.OTHER;
        return [
          `"${u.userName}"`,
          `"${u.staffType || ''}"`,
          u.paymentCount,
          u.byMethod.CASH,
          u.byMethod.UPI,
          u.byMethod.CARD,
          other,
          u.grossCollected,
          u.refunded,
          u.netCollected,
          u.openingFloat,
          u.countedCash ?? '',
          u.variance ?? '',
          `"${u.drawerStatuses.join(' / ') || 'NO_SHIFT'}"`,
        ].join(',');
      });
      downloadCsv([headers.join(','), ...rows].join('\n'), `USER_COLLECTION_SUMMARY_${startDate}_TO_${endDate}.csv`);
    } else {
      const headers = [
        'Date & Time',
        'Cashier',
        'Invoice #',
        'Patient #',
        'Patient Name',
        'Category',
        'Mode',
        'Reference',
        'Amount',
      ];
      const rows = filteredPayments.map((p) =>
        [
          `"${fmtDateTime(p.paidAt)}"`,
          `"${p.cashierName}"`,
          `"${p.invoiceNumber}"`,
          `"${p.patientNumber}"`,
          `"${p.patientName}"`,
          `"${p.categories.map((c) => CATEGORY_LABEL[c] || c).join(' + ')}"`,
          `"${p.method}"`,
          `"${p.reference || ''}"`,
          p.amount,
        ].join(','),
      );
      downloadCsv([headers.join(','), ...rows].join('\n'), `USER_COLLECTION_TRANSACTIONS_${startDate}_TO_${endDate}.csv`);
    }
  };

  function downloadCsv(content: string, filename: string) {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  const maxUserNet = Math.max(1, ...(data?.byUser || []).map((u) => Math.max(0, u.netCollected)));

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <PageHeader
        title="User-Wise Collection & Reconciliation Report"
        subtitle="Collections attributed to each staff user across OP, Therapy, Audio & Billing with cash drawer variances."
        icon={<Users className="w-5 h-5 text-blue-600" />}
        className="print:hidden"
        actions={
          <Link to="/billing/cash-drawer" className="btn-secondary text-sm">
            <Wallet className="w-4 h-4 mr-1.5" /> Open Cash Drawer
          </Link>
        }
      />

      {/* Print-only title header */}
      <div className="hidden print:block border-b border-gray-300 pb-2 mb-3">
        <h2 className="text-lg font-bold text-gray-900">User-Wise Collection &amp; Cash Reconciliation Report</h2>
        <p className="text-xs text-gray-600">
          Period: {startDate} to {endDate} · Mode: {METHOD_LABEL[method]} · Category: {CATEGORY_LABEL[billableType]}
        </p>
      </div>

      <div className="print:hidden space-y-3">
        <HospitalReportQueryBar
          startDate={startDate}
          endDate={endDate}
          onDateChange={(range: ReportDateRange) => {
            setStartDate(range.startDate);
            setEndDate(range.endDate);
          }}
          onExecute={loadData}
          onReset={handleReset}
          isLoading={loading}
          onExportCsv={handleExportCsv}
          onPrint={() => window.print()}
          pageSize={activeTab === 'transactions' ? pageSize : undefined}
          onPageSizeChange={activeTab === 'transactions' ? (s) => { setPageSize(s); setPage(1); } : undefined}
        />

        {/* Extra Dimension Filters */}
        <div className="card p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label text-xs">User / Cashier</label>
            <select
              className="input py-1.5 text-sm"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            >
              <option value="ALL">All users</option>
              {(data?.users || []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} {u.staffType ? `(${u.staffType})` : ''}
                </option>
              ))}
              {data?.canViewAll && <option value="__UNATTRIBUTED__">System / Unassigned</option>}
            </select>
          </div>
          <div>
            <label className="label text-xs">Payment Mode</label>
            <select
              className="input py-1.5 text-sm"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            >
              {Object.entries(METHOD_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label text-xs">Service Category</label>
            <select
              className="input py-1.5 text-sm"
              value={billableType}
              onChange={(e) => setBillableType(e.target.value)}
            >
              {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
        </div>
      ) : data ? (
        <>
          {/* KPI Summary */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="card p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-gray-500">Net Collected</p>
              <p className="text-lg font-bold text-gray-900 mt-0.5">{money(data.summary.netCollected)}</p>
              <p className="text-[11px] text-gray-500">{data.summary.paymentCount} receipt(s)</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-gray-500 flex items-center gap-1">
                <Banknote className="w-3.5 h-3.5 text-emerald-600" /> Cash
              </p>
              <p className="text-lg font-bold text-emerald-700 mt-0.5">{money(data.summary.cashTotal)}</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-gray-500 flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-blue-600" /> UPI
              </p>
              <p className="text-lg font-bold text-blue-700 mt-0.5">{money(data.summary.upiTotal)}</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-gray-500 flex items-center gap-1">
                <CreditCard className="w-3.5 h-3.5 text-indigo-600" /> Card / Other
              </p>
              <p className="text-lg font-bold text-indigo-700 mt-0.5">
                {money(data.summary.cardTotal + data.summary.otherTotal)}
              </p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-gray-500">Refunds</p>
              <p className="text-lg font-bold text-red-600 mt-0.5">− {money(data.summary.refunded)}</p>
              <p className="text-[11px] text-gray-500">{data.summary.refundCount} refund(s)</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-gray-500">Drawer Variance</p>
              <p
                className={`text-lg font-bold mt-0.5 ${
                  Math.abs(data.summary.totalVariance) < 0.01
                    ? 'text-emerald-700'
                    : data.summary.totalVariance < 0
                      ? 'text-red-600'
                      : 'text-amber-600'
                }`}
              >
                {data.summary.totalVariance > 0 ? '+' : ''}
                {money(data.summary.totalVariance)}
              </p>
              <p className="text-[11px] text-gray-500">
                {data.summary.openDrawersCount} open · {data.summary.pendingVerifyCount} pending
              </p>
            </div>
          </div>

          {/* Tab switcher */}
          <div className="flex items-center justify-between border-b border-gray-200 print:hidden">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className={`px-4 py-2 text-sm font-medium border-b-2 ${
                  activeTab === 'summary' ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                User-Wise Summary ({data.byUser.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('transactions')}
                className={`px-4 py-2 text-sm font-medium border-b-2 ${
                  activeTab === 'transactions' ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                Itemized Receipts ({filteredPayments.length})
              </button>
            </div>
          </div>

          {activeTab === 'summary' ? (
            <div className="space-y-4">
              {/* Visual User Proportion Bars */}
              {data.byUser.length > 0 && (
                <div className="card p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Collection Share by User &amp; Mode
                    </h3>
                    <div className="flex items-center gap-3 text-[11px] text-gray-500">
                      <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Cash</span>
                      <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" /> UPI</span>
                      <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" /> Card / Other</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {data.byUser.map((u) => {
                      const totalBar = Math.max(1, u.grossCollected);
                      const cashPct = (u.byMethod.CASH / totalBar) * 100;
                      const upiPct = (u.byMethod.UPI / totalBar) * 100;
                      const otherPct =
                        ((u.byMethod.CARD + u.byMethod.NET_BANKING + u.byMethod.WALLET + u.byMethod.OTHER) /
                          totalBar) *
                        100;
                      const widthPct = Math.max(4, (Math.max(0, u.netCollected) / maxUserNet) * 100);
                      return (
                        <div key={u.userId} className="grid grid-cols-12 gap-2 items-center text-xs">
                          <span className="col-span-4 sm:col-span-3 font-medium text-gray-800 truncate">
                            {u.userName}
                          </span>
                          <div className="col-span-5 sm:col-span-7 bg-slate-100 h-3 rounded-full overflow-hidden">
                            <div
                              className="h-full flex overflow-hidden rounded-full"
                              style={{ width: `${widthPct}%` }}
                            >
                              <div className="bg-emerald-500 h-full" style={{ width: `${cashPct}%` }} />
                              <div className="bg-blue-500 h-full" style={{ width: `${upiPct}%` }} />
                              <div className="bg-indigo-500 h-full" style={{ width: `${otherPct}%` }} />
                            </div>
                          </div>
                          <span className="col-span-3 sm:col-span-2 text-right font-semibold text-gray-900">
                            {money(u.netCollected)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* User-Wise Table */}
              <div className="card overflow-hidden">
                {!data.byUser.length ? (
                  <p className="text-sm text-gray-400 py-10 text-center">No collections recorded for the selected filters.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-[11px] uppercase text-gray-500">
                        <tr>
                          <th className="px-3.5 py-2.5 text-left">Cashier</th>
                          <th className="px-3 py-2.5 text-right">Rcpts</th>
                          <th className="px-3 py-2.5 text-right">Cash</th>
                          <th className="px-3 py-2.5 text-right">UPI</th>
                          <th className="px-3 py-2.5 text-right">Card / Oth</th>
                          <th className="px-3 py-2.5 text-right">Refunds</th>
                          <th className="px-3 py-2.5 text-right">Net Total</th>
                          <th className="px-3 py-2.5 text-right">Float</th>
                          <th className="px-3 py-2.5 text-right">Counted</th>
                          <th className="px-3 py-2.5 text-right">Variance</th>
                          <th className="px-3 py-2.5 text-left">Drawer</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {data.byUser.map((u) => {
                          const other = u.byMethod.CARD + u.byMethod.NET_BANKING + u.byMethod.WALLET + u.byMethod.OTHER;
                          return (
                            <tr
                              key={u.userId}
                              className="hover:bg-blue-50/40 cursor-pointer"
                              onClick={() => {
                                setUserId(u.userId);
                                setActiveTab('transactions');
                              }}
                              title="Click to inspect itemized receipts for this user"
                            >
                              <td className="px-3.5 py-2.5">
                                <p className="font-medium text-gray-900">{u.userName}</p>
                                <p className="text-[11px] text-gray-500">{u.staffType || (u.userId === '__UNATTRIBUTED__' ? 'Unattributed' : '')}</p>
                              </td>
                              <td className="px-3 py-2.5 text-right">{u.paymentCount}</td>
                              <td className="px-3 py-2.5 text-right text-emerald-700 font-medium">{money(u.byMethod.CASH)}</td>
                              <td className="px-3 py-2.5 text-right text-blue-700">{money(u.byMethod.UPI)}</td>
                              <td className="px-3 py-2.5 text-right">{money(other)}</td>
                              <td className="px-3 py-2.5 text-right text-red-600">{u.refunded > 0 ? `− ${money(u.refunded)}` : '—'}</td>
                              <td className="px-3 py-2.5 text-right font-bold text-gray-900">{money(u.netCollected)}</td>
                              <td className="px-3 py-2.5 text-right text-gray-600">{u.shiftCount ? money(u.openingFloat) : '—'}</td>
                              <td className="px-3 py-2.5 text-right text-gray-800">{u.countedCash == null ? '—' : money(u.countedCash)}</td>
                              <td
                                className={`px-3 py-2.5 text-right font-semibold ${
                                  u.variance == null
                                    ? 'text-gray-400'
                                    : Math.abs(u.variance) < 0.01
                                      ? 'text-emerald-700'
                                      : u.variance < 0
                                        ? 'text-red-600'
                                        : 'text-amber-600'
                                }`}
                              >
                                {u.variance == null ? '—' : `${u.variance > 0 ? '+' : ''}${money(u.variance)}`}
                              </td>
                              <td className="px-3 py-2.5 text-[11px]">
                                {u.drawerStatuses.length ? (
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                                    {u.drawerStatuses[0].replace('_', ' ')}
                                  </span>
                                ) : (
                                  <span className="text-gray-400">No shift</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-slate-50 font-bold border-t border-gray-200 text-xs">
                        <tr>
                          <td className="px-3.5 py-2.5">Grand Total</td>
                          <td className="px-3 py-2.5 text-right">{data.summary.paymentCount}</td>
                          <td className="px-3 py-2.5 text-right text-emerald-700">{money(data.summary.cashTotal)}</td>
                          <td className="px-3 py-2.5 text-right text-blue-700">{money(data.summary.upiTotal)}</td>
                          <td className="px-3 py-2.5 text-right">{money(data.summary.cardTotal + data.summary.otherTotal)}</td>
                          <td className="px-3 py-2.5 text-right text-red-600">− {money(data.summary.refunded)}</td>
                          <td className="px-3 py-2.5 text-right">{money(data.summary.netCollected)}</td>
                          <td className="px-3 py-2.5 text-right" colSpan={2} />
                          <td className="px-3 py-2.5 text-right">{money(data.summary.totalVariance)}</td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>

              {/* Category Breakdown */}
              <div className="card p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
                  Collection by Service Category (Proportional)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                  {Object.entries(data.byCategory).map(([key, value]) => (
                    <div key={key} className="rounded-lg border border-gray-200 p-2.5 bg-slate-50/50">
                      <p className="text-gray-500 truncate">{CATEGORY_LABEL[key] || key}</p>
                      <p className="font-bold text-gray-900 mt-0.5">{money(value)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Itemized Receipts Tab */
            <div className="card overflow-hidden">
              <div className="p-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 print:hidden">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    className="input py-1.5 pl-9 text-sm"
                    placeholder="Search patient, invoice, cashier..."
                    value={txSearch}
                    onChange={(e) => {
                      setTxSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
                <span className="text-xs text-gray-500">
                  Showing {pagedPayments.length} of {filteredPayments.length}
                </span>
              </div>

              {!pagedPayments.length ? (
                <p className="text-sm text-gray-400 py-10 text-center">No receipts found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase text-gray-500">
                      <tr>
                        <th className="px-3.5 py-2.5 text-left">Date &amp; Time</th>
                        <th className="px-3 py-2.5 text-left">Cashier</th>
                        <th className="px-3 py-2.5 text-left">Invoice #</th>
                        <th className="px-3 py-2.5 text-left">Patient</th>
                        <th className="px-3 py-2.5 text-left">Category</th>
                        <th className="px-3 py-2.5 text-left">Mode</th>
                        <th className="px-3 py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {pagedPayments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="px-3.5 py-2 text-xs text-gray-600 whitespace-nowrap">{fmtDateTime(p.paidAt)}</td>
                          <td className="px-3 py-2 text-xs font-medium text-gray-900">{p.cashierName}</td>
                          <td className="px-3 py-2 text-xs font-mono">
                            <Link to={`/billing/${p.invoiceId}`} className="text-blue-600 hover:underline">
                              {p.invoiceNumber}
                            </Link>
                          </td>
                          <td className="px-3 py-2 text-xs">
                            <span className="font-medium text-gray-900">{p.patientName}</span>{' '}
                            <span className="text-gray-400">({p.patientNumber})</span>
                          </td>
                          <td className="px-3 py-2 text-[11px] text-gray-600">
                            {p.categories.map((c) => CATEGORY_LABEL[c] || c).join(', ')}
                          </td>
                          <td className="px-3 py-2 text-xs">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 font-medium text-[11px]">
                              {METHOD_LABEL[p.method] || p.method}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-gray-900">{money(p.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {totalPages > 1 && (
                <div className="px-4 py-2.5 border-t border-gray-100 flex items-center justify-between text-xs print:hidden">
                  <span className="text-gray-500">
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-secondary py-1 px-2.5 text-xs"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn-secondary py-1 px-2.5 text-xs"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Print Signature Footer */}
          <div className="hidden print:grid grid-cols-3 gap-8 pt-10 text-xs text-center">
            <div><div className="border-t border-gray-400 pt-1">Prepared By</div></div>
            <div><div className="border-t border-gray-400 pt-1">Accounts / Checked By</div></div>
            <div><div className="border-t border-gray-400 pt-1">Clinic Administrator</div></div>
          </div>
        </>
      ) : null}
    </div>
  );
}

