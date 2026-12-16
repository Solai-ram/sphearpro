import {
  Injectable,
  Inject,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { AuditService } from '../audit/audit.service';

export function toWhatsAppChatId(phone: string, defaultCountryCode = '91'): string {
  const digits = (phone || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) throw new BadRequestException('Valid recipient phone number is required');
  const full = digits.length === 10 ? `${defaultCountryCode}${digits}` : digits;
  return `${full}@c.us`;
}

export function verifyOpenWASignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader?.startsWith('sha256=')) return false;
  const expected = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

@Injectable()
export class OpenWaService {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly webhookSecret?: string;
  private readonly webhookUrl: string;

  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private config: ConfigService,
    private auditService: AuditService,
  ) {
    this.baseUrl = (this.config.get<string>('OPENWA_BASE_URL') || 'http://openwa-api:2785').replace(/\/$/, '');
    this.apiKey = this.config.get<string>('OPENWA_API_KEY') || undefined;
    this.webhookSecret = this.config.get<string>('OPENWA_WEBHOOK_SECRET') || undefined;
    const apiUrl = (this.config.get<string>('API_URL') || 'http://api:4000').replace(/\/$/, '');
    this.webhookUrl = `${apiUrl}/api/v1/whatsapp/webhook`;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    if (!this.apiKey) {
      throw new BadRequestException('OpenWA API key (OPENWA_API_KEY) is not configured');
    }
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'X-API-Key': this.apiKey,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new BadRequestException(`OpenWA ${res.status}: ${text || res.statusText}`);
    }
    return res.json() as Promise<T>;
  }

  private async getClinic(clinicId: string) {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: {
        id: true,
        name: true,
        openwaSessionId: true,
        openwaPhone: true,
        openwaStatus: true,
        whatsappAutoSendBills: true,
        whatsappAutoSendReports: true,
      },
    });
    if (!clinic) throw new NotFoundException('Clinic not found');
    return clinic;
  }

  async connectClinic(clinicId: string, actorId?: string) {
    await this.getClinic(clinicId);
    if (!this.isConfigured()) {
      throw new BadRequestException(
        'OpenWA is not configured. Set OPENWA_BASE_URL and OPENWA_API_KEY in .env (e.g. via SSH tunnel to port 2785) to generate a live QR code.',
      );
    }

    const sessionName = `clinic-${clinicId}`;
    const existing = await this.request<Array<{ id: string; status: string; phoneNumber?: string | null }>>(
      `/api/sessions?name=${encodeURIComponent(sessionName)}`,
    );

    const session =
      existing[0] ??
      (await this.request<{ id: string; status: string; phoneNumber?: string | null }>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({ name: sessionName }),
      }));

    if (session.status !== 'ready' && session.status !== 'qr_ready') {
      await this.request(`/api/sessions/${session.id}/start`, { method: 'POST' });
    }

    // Register webhook idempotently (non-fatal if local/private URL is blocked by OpenWA SSRF guard)
    try {
      const webhooks = await this.request<Array<{ url: string }>>(`/api/sessions/${session.id}/webhooks`);
      if (!webhooks.some((w) => w.url === this.webhookUrl)) {
        await this.request(`/api/sessions/${session.id}/webhooks`, {
          method: 'POST',
          body: JSON.stringify({
            url: this.webhookUrl,
            events: ['message.received', 'message.ack', 'message.failed', 'session.status', 'session.authenticated', 'session.disconnected'],
            ...(this.webhookSecret ? { secret: this.webhookSecret } : {}),
          }),
        });
      }
    } catch (err) {
      console.warn('[OpenWaService] Webhook registration skipped:', err instanceof Error ? err.message : err);
    }

    await this.prisma.clinic.update({
      where: { id: clinicId },
      data: {
        openwaSessionId: session.id,
        openwaStatus: session.status,
        ...(session.phoneNumber ? { openwaPhone: session.phoneNumber } : {}),
      },
    });

    await this.auditService.log({
      clinicId,
      actorId,
      actorType: 'user',
      action: 'WHATSAPP_SESSION_CONNECT_INITIATED',
      entityType: 'Clinic',
      entityId: clinicId,
      result: 'SUCCESS',
      metadata: { sessionId: session.id, status: session.status },
    });

    return { sessionId: session.id, status: session.status, phoneNumber: session.phoneNumber ?? null, mocked: false };
  }

  async getQr(clinicId: string) {
    const clinic = await this.getClinic(clinicId);
    if (!clinic.openwaSessionId) {
      throw new BadRequestException('WhatsApp session not initialized. Click Link WhatsApp first.');
    }
    if (!this.isConfigured()) {
      return { qrCode: null, status: clinic.openwaStatus || 'ready', mocked: true };
    }
    return this.request<{ qrCode: string; status: string }>(
      `/api/sessions/${clinic.openwaSessionId}/qr`,
    );
  }

  async getStatus(clinicId: string) {
    const clinic = await this.getClinic(clinicId);
    if (!clinic.openwaSessionId) {
      return {
        configured: this.isConfigured(),
        sessionId: null,
        status: 'disconnected',
        phoneNumber: null,
        autoSendBills: clinic.whatsappAutoSendBills,
        autoSendReports: clinic.whatsappAutoSendReports,
      };
    }

    if (!this.isConfigured()) {
      return {
        configured: false,
        sessionId: clinic.openwaSessionId,
        status: clinic.openwaStatus || 'disconnected',
        phoneNumber: clinic.openwaPhone,
        autoSendBills: clinic.whatsappAutoSendBills,
        autoSendReports: clinic.whatsappAutoSendReports,
        mocked: true,
      };
    }

    try {
      const live = await this.request<{ id: string; status: string; phoneNumber?: string | null }>(
        `/api/sessions/${clinic.openwaSessionId}`,
      );
      if (live.status !== clinic.openwaStatus || (live.phoneNumber ?? null) !== clinic.openwaPhone) {
        await this.prisma.clinic.update({
          where: { id: clinicId },
          data: {
            openwaStatus: live.status,
            openwaPhone: live.phoneNumber ?? null,
          },
        });
      }
      return {
        configured: true,
        sessionId: live.id,
        status: live.status,
        phoneNumber: live.phoneNumber ?? null,
        autoSendBills: clinic.whatsappAutoSendBills,
        autoSendReports: clinic.whatsappAutoSendReports,
      };
    } catch {
      return {
        configured: true,
        sessionId: clinic.openwaSessionId,
        status: clinic.openwaStatus || 'disconnected',
        phoneNumber: clinic.openwaPhone,
        autoSendBills: clinic.whatsappAutoSendBills,
        autoSendReports: clinic.whatsappAutoSendReports,
      };
    }
  }

  async updateAutomationSettings(
    clinicId: string,
    data: { whatsappAutoSendBills?: boolean; whatsappAutoSendReports?: boolean },
    actorId?: string,
  ) {
    // Only bills/invoices are sent on WhatsApp now; report auto-send is ignored.
    const updated = await this.prisma.clinic.update({
      where: { id: clinicId },
      data: {
        ...(data.whatsappAutoSendBills !== undefined
          ? { whatsappAutoSendBills: data.whatsappAutoSendBills }
          : {}),
        whatsappAutoSendReports: false,
      },
      select: {
        whatsappAutoSendBills: true,
        whatsappAutoSendReports: true,
      },
    });

    await this.auditService.log({
      clinicId,
      actorId,
      actorType: 'user',
      action: 'WHATSAPP_AUTOMATION_UPDATED',
      entityType: 'Clinic',
      entityId: clinicId,
      result: 'SUCCESS',
      metadata: updated,
    });

    return updated;
  }

  async listBillMessages(
    clinicId: string,
    params: {
      page?: number;
      limit?: number;
      status?: string;
      search?: string;
      startDate?: string;
      endDate?: string;
    } = {},
  ) {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
    const skip = (page - 1) * limit;

    const baseWhere: any = {
      clinicId,
      channel: 'WHATSAPP',
      type: { in: ['INVOICE', 'PAYMENT_RECEIPT'] },
      mediaFilename: { not: null },
    };
    const where: any = { ...baseWhere };
    if (params.status) where.status = params.status;
    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { to: { contains: q, mode: 'insensitive' } },
        { patient: { name: { contains: q, mode: 'insensitive' } } },
        { invoice: { invoiceNumber: { contains: q, mode: 'insensitive' } } },
      ];
    }
    if (params.startDate || params.endDate) {
      where.createdAt = {};
      if (params.startDate) where.createdAt.gte = new Date(params.startDate);
      if (params.endDate) where.createdAt.lte = new Date(params.endDate);
    }

    const [data, total, grouped] = await Promise.all([
      this.prisma.communicationMessage.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          patient: { select: { id: true, name: true, patientNumber: true, phone: true } },
          invoice: { select: { id: true, invoiceNumber: true, grandTotal: true, status: true } },
        },
      }),
      this.prisma.communicationMessage.count({ where }),
      this.prisma.communicationMessage.groupBy({
        by: ['status'],
        where: baseWhere,
        _count: { _all: true },
      }),
    ]);

    const counts: Record<string, number> = {};
    for (const row of grouped || []) {
      counts[row.status] = Number(row._count?._all || 0);
    }

    return {
      data,
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      summary: {
        total: Object.values(counts).reduce((a, b) => a + b, 0),
        queued: counts.QUEUED || 0,
        sent: counts.SENT || 0,
        delivered: counts.DELIVERED || 0,
        read: counts.READ || 0,
        failed: counts.FAILED || 0,
      },
    };
  }

  async disconnect(clinicId: string, actorId?: string) {
    const clinic = await this.getClinic(clinicId);
    if (clinic.openwaSessionId && this.isConfigured()) {
      await this.request(`/api/sessions/${clinic.openwaSessionId}/logout`, { method: 'POST' }).catch(
        () => undefined,
      );
    }

    await this.prisma.clinic.update({
      where: { id: clinicId },
      data: { openwaStatus: 'disconnected', openwaPhone: null },
    });

    await this.auditService.log({
      clinicId,
      actorId,
      actorType: 'user',
      action: 'WHATSAPP_DISCONNECTED',
      entityType: 'Clinic',
      entityId: clinicId,
      result: 'SUCCESS',
    });

    return { status: 'disconnected' };
  }

  async sendTextForClinic(
    clinicId: string,
    input: {
      to: string;
      text: string;
      patientId?: string;
      invoiceId?: string;
      referenceType?: string;
      referenceId?: string;
      type?: 'APPOINTMENT_REMINDER' | 'THERAPY_REMINDER' | 'PAYMENT_RECEIPT' | 'INVOICE' | 'GENERIC';
    },
  ) {
    const clinic = await this.getClinic(clinicId);
    const chatId = toWhatsAppChatId(input.to);
    const msg = await this.prisma.communicationMessage.create({
      data: {
        clinicId,
        patientId: input.patientId ?? null,
        invoiceId: input.invoiceId ?? null,
        type: input.type ?? 'GENERIC',
        channel: 'WHATSAPP',
        to: chatId.replace(/@c\.us$/, ''),
        content: input.text,
        status: 'QUEUED',
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
      },
    });

    if (!this.isConfigured() || !clinic.openwaSessionId || clinic.openwaStatus !== 'ready') {
      const mocked = !this.isConfigured();
      if (!mocked) {
        const updated = await this.prisma.communicationMessage.update({
          where: { id: msg.id },
          data: {
            status: 'FAILED',
            failedAt: new Date(),
            failureReason: 'Clinic WhatsApp is not linked/ready',
          },
        });
        throw new BadRequestException(updated.failureReason);
      }
      console.log(`[OPENWA MOCK TEXT] To: ${chatId}\n${input.text}`);
      return this.prisma.communicationMessage.update({
        where: { id: msg.id },
        data: {
          status: 'DELIVERED',
          sentAt: new Date(),
          deliveredAt: new Date(),
          providerMsgId: `wamid.mock.${Date.now()}`,
        },
      });
    }

    try {
      const res = await this.request<{ id?: string; messageId?: string }>(
        `/api/sessions/${clinic.openwaSessionId}/messages/send-text`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': randomUUID() },
          body: JSON.stringify({ chatId, text: input.text }),
        },
      );
      return this.prisma.communicationMessage.update({
        where: { id: msg.id },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          providerMsgId: res.id || res.messageId || null,
        },
      });
    } catch (err) {
      await this.prisma.communicationMessage.update({
        where: { id: msg.id },
        data: {
          status: 'FAILED',
          failedAt: new Date(),
          failureReason: err instanceof Error ? err.message : 'WhatsApp send failed',
        },
      });
      throw err;
    }
  }

  async sendDocumentForClinic(
    clinicId: string,
    input: {
      to: string;
      buffer: Buffer;
      mimeType: string;
      filename: string;
      caption: string;
      patientId?: string;
      invoiceId?: string;
      referenceType?: string;
      referenceId?: string;
      type?: 'APPOINTMENT_REMINDER' | 'THERAPY_REMINDER' | 'PAYMENT_RECEIPT' | 'INVOICE' | 'GENERIC';
    },
  ) {
    const clinic = await this.getClinic(clinicId);
    const chatId = toWhatsAppChatId(input.to);
    const msg = await this.prisma.communicationMessage.create({
      data: {
        clinicId,
        patientId: input.patientId ?? null,
        invoiceId: input.invoiceId ?? null,
        type: input.type ?? 'GENERIC',
        channel: 'WHATSAPP',
        to: chatId.replace(/@c\.us$/, ''),
        content: input.caption,
        mediaFilename: input.filename,
        status: 'QUEUED',
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
      },
    });

    if (!this.isConfigured() || !clinic.openwaSessionId || clinic.openwaStatus !== 'ready') {
      if (!this.isConfigured()) {
        console.log(
          `[OPENWA MOCK DOC] To: ${chatId} File: ${input.filename} (${input.buffer.length} bytes)\n${input.caption}`,
        );
        return this.prisma.communicationMessage.update({
          where: { id: msg.id },
          data: {
            status: 'DELIVERED',
            sentAt: new Date(),
            deliveredAt: new Date(),
            providerMsgId: `wamid.mock.doc.${Date.now()}`,
          },
        });
      }
      await this.prisma.communicationMessage.update({
        where: { id: msg.id },
        data: {
          status: 'FAILED',
          failedAt: new Date(),
          failureReason: 'Clinic WhatsApp is not linked/ready',
        },
      });
      throw new BadRequestException('Clinic WhatsApp is not linked/ready');
    }

    try {
      const res = await this.request<{ id?: string; messageId?: string }>(
        `/api/sessions/${clinic.openwaSessionId}/messages/send-document`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': randomUUID() },
          body: JSON.stringify({
            chatId,
            base64: input.buffer.toString('base64'),
            mimetype: input.mimeType,
            filename: input.filename,
            caption: input.caption,
          }),
        },
      );
      return this.prisma.communicationMessage.update({
        where: { id: msg.id },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          providerMsgId: res.id || res.messageId || null,
        },
      });
    } catch (err) {
      await this.prisma.communicationMessage.update({
        where: { id: msg.id },
        data: {
          status: 'FAILED',
          failedAt: new Date(),
          failureReason: err instanceof Error ? err.message : 'WhatsApp document send failed',
        },
      });
      throw err;
    }
  }

  async handleWebhook(
    rawBody: Buffer | string,
    signatureHeader: string | undefined,
    eventHeader: string | undefined,
    body: any,
  ) {
    if (this.webhookSecret) {
      if (!verifyOpenWASignature(rawBody, signatureHeader, this.webhookSecret)) {
        throw new UnauthorizedException('Invalid OpenWA webhook signature');
      }
    }

    const event = eventHeader || body?.event;
    const sessionId = body?.sessionId || body?.session?.id;

    if (
      sessionId &&
      (event === 'session.status' ||
        event === 'session.authenticated' ||
        event === 'session.disconnected')
    ) {
      const status =
        event === 'session.disconnected'
          ? 'disconnected'
          : body?.status || body?.session?.status || 'ready';
      const phoneNumber = body?.phoneNumber ?? body?.session?.phoneNumber ?? undefined;
      await this.prisma.clinic.updateMany({
        where: { openwaSessionId: sessionId },
        data: {
          openwaStatus: status,
          ...(phoneNumber !== undefined ? { openwaPhone: phoneNumber } : {}),
        },
      });
    }

    if (event === 'message.ack' || event === 'message.failed') {
      const providerMsgId = body?.messageId || body?.id;
      if (providerMsgId) {
        const ack = Number(body?.ack ?? 0);
        if (event === 'message.failed') {
          await this.prisma.communicationMessage.updateMany({
            where: { providerMsgId },
            data: { status: 'FAILED', failedAt: new Date(), failureReason: body?.error || 'Failed' },
          });
        } else if (ack >= 3) {
          await this.prisma.communicationMessage.updateMany({
            where: { providerMsgId },
            data: { status: 'READ', readAt: new Date(), deliveredAt: new Date() },
          });
        } else if (ack >= 2) {
          await this.prisma.communicationMessage.updateMany({
            where: { providerMsgId },
            data: { status: 'DELIVERED', deliveredAt: new Date() },
          });
        }
      }
    }

    return { ok: true };
  }
}

