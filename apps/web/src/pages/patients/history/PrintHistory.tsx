import { ageFromDob, formatAddress } from '../../../lib/age';
import { formatCurrency, formatDate, formatDateTime } from '../../../lib/format';
import type { OpCase } from '../../../types/clinical';
import type { TherapyCase } from '../../../types/therapy';
import type { Invoice } from '../../../types/billing';
import type { ProductSale } from '../../../types/inventory';
import type { PatientDocument } from '../../../services/documents';
import type { PatientTimelineEvent } from '../../../services/patients';
import {
  ATTENDED_STATUSES,
  SOAP_FIELDS,
  authorRole,
  friendlyLabel,
  money,
  type PatientHeader,
  type ProgressEntry,
  type SoapEntry,
} from './historyShared';

export function PrintHistory({
  patient,
  visits,
  cases,
  progressEntries,
  soapEntries,
  invoices,
  sales,
  documents,
  timeline,
  billSummary,
  purchaseSummary,
}: {
  patient: PatientHeader;
  visits: OpCase[];
  cases: TherapyCase[];
  progressEntries: ProgressEntry[];
  soapEntries: SoapEntry[];
  invoices: Invoice[];
  sales: ProductSale[];
  documents: PatientDocument[];
  timeline: PatientTimelineEvent[];
  billSummary: { billed: number; paid: number; outstanding: number };
  purchaseSummary: { count: number; quantity: number; total: number };
}) {
  const age = ageFromDob(patient.dateOfBirth);
  const address = formatAddress(patient.address);

  return (
    <article className="text-gray-900 text-sm space-y-6">
      <header className="border-b border-gray-300 pb-3">
        <h1 className="text-xl font-bold">Patient History Summary</h1>
        <p className="mt-1">
          <span className="font-semibold">{patient.name}</span>
          {patient.patientNumber ? ` · ${patient.patientNumber}` : ''}
        </p>
        <p className="text-xs text-gray-600 mt-1">
          {[
            age != null ? `${age} years` : null,
            patient.gender ? friendlyLabel(patient.gender) : null,
            patient.phone || null,
            patient.email || null,
            address || null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="text-xs text-gray-600 mt-1">
          Registered {formatDate(patient.createdAt)} · Generated {formatDateTime(new Date())}
        </p>
      </header>

      <PrintSection title={`OP Visits (${visits.length})`}>
        {visits.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <div className="space-y-3">
            {visits.map((c) => (
              <div key={c.id} className="break-inside-avoid border-b border-gray-200 pb-2">
                <p className="font-semibold">
                  {formatDateTime(c.createdAt)} — {c.status === 'CLOSED' ? 'Closed' : 'Open'}
                  {c.provider?.name ? ` — Dr. ${c.provider.name.replace(/^Dr\.?\s*/i, '')}` : ''}
                  {c.invoiceNumber ? ` — Invoice ${c.invoiceNumber}` : ''}
                </p>
                <p>
                  <span className="text-gray-600">Chief complaint:</span> {c.chiefComplaint || 'Not recorded'}
                </p>
                {(c.diagnoses || []).length > 0 && (
                  <p>
                    <span className="text-gray-600">Diagnoses:</span>{' '}
                    {(c.diagnoses || [])
                      .map((d) => `${d.code ? `${d.code} ` : ''}${d.description} (${d.type.toLowerCase()})`)
                      .join('; ')}
                  </p>
                )}
                {(c.prescriptions || []).map((prescription) => (
                  <div key={prescription.id} className="mt-1">
                    <span className="text-gray-600">Prescription:</span>{' '}
                    {(prescription.items || [])
                      .map((item) =>
                        [
                          item.drugName,
                          item.dosage,
                          item.frequency,
                          item.duration,
                          item.instructions,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      )
                      .join('; ')}
                    {prescription.notes ? ` — ${prescription.notes}` : ''}
                  </div>
                ))}
                {(c.notes || []).map((note) => (
                  <p key={note.id} className="whitespace-pre-wrap">
                    <span className="text-gray-600">Note:</span> {note.content}
                  </p>
                ))}
                {(c.followUps || []).length > 0 && (
                  <p>
                    <span className="text-gray-600">Follow-ups:</span>{' '}
                    {(c.followUps || [])
                      .map(
                        (f) =>
                          `${formatDate(f.dueDate)} (${f.status.toLowerCase()})${f.reason ? ` — ${f.reason}` : ''}`,
                      )
                      .join('; ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </PrintSection>

      <PrintSection title={`Therapy (${cases.length} cases)`}>
        {cases.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <div className="space-y-3">
            {cases.map((c) => {
              const sessions = c.sessions || [];
              const finished = sessions.filter((s) => s.status === 'COMPLETED');
              const attended = finished.filter((s) => s.attendance && ATTENDED_STATUSES.has(s.attendance.status));
              const pct = finished.length > 0 ? Math.round((attended.length / finished.length) * 100) : null;
              return (
                <div key={c.id} className="break-inside-avoid border-b border-gray-200 pb-2">
                  <p className="font-semibold">
                    {c.title} — {friendlyLabel(c.status)}
                    {c.therapist?.name ? ` — Dr. ${c.therapist.name.replace(/^Dr\.?\s*/i, '')}` : ''}
                  </p>
                  <p>
                    <span className="text-gray-600">Started:</span> {formatDate(c.createdAt)}
                    {' · '}
                    <span className="text-gray-600">Sessions:</span> {sessions.length}
                    {pct != null ? ` · attendance ${pct}%` : ''}
                  </p>
                  {c.assessment && (
                    <p className="whitespace-pre-wrap">
                      <span className="text-gray-600">Assessment:</span> {c.assessment}
                    </p>
                  )}
                  {(c.packages || []).map((pkg) => {
                    const total = Number(pkg.totalSessions || 0);
                    const used = Number(pkg.usedSessions || 0);
                    const remaining =
                      pkg.remainingSessions != null ? Number(pkg.remainingSessions) : Math.max(0, total - used);
                    return (
                      <p key={pkg.id}>
                        <span className="text-gray-600">Package:</span> {pkg.package?.name || 'Therapy package'} —{' '}
                        {used}/{total} used, {remaining} left
                        {pkg.expiryDate ? `, expires ${formatDate(pkg.expiryDate)}` : ''}
                      </p>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </PrintSection>

      <PrintSection title={`Therapy Progress (${progressEntries.length})`}>
        {progressEntries.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="text-left p-1 border border-gray-300">Date</th>
                <th className="text-left p-1 border border-gray-300">Case</th>
                <th className="text-left p-1 border border-gray-300">Metric</th>
                <th className="text-left p-1 border border-gray-300">Value</th>
                <th className="text-left p-1 border border-gray-300">Note</th>
              </tr>
            </thead>
            <tbody>
              {progressEntries.map((entry) => (
                <tr key={entry.id}>
                  <td className="p-1 border border-gray-300">{formatDate(entry.recordedAt)}</td>
                  <td className="p-1 border border-gray-300">{entry.caseTitle}</td>
                  <td className="p-1 border border-gray-300">{entry.metric}</td>
                  <td className="p-1 border border-gray-300">
                    {entry.value !== undefined && entry.value !== null && entry.value !== ''
                      ? String(entry.value)
                      : '—'}
                  </td>
                  <td className="p-1 border border-gray-300">{entry.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PrintSection>

      <PrintSection title={`SOAP Notes (${soapEntries.length})`}>
        {soapEntries.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <div className="space-y-3">
            {soapEntries.map(({ note, caseTitle, session }) => (
              <div key={note.id} className="break-inside-avoid border-b border-gray-200 pb-2">
                <p className="font-semibold">
                  {caseTitle} — Session {formatDate(session.scheduledAt)}
                </p>
                <p className="text-xs text-gray-600">
                  {note.authoredBy?.name || note.therapist?.name || 'Unknown author'}
                  {note.authoredBy?.staffType ? ` (${authorRole(note.authoredBy.staffType)})` : ''} · written{' '}
                  {formatDate(note.createdAt)}
                  {note.isAiDraft ? (note.aiReviewed ? ' · AI reviewed' : ' · AI draft') : ''}
                </p>
                {SOAP_FIELDS.map((field) => {
                  const value = note[field.key];
                  if (!value || typeof value !== 'string') return null;
                  return (
                    <p key={field.key} className="text-xs">
                      <span className="font-semibold">{field.label}:</span> {value}
                    </p>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </PrintSection>

      <PrintSection
        title={`Bills (${invoices.length})`}
        subtitle={`Total billed ${money(billSummary.billed)} · Paid ${money(billSummary.paid)} · Outstanding ${money(
          billSummary.outstanding,
        )}`}
      >
        {invoices.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="text-left p-1 border border-gray-300">Invoice #</th>
                <th className="text-left p-1 border border-gray-300">Date</th>
                <th className="text-left p-1 border border-gray-300">Items</th>
                <th className="text-right p-1 border border-gray-300">Total</th>
                <th className="text-right p-1 border border-gray-300">Paid</th>
                <th className="text-right p-1 border border-gray-300">Due</th>
                <th className="text-left p-1 border border-gray-300">Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="p-1 border border-gray-300">{inv.invoiceNumber || '—'}</td>
                  <td className="p-1 border border-gray-300">{formatDate(inv.issueDate)}</td>
                  <td className="p-1 border border-gray-300">
                    {(inv.items || []).map((item) => item.description).join('; ') || '—'}
                  </td>
                  <td className="p-1 border border-gray-300 text-right">{money(inv.grandTotal)}</td>
                  <td className="p-1 border border-gray-300 text-right">{money(inv.paidAmount)}</td>
                  <td className="p-1 border border-gray-300 text-right">{money(inv.outstanding)}</td>
                  <td className="p-1 border border-gray-300">{friendlyLabel(inv.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PrintSection>

      <PrintSection
        title={`Product Purchases (${purchaseSummary.count})`}
        subtitle={`Total ${formatCurrency(purchaseSummary.total)} · ${purchaseSummary.quantity} item(s)`}
      >
        {sales.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="text-left p-1 border border-gray-300">Date</th>
                <th className="text-left p-1 border border-gray-300">Product</th>
                <th className="text-left p-1 border border-gray-300">SKU</th>
                <th className="text-right p-1 border border-gray-300">Qty</th>
                <th className="text-right p-1 border border-gray-300">Total</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((sale) => (
                <tr key={sale.id}>
                  <td className="p-1 border border-gray-300">{formatDate(sale.soldAt)}</td>
                  <td className="p-1 border border-gray-300">{sale.product?.name || 'Product'}</td>
                  <td className="p-1 border border-gray-300">{sale.product?.sku || '—'}</td>
                  <td className="p-1 border border-gray-300 text-right">{sale.quantity}</td>
                  <td className="p-1 border border-gray-300 text-right">{money(sale.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PrintSection>

      <PrintSection title={`Documents (${documents.length})`}>
        {documents.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <ul className="list-disc pl-5 space-y-0.5 text-xs">
            {documents.map((doc) => (
              <li key={doc.id}>
                {doc.fileName} — {friendlyLabel(doc.category)} — {formatDate(doc.uploadedAt)}
              </li>
            ))}
          </ul>
        )}
      </PrintSection>

      <PrintSection title={`Activity Timeline (${timeline.length} events)`}>
        {timeline.length === 0 ? (
          <p className="text-gray-500">None recorded</p>
        ) : (
          <div className="space-y-1 text-xs">
            {timeline.map((event) => (
              <p key={event.id}>
                <span className="text-gray-600">{formatDateTime(event.occurredAt)}</span> —{' '}
                <span className="font-semibold">{event.title || friendlyLabel(event.eventType)}</span>
                {event.description ? ` — ${event.description}` : ''}
              </p>
            ))}
          </div>
        )}
      </PrintSection>
    </article>
  );
}

function PrintSection({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-1.5">
      <h2 className="text-sm font-bold uppercase tracking-wide border-b border-gray-300 pb-0.5">{title}</h2>
      {subtitle && <p className="text-xs font-medium">{subtitle}</p>}
      {children}
    </section>
  );
}
