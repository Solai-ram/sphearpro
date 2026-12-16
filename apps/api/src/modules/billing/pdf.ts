/**
 * Minimal dependency-free PDF writer for clinic invoices, receipts and simple text documents.
 * Supports multiple A4 pages, text alignment, lines, filled boxes and a simple table layout.
 */

const PAGE_W = 595.28; // A4 width in points
const PAGE_H = 841.89; // A4 height in points

function cleanText(value: string): string {
  return String(value ?? '')
    .replace(/₹/g, 'Rs.')
    .replace(/[–—]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E]/g, '');
}

function pdfEscape(value: string): string {
  return cleanText(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function num(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

export function textWidth(text: string, size: number, bold = false): number {
  return cleanText(text).length * size * (bold ? 0.55 : 0.5);
}

export function wrapText(text: string, maxWidth: number, size: number, bold = false): string[] {
  const clean = cleanText(text);
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (textWidth(candidate, size, bold) <= maxWidth || !current) {
      // Hard-break a single very long word
      if (!current && textWidth(word, size, bold) > maxWidth) {
        let rest = word;
        while (textWidth(rest, size, bold) > maxWidth) {
          let cut = Math.max(1, Math.floor(maxWidth / (size * (bold ? 0.55 : 0.5))));
          lines.push(rest.slice(0, cut));
          rest = rest.slice(cut);
        }
        current = rest;
      } else {
        current = candidate;
      }
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

export type PdfColor = [number, number, number];

export interface PdfTextOptions {
  size?: number;
  bold?: boolean;
  color?: PdfColor;
  align?: 'left' | 'right' | 'center';
  maxWidth?: number;
}

export class PdfBuilder {
  private pages: string[] = [];
  private ops: string[] = [];
  private y = PAGE_H - 40;
  private pageNumber = 1;

  readonly marginX: number;
  readonly pageWidth = PAGE_W;
  readonly pageHeight = PAGE_H;

  constructor(marginX = 36) {
    this.marginX = marginX;
  }

  get contentWidth(): number {
    return this.pageWidth - this.marginX * 2;
  }

  get cursorY(): number {
    return this.y;
  }

  set cursorY(value: number) {
    this.y = value;
  }

  get bottomLimit(): number {
    return 42;
  }

  ensureSpace(height: number): void {
    if (this.y - height < this.bottomLimit) {
      this.addPage();
    }
  }

  addPage(): void {
    this.pages.push(this.ops.join('\n'));
    this.ops = [];
    this.pageNumber += 1;
    this.y = this.pageHeight - 40;
    if (this.pageNumber > 1) {
      this.text(this.marginX, this.y, 'Continued...', { size: 8, color: [0.45, 0.5, 0.56] });
      this.moveDown(14);
    }
  }

  moveDown(points: number): void {
    this.y -= points;
  }

  text(x: number, y: number, value: string, options: PdfTextOptions = {}): void {
    const size = options.size ?? 10;
    const bold = options.bold ?? false;
    const color = options.color ?? [0.1, 0.14, 0.2];
    let drawX = x;
    if (options.align === 'right') {
      drawX = x - textWidth(value, size, bold);
    } else if (options.align === 'center') {
      drawX = x - textWidth(value, size, bold) / 2;
    }
    const font = bold ? '/F2' : '/F1';
    this.ops.push(
      `BT ${font} ${num(size)} Tf ${num(color[0])} ${num(color[1])} ${num(color[2])} rg 1 0 0 1 ${num(drawX)} ${num(y)} Tm (${pdfEscape(value)}) Tj ET`,
    );
  }

  /** Draw wrapped text starting at current cursor and advance cursor. */
  paragraph(
    value: string,
    options: PdfTextOptions & { x?: number; lineHeight?: number; gapAfter?: number } = {},
  ): void {
    const size = options.size ?? 10;
    const lineHeight = options.lineHeight ?? size * 1.35;
    const maxWidth = options.maxWidth ?? this.contentWidth;
    const x = options.x ?? this.marginX;
    const lines = wrapText(value, maxWidth, size, options.bold ?? false);
    for (const line of lines) {
      this.ensureSpace(lineHeight);
      this.y -= lineHeight;
      this.text(
        options.align === 'center' ? x + maxWidth / 2 : options.align === 'right' ? x + maxWidth : x,
        this.y,
        line,
        { ...options },
      );
    }
    if (options.gapAfter) this.y -= options.gapAfter;
  }

  line(x1: number, y1: number, x2: number, y2: number, color: PdfColor = [0.84, 0.88, 0.92], width = 0.7): void {
    this.ops.push(
      `q ${num(color[0])} ${num(color[1])} ${num(color[2])} RG ${num(width)} w ${num(x1)} ${num(y1)} m ${num(x2)} ${num(y2)} l S Q`,
    );
  }

  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    fill?: PdfColor,
    stroke?: PdfColor,
    lineWidth = 0.7,
  ): void {
    if (fill) {
      this.ops.push(
        `q ${num(fill[0])} ${num(fill[1])} ${num(fill[2])} rg ${num(x)} ${num(y)} ${num(w)} ${num(h)} re f Q`,
      );
    }
    if (stroke) {
      this.ops.push(
        `q ${num(stroke[0])} ${num(stroke[1])} ${num(stroke[2])} RG ${num(lineWidth)} w ${num(x)} ${num(y)} ${num(w)} ${num(h)} re S Q`,
      );
    }
  }

  private buildPdf(): Buffer {
    this.pages.push(this.ops.join('\n'));
    const pageCount = this.pages.length;
    const objects: string[] = [];

    // Reserve object numbers:
    // 1 catalog, 2 pages, 3 F1, 4 F2, then for each page: page obj + content stream obj
    const pageObjIds: number[] = [];
    for (let i = 0; i < pageCount; i += 1) {
      pageObjIds.push(5 + i * 2);
    }

    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[2] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`;
    objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
    objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';

    this.pages.forEach((content, index) => {
      const pageId = pageObjIds[index];
      const contentId = pageId + 1;
      objects[pageId] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(PAGE_W)} ${num(PAGE_H)}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
      const length = Buffer.byteLength(content, 'latin1');
      objects[contentId] = `<< /Length ${length} >>\nstream\n${content}\nendstream`;
    });

    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [0];
    for (let i = 1; i < objects.length; i += 1) {
      offsets[i] = Buffer.byteLength(pdf, 'latin1');
      pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
    }
    const xrefStart = Buffer.byteLength(pdf, 'latin1');
    pdf += `xref\n0 ${objects.length}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i < objects.length; i += 1) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer << /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
    return Buffer.from(pdf, 'latin1');
  }

  finalize(): Buffer {
    return this.buildPdf();
  }
}

/** Simple single-column text PDF (kept for generic text documents). */
export function buildTextPdf(title: string, lines: string[]): Buffer {
  const doc = new PdfBuilder(50);
  doc.cursorY = PAGE_H - 64;
  doc.text(50, doc.cursorY, title, { size: 16, bold: true });
  doc.moveDown(10);
  doc.line(50, doc.cursorY, doc.pageWidth - 50, doc.cursorY, [0.1, 0.3, 0.43], 1.5);
  doc.moveDown(8);
  for (const line of lines) {
    if (!cleanText(line)) {
      doc.moveDown(6);
      continue;
    }
    doc.paragraph(line, { size: 10, maxWidth: doc.pageWidth - 100 });
  }
  return doc.finalize();
}
