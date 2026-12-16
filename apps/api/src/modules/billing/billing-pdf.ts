import { PdfBuilder, wrapText, type PdfColor } from './pdf';

const INK: PdfColor = [0.07, 0.14, 0.23];
const MUTED: PdfColor = [0.36, 0.42, 0.49];
const LINE: PdfColor = [0.84, 0.88, 0.92];
const ACCENT: PdfColor = [0.06, 0.3, 0.43];
const SOFT: PdfColor = [0.95, 0.97, 0.98];
const WHITE: PdfColor = [1, 1, 1];
const GREEN: PdfColor = [0.06, 0.45, 0.32];
const AMBER: PdfColor = [0.65, 0.4, 0.02];
const RED: PdfColor = [0.7, 0.15, 0.15];

function money(value: number | string | null | undefined): string {
  const n = Number(value || 0);
  return `Rs. ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function initials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'HC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDate(value?: string | Date | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function drawHeader(
  doc: PdfBuilder,
  clinic: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
    gstin?: string;
    state?: string;
    logoText?: string;
  },
  title: string,
  subtitle: string,
  rightLines: string[],
  badge?: { label: string; color: PdfColor },
): void {
  const top = doc.pageHeight - 40;
  doc.cursorY = top;

  // Logo mark
  const mark = (clinic.logoText || initials(clinic.name)).slice(0, 4);
  doc.rect(doc.marginX, top - 34, 38, 38, ACCENT, undefined);
  doc.text(doc.marginX + 19, top - 21, mark, { size: 12, bold: true, color: WHITE, align: 'center' });

  const leftX = doc.marginX + 48;
  let ly = top - 11;
  doc.text(leftX, ly, clinic.name || 'Clinic', { size: 15, bold: true, color: INK });
  ly -= 12;
  if (clinic.address) {
    doc.text(leftX, ly, clinic.address.slice(0, 80), { size: 8.5, color: MUTED });
    ly -= 10;
  }
  const contact = [clinic.phone && `Tel ${clinic.phone}`, clinic.email].filter(Boolean).join('  |  ');
  if (contact) {
    doc.text(leftX, ly, contact.slice(0, 80), { size: 8.5, color: MUTED });
    ly -= 10;
  }
  const tax = [clinic.gstin && `GSTIN ${clinic.gstin}`, clinic.state && `State ${clinic.state}`]
    .filter(Boolean)
    .join('  |  ');
  if (tax) {
    doc.text(leftX, ly, tax, { size: 8.5, color: MUTED });
  }

  // Right title block
  const rightX = doc.pageWidth - doc.marginX;
  doc.text(rightX, top - 12, title, { size: 14, bold: true, color: ACCENT, align: 'right' });
  doc.text(rightX, top - 25, subtitle, { size: 9, bold: true, color: INK, align: 'right' });
  let ry = top - 38;
  for (const line of rightLines) {
    doc.text(rightX, ry, line, { size: 8.5, color: MUTED, align: 'right' });
    ry -= 10;
  }

  if (badge) {
    ry -= 6;
    const w = Math.max(58, badge.label.length * 5.6 + 14);
    doc.rect(rightX - w, ry - 4, w, 15, SOFT, badge.color, 0.7);
    doc.text(rightX - w / 2, ry + 0.5, badge.label, {
      size: 8.5,
      bold: true,
      color: badge.color,
      align: 'center',
    });
    ry -= 20;
  }

  const lineY = Math.min(ly - 8, ry - 8, top - 60);
  doc.cursorY = lineY;
  doc.line(doc.marginX, lineY, doc.pageWidth - doc.marginX, lineY, ACCENT, 1.6);
  doc.moveDown(14);
}

type InvoiceStatusTone = 'paid' | 'partial' | 'due' | 'cancel' | 'refund';

function statusBadge(status: string): { label: string; color: PdfColor } {
  const tone: InvoiceStatusTone =
    status === 'PAID'
      ? 'paid'
      : status === 'PARTIALLY_PAID'
        ? 'partial'
        : status === 'CANCELLED'
          ? 'cancel'
          : status === 'REFUNDED'
            ? 'refund'
            : 'due';
  const map: Record<InvoiceStatusTone, { label: string; color: PdfColor }> = {
    paid: { label: 'PAID', color: GREEN },
    partial: { label: 'PARTIALLY PAID', color: AMBER },
    due: { label: 'AMOUNT DUE', color: RED },
    cancel: { label: 'CANCELLED', color: MUTED },
    refund: { label: 'REFUNDED', color: ACCENT },
  };
  return map[tone];
}

function paymentMethodLabel(method?: string): string {
  if (!method) return 'Credit';
  const labels: Record<string, string> = {
    CASH: 'Cash',
    CARD: 'Card',
    UPI: 'UPI',
    NET_BANKING: 'Net banking',
    WALLET: 'Wallet',
    OTHER: 'Other',
    Mixed: 'Mixed',
    Credit: 'Credit',
  };
  return labels[method] || method;
}

export interface InvoicePdfInput {
  clinic: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
    gstin?: string;
    state?: string;
    logoText?: string;
    title?: string;
    terms: string[];
  };
  invoice: {
    invoiceNumber: string;
    issueDate: string | Date;
    dueDate?: string | Date | null;
    status: string;
    notes?: string | null;
    items: Array<{
      description: string;
      billableType?: string;
      model?: string | null;
      serialNo?: string | null;
      warranty?: string | null;
      colour?: string | null;
      quantity: number | string;
      unitPrice: number | string;
      discount?: number | string;
      lineTotal: number | string;
    }>;
    subtotal: number | string;
    discountTotal: number | string;
    taxTotal: number | string;
    grandTotal: number | string;
    paidAmount: number | string;
    outstanding: number | string;
    paymentMode: string;
    paymentRefs: Array<{ method: string; reference: string }>;
  };
  patient: {
    name: string;
    patientNumber?: string;
    phone?: string;
    address?: string;
    idLabel?: string;
  };
  amountInWords: string;
}

const TYPE_LABEL: Record<string, string> = {
  OP_VISIT: 'OP consultation',
  THERAPY_PACKAGE: 'Therapy package',
  THERAPY_SESSION: 'Therapy session',
  PRODUCT: 'Product',
  LAB_TEST: 'Audio test',
  OTHER: 'Service',
};

export function buildInvoicePdf(input: InvoicePdfInput): Buffer {
  const doc = new PdfBuilder(36);
  const { clinic, invoice, patient } = input;
  const badge = statusBadge(invoice.status);

  drawHeader(
    doc,
    clinic,
    clinic.title || 'Tax Invoice',
    'Official billing document',
    [
      `Invoice No: ${invoice.invoiceNumber}`,
      `Issue Date: ${formatDate(invoice.issueDate)}`,
      ...(invoice.dueDate ? [`Due Date: ${formatDate(invoice.dueDate)}`] : []),
      `Payment: ${paymentMethodLabel(invoice.paymentMode)}`,
    ],
    badge,
  );

  // Bill to + meta
  const colGap = 18;
  const leftW = doc.contentWidth * 0.56;
  const rightX = doc.marginX + leftW + colGap;
  const rightW = doc.contentWidth - leftW - colGap;
  const startY = doc.cursorY;

  doc.text(doc.marginX, startY, 'BILL TO', { size: 7.5, bold: true, color: MUTED });
  let leftY = startY - 14;
  doc.text(doc.marginX, leftY, patient.name || 'Patient', { size: 12, bold: true, color: INK });
  leftY -= 13;
  if (patient.patientNumber) {
    doc.text(doc.marginX, leftY, `${patient.idLabel || 'UHID'} ${patient.patientNumber}`, {
      size: 9,
      color: MUTED,
    });
    leftY -= 11;
  }
  if (patient.address) {
    for (const line of wrapText(patient.address, leftW, 9)) {
      doc.text(doc.marginX, leftY, line, { size: 9, color: MUTED });
      leftY -= 11;
    }
  }
  if (patient.phone) {
    doc.text(doc.marginX, leftY, `Mobile ${patient.phone}`, { size: 9, color: MUTED });
    leftY -= 11;
  }

  doc.text(rightX, startY, 'INVOICE DETAILS', { size: 7.5, bold: true, color: MUTED });
  doc.line(rightX, startY - 5, rightX + rightW, startY - 5, LINE, 0.7);
  let metaY = startY - 18;
  const metaRows: Array<[string, string]> = [
    ['Invoice no.', invoice.invoiceNumber],
    ['Issue date', formatDate(invoice.issueDate)],
    ...(invoice.dueDate ? ([['Due date', formatDate(invoice.dueDate)]] as Array<[string, string]>) : []),
    ['Payment mode', paymentMethodLabel(invoice.paymentMode)],
  ];
  for (const [label, value] of metaRows) {
    doc.text(rightX, metaY, label, { size: 9, color: MUTED });
    doc.text(rightX + rightW, metaY, value, { size: 9, bold: true, color: INK, align: 'right' });
    metaY -= 13;
  }

  doc.cursorY = Math.min(leftY, metaY) - 6;

  // Items table
  const hasDiscount = Number(invoice.discountTotal || 0) > 0;
  const cols = {
    sno: 24,
    qty: 38,
    rate: 70,
    discount: hasDiscount ? 62 : 0,
    amount: 78,
  };
  const fixedW = cols.sno + cols.qty + cols.rate + cols.discount + cols.amount;
  const descW = doc.contentWidth - fixedW;

  const xSno = doc.marginX;
  const xDesc = xSno + cols.sno;
  const xQty = xDesc + descW;
  const xRate = xQty + cols.qty;
  const xDiscount = xRate + cols.rate;
  const xAmount = xDiscount + cols.discount;
  const tableRight = doc.marginX + doc.contentWidth;

  const drawTableHeader = () => {
    doc.ensureSpace(26);
    const y = doc.cursorY;
    doc.rect(doc.marginX, y - 18, doc.contentWidth, 20, SOFT, undefined);
    doc.text(xSno + 4, y - 12, '#', { size: 7.5, bold: true, color: MUTED });
    doc.text(xDesc + 4, y - 12, 'DESCRIPTION', { size: 7.5, bold: true, color: MUTED });
    doc.text(xQty + cols.qty - 4, y - 12, 'QTY', { size: 7.5, bold: true, color: MUTED, align: 'right' });
    doc.text(xRate + cols.rate - 4, y - 12, 'RATE', { size: 7.5, bold: true, color: MUTED, align: 'right' });
    if (hasDiscount) {
      doc.text(xDiscount + cols.discount - 4, y - 12, 'DISCOUNT', {
        size: 7.5,
        bold: true,
        color: MUTED,
        align: 'right',
      });
    }
    doc.text(xAmount + cols.amount - 4, y - 12, 'AMOUNT', { size: 7.5, bold: true, color: MUTED, align: 'right' });
    doc.cursorY = y - 20;
  };

  drawTableHeader();

  invoice.items.forEach((item, index) => {
    const descLines = wrapText(item.description || 'Item', descW - 8, 9, true);
    const typeLabel = TYPE_LABEL[item.billableType || ''] || item.billableType || '';
    const productBits = [item.model, item.serialNo && `SN ${item.serialNo}`, item.warranty, item.colour].filter(Boolean);
    const detailLines: string[] = [];
    if (typeLabel) detailLines.push(typeLabel);
    if (productBits.length) detailLines.push(productBits.join(' | '));
    const rowHeight = Math.max(22, descLines.length * 11 + detailLines.length * 10 + 8);

    doc.ensureSpace(rowHeight + 4);
    const top = doc.cursorY;
    let ty = top - 12;

    doc.text(xSno + 4, ty, String(index + 1), { size: 9, color: MUTED });
    for (const line of descLines) {
      doc.text(xDesc + 4, ty, line, { size: 9, bold: true, color: INK });
      ty -= 11;
    }
    for (const line of detailLines) {
      doc.text(xDesc + 4, ty, line, { size: 7.5, color: MUTED });
      ty -= 10;
    }

    const baseY = top - 12;
    doc.text(xQty + cols.qty - 4, baseY, String(item.quantity), { size: 9, color: INK, align: 'right' });
    doc.text(xRate + cols.rate - 4, baseY, money(item.unitPrice), { size: 9, color: INK, align: 'right' });
    if (hasDiscount) {
      doc.text(xDiscount + cols.discount - 4, baseY, money(item.discount), {
        size: 9,
        color: INK,
        align: 'right',
      });
    }
    doc.text(xAmount + cols.amount - 4, baseY, money(item.lineTotal), {
      size: 9,
      bold: true,
      color: INK,
      align: 'right',
    });

    doc.cursorY = top - rowHeight;
    doc.line(doc.marginX, doc.cursorY, tableRight, doc.cursorY, LINE, 0.5);
  });

  doc.moveDown(10);

  // Totals (right block) and words/terms (left block)
  const totalsW = 218;
  const totalsX = tableRight - totalsW;
  const leftBlockW = doc.contentWidth - totalsW - 18;

  const totalRows: Array<{ label: string; value: string; bold?: boolean; strong?: boolean; color?: PdfColor }> = [
    { label: 'Subtotal', value: money(invoice.subtotal) },
  ];
  if (hasDiscount) totalRows.push({ label: 'Discount', value: `- ${money(invoice.discountTotal)}` });
  if (Number(invoice.taxTotal || 0) > 0) totalRows.push({ label: 'Tax', value: money(invoice.taxTotal) });
  totalRows.push({ label: 'Total', value: money(invoice.grandTotal), bold: true, strong: true });
  totalRows.push({ label: 'Received', value: money(invoice.paidAmount) });
  totalRows.push({
    label: Number(invoice.outstanding || 0) > 0 ? 'Balance due' : 'Balance',
    value: money(invoice.outstanding),
    bold: true,
    color: Number(invoice.outstanding || 0) > 0 ? RED : GREEN,
  });

  const totalsHeight = 16 + totalRows.length * 16 + 8;

  // Left: amount in words
  let wordsY = doc.cursorY;
  doc.text(doc.marginX, wordsY, 'AMOUNT IN WORDS', { size: 7.5, bold: true, color: MUTED });
  wordsY -= 13;
  for (const line of wrapText(input.amountInWords, leftBlockW, 9, true)) {
    doc.text(doc.marginX, wordsY, line, { size: 9, bold: true, color: INK });
    wordsY -= 11;
  }

  if (invoice.notes) {
    wordsY -= 8;
    doc.text(doc.marginX, wordsY, 'NOTES', { size: 7.5, bold: true, color: MUTED });
    wordsY -= 12;
    for (const line of wrapText(invoice.notes, leftBlockW, 8.5)) {
      doc.text(doc.marginX, wordsY, line, { size: 8.5, color: MUTED });
      wordsY -= 10;
    }
  }

  if (clinic.terms.length) {
    wordsY -= 8;
    doc.text(doc.marginX, wordsY, 'TERMS & CONDITIONS', { size: 7.5, bold: true, color: MUTED });
    wordsY -= 12;
    clinic.terms.forEach((term, i) => {
      const lines = wrapText(`${i + 1}. ${term}`, leftBlockW, 8);
      for (const line of lines) {
        doc.text(doc.marginX, wordsY, line, { size: 8, color: MUTED });
        wordsY -= 10;
      }
    });
  }

  // Totals block
  let totalsY = doc.cursorY;
  doc.rect(totalsX, totalsY - totalsHeight, totalsW, totalsHeight, SOFT, LINE, 0.6);
  totalsY -= 16;
  for (const row of totalRows) {
    if (row.strong) {
      doc.line(totalsX + 8, totalsY + 10, totalsX + totalsW - 8, totalsY + 10, LINE, 0.8);
    }
    doc.text(totalsX + 8, totalsY, row.label, {
      size: row.strong ? 10 : 8.5,
      bold: row.bold,
      color: row.strong ? INK : MUTED,
    });
    doc.text(totalsX + totalsW - 8, totalsY, row.value, {
      size: row.strong ? 10 : 8.5,
      bold: row.bold,
      color: row.color || INK,
      align: 'right',
    });
    totalsY -= 16;
  }

  doc.cursorY = Math.min(wordsY, totalsY) - 12;

  if (invoice.paymentRefs.length) {
    doc.ensureSpace(18 + invoice.paymentRefs.length * 10);
    doc.text(doc.marginX, doc.cursorY, 'PAYMENT REFERENCE', { size: 7.5, bold: true, color: MUTED });
    doc.cursorY -= 12;
    for (const ref of invoice.paymentRefs) {
      doc.text(doc.marginX, doc.cursorY, `${paymentMethodLabel(ref.method)}: ${ref.reference}`, {
        size: 8.5,
        color: MUTED,
      });
      doc.cursorY -= 10;
    }
    doc.cursorY -= 4;
  }

  // Footer
  doc.ensureSpace(58);
  const footerY = doc.cursorY;
  doc.line(doc.marginX, footerY, tableRight, footerY, LINE, 0.8);
  doc.text(doc.marginX, footerY - 14, 'This is a computer-generated invoice and does not require a physical stamp.', {
    size: 8,
    color: MUTED,
  });
  doc.text(tableRight, footerY - 14, `For ${clinic.name}`, { size: 8.5, bold: true, color: INK, align: 'right' });
  doc.line(tableRight - 120, footerY - 40, tableRight, footerY - 40, MUTED, 0.7);
  doc.text(tableRight, footerY - 52, 'Authorised signatory', { size: 8, color: MUTED, align: 'right' });

  return doc.finalize();
}

export interface PaymentReceiptPdfInput {
  clinic: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
    gstin?: string;
    state?: string;
    logoText?: string;
  };
  payment: {
    id: string;
    paidAt: string | Date;
    method: string;
    reference?: string | null;
    amount: number | string;
    status: string;
  };
  patient: { name: string; patientNumber?: string; phone?: string; address?: string };
  invoice: { invoiceNumber?: string; grandTotal?: number | string; paidAmount?: number | string; outstanding?: number | string };
}

export function buildPaymentReceiptPdf(input: PaymentReceiptPdfInput): Buffer {
  const doc = new PdfBuilder(36);
  const { clinic, payment, patient, invoice } = input;
  const receiptNo = `RCP-${payment.id.slice(-8).toUpperCase()}`;

  drawHeader(doc, clinic, 'Payment Receipt', 'Official payment acknowledgement', [
    `Receipt No: ${receiptNo}`,
    `Date: ${formatDate(payment.paidAt)}`,
    ...(invoice.invoiceNumber ? [`Invoice No: ${invoice.invoiceNumber}`] : []),
  ]);

  const startY = doc.cursorY;
  const leftW = doc.contentWidth * 0.55;
  const rightX = doc.marginX + leftW + 18;
  const rightW = doc.contentWidth - leftW - 18;

  doc.text(doc.marginX, startY, 'RECEIVED FROM', { size: 7.5, bold: true, color: MUTED });
  let ly = startY - 14;
  doc.text(doc.marginX, ly, patient.name || 'Patient', { size: 12, bold: true, color: INK });
  ly -= 12;
  if (patient.patientNumber) {
    doc.text(doc.marginX, ly, `UHID ${patient.patientNumber}`, { size: 9, color: MUTED });
    ly -= 11;
  }
  if (patient.phone) {
    doc.text(doc.marginX, ly, `Mobile ${patient.phone}`, { size: 9, color: MUTED });
    ly -= 11;
  }
  if (patient.address) {
    for (const line of wrapText(patient.address, leftW, 9)) {
      doc.text(doc.marginX, ly, line, { size: 9, color: MUTED });
      ly -= 11;
    }
  }

  doc.text(rightX, startY, 'PAYMENT DETAILS', { size: 7.5, bold: true, color: MUTED });
  let ry = startY - 14;
  const rows: Array<[string, string]> = [
    ['Receipt no.', receiptNo],
    ['Payment date', formatDate(payment.paidAt)],
    ['Method', paymentMethodLabel(payment.method)],
    ...(payment.reference ? ([['Reference', payment.reference]] as Array<[string, string]>) : []),
    ['Status', payment.status],
  ];
  for (const [label, value] of rows) {
    doc.text(rightX, ry, label, { size: 9, color: MUTED });
    doc.text(rightX + rightW, ry, value, { size: 9, bold: true, color: INK, align: 'right' });
    ry -= 13;
  }

  doc.cursorY = Math.min(ly, ry) - 8;

  // Amount box
  const boxH = 54;
  doc.ensureSpace(boxH + 16);
  doc.rect(doc.marginX, doc.cursorY - boxH, doc.contentWidth, boxH, SOFT, LINE, 0.7);
  doc.text(doc.marginX + 14, doc.cursorY - 18, 'AMOUNT RECEIVED', { size: 8, bold: true, color: MUTED });
  doc.text(doc.marginX + 14, doc.cursorY - 39, money(payment.amount), {
    size: 20,
    bold: true,
    color: GREEN,
  });
  if (invoice.invoiceNumber) {
    doc.text(doc.marginX + doc.contentWidth - 14, doc.cursorY - 20, `Against invoice ${invoice.invoiceNumber}`, {
      size: 9,
      color: MUTED,
      align: 'right',
    });
  }
  if (invoice.grandTotal != null) {
    doc.text(
      doc.marginX + doc.contentWidth - 14,
      doc.cursorY - 36,
      `Invoice total ${money(invoice.grandTotal)}`,
      { size: 9, color: MUTED, align: 'right' },
    );
  }
  doc.cursorY -= boxH + 16;

  doc.ensureSpace(34);
  doc.line(doc.marginX, doc.cursorY, doc.pageWidth - doc.marginX, doc.cursorY, LINE, 0.8);
  doc.text(doc.marginX, doc.cursorY - 14, 'Thank you for your payment.', { size: 8.5, color: MUTED });
  doc.text(doc.pageWidth - doc.marginX, doc.cursorY - 14, `For ${clinic.name}`, {
    size: 8.5,
    bold: true,
    color: INK,
    align: 'right',
  });
  doc.line(doc.pageWidth - doc.marginX - 120, doc.cursorY - 42, doc.pageWidth - doc.marginX, doc.cursorY - 42, MUTED, 0.7);
  doc.text(doc.pageWidth - doc.marginX, doc.cursorY - 54, 'Authorised signatory', {
    size: 8,
    color: MUTED,
    align: 'right',
  });

  return doc.finalize();
}
