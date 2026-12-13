import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { WhatsappController } from './whatsapp.controller';
import { OpenWaService, toWhatsAppChatId, verifyOpenWASignature } from './openwa.service';
import { createHttpApp, http } from '../../test/http-app';

describe('WhatsappController & OpenWA helpers', () => {
  let app: INestApplication;
  const openWaService = {
    connectClinic: vi.fn().mockResolvedValue({ sessionId: 's1', status: 'qr_ready' }),
    getQr: vi.fn().mockResolvedValue({ qrCode: 'data:image/png;base64,abc', status: 'qr_ready' }),
    getStatus: vi.fn().mockResolvedValue({ status: 'ready', phoneNumber: '919876543210' }),
    updateAutomationSettings: vi.fn().mockResolvedValue({ whatsappAutoSendBills: true }),
    disconnect: vi.fn().mockResolvedValue({ status: 'disconnected' }),
    sendTextForClinic: vi.fn().mockResolvedValue({ id: 'm1', status: 'SENT' }),
    handleWebhook: vi.fn().mockResolvedValue({ ok: true }),
  };

  beforeAll(async () => {
    app = await createHttpApp({
      controllers: [WhatsappController],
      providers: [{ provide: OpenWaService, useValue: openWaService }],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('normalizes 10-digit Indian phone numbers to WhatsApp chatId', () => {
    expect(toWhatsAppChatId('9876543210')).toBe('919876543210@c.us');
    expect(toWhatsAppChatId('+91 98765-43210')).toBe('919876543210@c.us');
  });

  it('verifies OpenWA HMAC-SHA256 webhook signatures', () => {
    const body = Buffer.from(JSON.stringify({ event: 'session.status', status: 'ready' }));
    const secret = 'super-secret-key-12345';
    const sig = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
    expect(verifyOpenWASignature(body, sig, secret)).toBe(true);
    expect(verifyOpenWASignature(body, 'sha256=bad', secret)).toBe(false);
  });

  it('POST /whatsapp/connect initializes clinic session', async () => {
    const res = await http(app).post('/whatsapp/connect');
    expect(res.status).toBe(201);
    expect(openWaService.connectClinic).toHaveBeenCalledWith('clinic_a', 'user_admin_1');
  });

  it('GET /whatsapp/qr returns QR payload', async () => {
    const res = await http(app).get('/whatsapp/qr');
    expect(res.status).toBe(200);
    expect(res.body.qrCode).toContain('data:image/png;base64');
  });

  it('PATCH /whatsapp/automation updates auto-send flags', async () => {
    const res = await http(app)
      .patch('/whatsapp/automation')
      .send({ whatsappAutoSendBills: true, whatsappAutoSendReports: true });
    expect(res.status).toBe(200);
    expect(openWaService.updateAutomationSettings).toHaveBeenCalledWith(
      'clinic_a',
      { whatsappAutoSendBills: true, whatsappAutoSendReports: true },
      'user_admin_1',
    );
  });
});

