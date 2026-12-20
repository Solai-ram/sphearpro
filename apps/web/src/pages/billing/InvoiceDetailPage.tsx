import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Loader2, AlertCircle, FileDown, MessageSquare, Receipt } from 'lucide-react';
import { billingApi } from '../../services/billing';
import { formatDateTime } from '../../lib/format';
import { whatsappApi } from '../../services/whatsapp';
import type { Invoice, PaymentMethod } from '../../types/billing';
import {
  CardSkeleton,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
  inferStatusTone,
  toast,
} from '../../components/ui';

function rupees(value?: number | string) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [waSent, setWaSent] = useState<string | null>(null);
  const [waSending, setWaSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [paying, setPaying] = useState(false);
  const payingRef = useRef(false);
  const [refunding, setRefunding] = useState(false);
  const refundingRef = useRef(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const reload = async () => {
    if (!id) return;
    setInvoice(await billingApi.getInvoice(id));
  };

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      setIsLoading(true);
      try {
        await reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load invoice');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [id]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <CardSkeleton rows={2} />
        <CardSkeleton rows={5} />
      </div>
    );
  }
  if (!invoice) {
    return (
      <div className="max-w-4xl mx-auto">
        <EmptyState
          icon={<Receipt className="w-5 h-5" />}
          title="Invoice not found"
          description="This invoice could not be loaded."
          action={<Link to="/billing" className="btn-secondary">Back to billing</Link>}
        />
      </div>
    );
  }

  const outstanding = Number(invoice.outstanding || 0);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title={invoice.invoiceNumber}
        subtitle={`${invoice.patient?.name || 'Patient'} · ${invoice.status.replace('_', ' ')}`}
        backTo="/billing"
        badge={<StatusBadge tone={inferStatusTone(invoice.status)}>{invoice.status.replace('_', ' ')}</StatusBadge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {invoice.patientId && (
              <Link to={`/patients/${invoice.patientId}/history`} className="btn-ghost text-xs">
                Full history
              </Link>
            )}
            <Link to={`/billing/${invoice.id}/print`} className="btn-secondary">
              <FileDown className="w-4 h-4 mr-2" /> Preview & print
            </Link>
            <button
              type="button"
              className="btn-secondary"
              onClick={async () => {
                try {
                  await billingApi.downloadInvoicePdf(invoice.id, invoice.invoiceNumber);
                  setError(null);
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'PDF download failed');
                }
              }}
            >
              Download PDF
            </button>
            <button
              type="button"
              className="btn-secondary text-emerald-700"
              disabled={waSending}
              onClick={async () => {
                setWaSending(true);
                setWaSent(null);
                setError(null);
                try {
                  await whatsappApi.sendInvoiceBill(invoice.id);
                  toast.success('Invoice PDF sent on WhatsApp.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'WhatsApp send failed');
                } finally {
                  setWaSending(false);
                }
              }}
            >
              <MessageSquare className="w-4 h-4 mr-1.5" />
              {waSending ? 'Sending...' : 'Send PDF on WhatsApp'}
            </button>
          </div>
        }
      />
      {waSent && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{waSent}</div>}
      {error && <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex gap-2"><AlertCircle className="w-5 h-5" />{error}</div>}

      <div className={`grid gap-3 sm:gap-4 ${Number(invoice.discountTotal || 0) > 0 ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}>
        <StatCard label="Total" value={rupees(invoice.grandTotal)} tone="primary" />
        {Number(invoice.discountTotal || 0) > 0 && (
          <StatCard label="Discount" value={`− ${rupees(invoice.discountTotal)}`} tone="success" />
        )}
        <StatCard label="Paid" value={rupees(invoice.paidAmount)} tone="info" />
        <StatCard label="Outstanding" value={rupees(invoice.outstanding)} tone={outstanding > 0 ? 'warning' : 'neutral'} />
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Model</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Serial</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Warranty</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Colour</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Qty</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rate</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Discount</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(invoice.items || []).map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3">{item.description}</td>
                <td className="px-4 py-3 text-sm">{item.model || '—'}</td>
                <td className="px-4 py-3 text-sm">{item.serialNo || '—'}</td>
                <td className="px-4 py-3 text-sm">{item.warranty || '—'}</td>
                <td className="px-4 py-3 text-sm">{item.colour || '—'}</td>
                <td className="px-4 py-3 text-sm">{item.quantity}</td>
                <td className="px-4 py-3 text-sm">{rupees(item.unitPrice)}</td>
                <td className="px-4 py-3 text-sm text-green-700">{Number(item.discount || 0) > 0 ? `− ${rupees(item.discount)}` : '—'}</td>
                <td className="px-4 py-3">{rupees(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {outstanding > 0 && invoice.status !== 'CANCELLED' && (
        <form
          className="card p-4 flex gap-2 items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            if (payingRef.current) return;
            payingRef.current = true;
            setPaying(true);
            setError(null);
            try {
              await billingApi.recordPayment({ invoiceId: invoice.id, amount: Number(amount), method });
              setAmount('');
              await reload();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Payment failed');
            } finally {
              payingRef.current = false;
              setPaying(false);
            }
          }}
        >
          <div className="flex-1">
            <label className="label">Record payment</label>
            <input className="input" type="number" min={0.01} step="0.01" max={outstanding} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <select className="input w-40" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {['CASH', 'CARD', 'UPI', 'NET_BANKING', 'WALLET', 'OTHER'].map((m) => <option key={m}>{m}</option>)}
          </select>
          <button className="btn-primary" type="submit" disabled={paying}>
            {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Pay'}
          </button>
        </form>
      )}

      {(invoice.payments || []).length > 0 && (
        <div className="card p-4">
          <h2 className="font-semibold mb-3">Payments</h2>
          {(invoice.payments || []).map((p) => (
            <div key={p.id} className="flex justify-between text-sm py-1 items-center">
              <span>{p.method}{p.reference ? ` · Ref ${p.reference}` : ''} · {formatDateTime(p.paidAt)}</span>
              <span className="flex items-center gap-3">
                {rupees(p.amount)}
                <button
                  className="text-blue-700"
                  type="button"
                  onClick={() => billingApi.downloadReceiptPdf(p.id).catch((err) => setError(err.message))}
                >
                  Receipt
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {['PAID', 'PARTIALLY_PAID'].includes(invoice.status) && (
        <form
          className="card p-4 space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (refundingRef.current) return;
            refundingRef.current = true;
            setRefunding(true);
            setError(null);
            try {
              await billingApi.createRefund({ invoiceId: invoice.id, amount: Number(refundAmount), reason: refundReason });
              setRefundAmount('');
              setRefundReason('');
              await reload();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Refund failed');
            } finally {
              refundingRef.current = false;
              setRefunding(false);
            }
          }}
        >
          <h2 className="font-semibold">Refund</h2>
          <input className="input" type="number" min={0.01} step="0.01" placeholder="Amount" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} required />
          <input className="input" placeholder="Reason" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} />
          <button className="btn-danger" type="submit" disabled={refunding}>Process refund</button>
        </form>
      )}

      {invoice.status === 'PENDING' && (
        <button
          type="button"
          className="btn-outline"
          onClick={() => setConfirmCancel(true)}
        >
          Cancel invoice
        </button>
      )}

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={async () => {
          setCancelling(true);
          try {
            await billingApi.cancelInvoice(invoice.id);
            toast.success('Invoice cancelled.');
            setConfirmCancel(false);
            await reload();
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Cancel failed');
          } finally {
            setCancelling(false);
          }
        }}
        title="Cancel invoice?"
        description={`Cancel invoice ${invoice.invoiceNumber}? This action cannot be undone.`}
        confirmLabel="Cancel invoice"
        variant="danger"
        loading={cancelling}
      />
    </div>
  );
}
