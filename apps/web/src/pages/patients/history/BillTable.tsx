import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, Download, ExternalLink } from 'lucide-react';
import { formatDate, formatDateTime } from '../../../lib/format';
import { billingApi } from '../../../services/billing';
import type { Invoice } from '../../../types/billing';
import { INVOICE_BADGE, friendlyLabel, money, toFriendlyError } from './historyShared';

export function BillTable({
  invoices,
  canOpenInvoice,
  onError,
}: {
  invoices: Invoice[];
  canOpenInvoice: (path: string) => boolean;
  onError: (message: string | null) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  const downloadPdf = (invoice: Invoice) => {
    onError(null);
    billingApi.downloadInvoicePdf(invoice.id, invoice.invoiceNumber || invoice.id).catch((err) => {
      onError(toFriendlyError(err, 'Could not download invoice PDF'));
    });
  };

  return (
    <table className="min-w-full text-sm">
      <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
        <tr>
          <th className="px-4 py-3 text-left">Invoice #</th>
          <th className="px-4 py-3 text-left">Date</th>
          <th className="px-4 py-3 text-left">Items</th>
          <th className="px-4 py-3 text-right">Total</th>
          <th className="px-4 py-3 text-right">Paid</th>
          <th className="px-4 py-3 text-right">Due</th>
          <th className="px-4 py-3 text-left">Status</th>
          <th className="px-4 py-3 text-right">Actions</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {invoices.map((invoice) => {
          const open = openId === invoice.id;
          const items = invoice.items || [];
          const payments = invoice.payments || [];
          const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
          return (
            <Fragment key={invoice.id}>
              <tr className="align-top">
                <td className="px-4 py-3 font-mono text-xs font-medium text-blue-700 whitespace-nowrap">
                  {invoice.invoiceNumber || '—'}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatDate(invoice.issueDate)}</td>
                <td className="px-4 py-3 text-gray-700">
                  {items.length > 0 ? (
                    <>
                      <span className="font-medium">
                        {itemCount} item{itemCount === 1 ? '' : 's'}
                      </span>
                      {items[0]?.description && (
                        <span className="block text-xs text-gray-500 truncate max-w-[220px]">
                          {items[0].description}
                          {items.length > 1 ? ` +${items.length - 1} more` : ''}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900 whitespace-nowrap">
                  {money(invoice.grandTotal)}
                </td>
                <td className="px-4 py-3 text-right text-emerald-700 whitespace-nowrap">
                  {money(invoice.paidAmount)}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <span
                    className={Number(invoice.outstanding || 0) > 0 ? 'text-rose-700 font-semibold' : 'text-gray-500'}
                  >
                    {money(invoice.outstanding)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={INVOICE_BADGE[invoice.status] || 'badge-gray'}>
                    {friendlyLabel(invoice.status)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setOpenId(open ? null : invoice.id)}
                      className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                      aria-label={open ? 'Hide invoice details' : 'Show invoice details'}
                      title={open ? 'Hide details' : 'View details'}
                    >
                      {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadPdf(invoice)}
                      className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-blue-700"
                      aria-label={`Download invoice ${invoice.invoiceNumber || ''} PDF`}
                      title="Download PDF"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    {canOpenInvoice(`/billing/${invoice.id}`) && (
                      <Link
                        to={`/billing/${invoice.id}`}
                        className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-blue-700"
                        aria-label={`Open invoice ${invoice.invoiceNumber || ''}`}
                        title="Open invoice"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
              {open && (
                <tr className="bg-gray-50/60">
                  <td colSpan={8} className="px-4 py-4">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
                          Bill items
                        </p>
                        {items.length === 0 ? (
                          <p className="text-xs text-gray-500 italic">No items recorded.</p>
                        ) : (
                          <div className="overflow-x-auto border border-gray-200 rounded-lg bg-white">
                            <table className="min-w-full text-xs">
                              <thead className="bg-gray-50 text-gray-600">
                                <tr>
                                  <th className="px-3 py-2 text-left">Description</th>
                                  <th className="px-3 py-2 text-left">Type</th>
                                  <th className="px-3 py-2 text-right">Qty</th>
                                  <th className="px-3 py-2 text-right">Amount</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {items.map((item) => (
                                  <tr key={item.id}>
                                    <td className="px-3 py-2 text-gray-800">{item.description}</td>
                                    <td className="px-3 py-2 text-gray-500">{friendlyLabel(item.billableType)}</td>
                                    <td className="px-3 py-2 text-right">{item.quantity}</td>
                                    <td className="px-3 py-2 text-right font-medium">{money(item.lineTotal)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
                          Payments
                        </p>
                        {payments.length === 0 ? (
                          <p className="text-xs text-gray-500 italic">No payments recorded.</p>
                        ) : (
                          <ul className="space-y-1.5">
                            {payments.map((payment) => (
                              <li
                                key={payment.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs bg-white border border-gray-200 rounded-lg px-3 py-2"
                              >
                                <span className="text-gray-600">
                                  {formatDateTime(payment.paidAt)} · {friendlyLabel(payment.method)}
                                  {payment.reference ? ` · ${payment.reference}` : ''}
                                </span>
                                <span className="flex items-center gap-2">
                                  <span className="font-semibold text-gray-900">{money(payment.amount)}</span>
                                  <span
                                    className={
                                      payment.status === 'SUCCESS'
                                        ? 'badge-success'
                                        : payment.status === 'REFUNDED'
                                          ? 'badge-gray'
                                          : 'badge-warning'
                                    }
                                  >
                                    {friendlyLabel(payment.status)}
                                  </span>
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {invoice.notes && (
                          <p className="text-xs text-gray-500 mt-2 whitespace-pre-wrap">Note: {invoice.notes}</p>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

