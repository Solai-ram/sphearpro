import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { SoapNoteController } from './soap-note.controller';
import { SoapNoteService } from './soap-note.service';
import { createHttpApp, http } from '../../test/http-app';

describe('SoapNoteController (HTTP)', () => {
  let app: INestApplication;
  const soapNoteService = {
    getSessionSoapWorkspace: vi.fn().mockResolvedValue({ header: { sessionId: 's1' }, goals: [], notes: [] }),
    saveStructuredNote: vi.fn().mockResolvedValue({ id: 'n1', status: 'DRAFT' }),
    getNoteWithDetails: vi.fn().mockResolvedValue({ id: 'n1', sessionId: 's1', status: 'DRAFT' }),
    signAndLockNote: vi.fn().mockResolvedValue({ id: 'n1', status: 'SIGNED_LOCKED' }),
    addAddendum: vi.fn().mockResolvedValue({ id: 'n1', status: 'ADDENDUM' }),
  };

  beforeAll(async () => {
    app = await createHttpApp({
      controllers: [SoapNoteController],
      providers: [{ provide: SoapNoteService, useValue: soapNoteService }],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /therapy/sessions/:sessionId/soap-workspace loads workspace', async () => {
    const res = await http(app).get('/therapy/sessions/s1/soap-workspace');
    expect(res.status).toBe(200);
    expect(soapNoteService.getSessionSoapWorkspace).toHaveBeenCalledWith('s1', 'clinic_a');
  });

  it('POST /therapy/sessions/:sessionId/soap-notes saves structured SOAP note', async () => {
    const res = await http(app)
      .post('/therapy/sessions/s1/soap-notes')
      .send({ reportedBy: 'PARENT', completeSession: true });
    expect(res.status).toBe(201);
    expect(soapNoteService.saveStructuredNote).toHaveBeenCalledWith(
      's1',
      'clinic_a',
      { reportedBy: 'PARENT', completeSession: true },
      'user_admin_1',
    );
  });

  it('POST /therapy/soap-notes/:noteId/sign signs and locks note', async () => {
    const res = await http(app).post('/therapy/soap-notes/n1/sign');
    expect(res.status).toBe(201);
    expect(soapNoteService.signAndLockNote).toHaveBeenCalledWith('n1', 'clinic_a', 'user_admin_1');
  });

  it('POST /therapy/soap-notes/:noteId/addendum adds post-lock addendum', async () => {
    const res = await http(app)
      .post('/therapy/soap-notes/n1/addendum')
      .send({ reason: 'Clarification', content: 'Updated home practice count' });
    expect(res.status).toBe(201);
    expect(soapNoteService.addAddendum).toHaveBeenCalledWith(
      'n1',
      'clinic_a',
      { reason: 'Clarification', content: 'Updated home practice count' },
      'user_admin_1',
    );
  });
});

