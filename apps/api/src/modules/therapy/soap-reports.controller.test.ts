import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { SoapReportsController } from './soap-reports.controller';
import { SoapGroupReportsService } from './soap-group-reports.service';
import { createHttpApp, http } from '../../test/http-app';

describe('SoapReportsController (HTTP)', () => {
  let app: INestApplication;
  const soapGroupReportsService = {
    listGroupSessions: vi.fn().mockResolvedValue([{ id: 'grp1', title: 'Social Skills' }]),
    createGroupSession: vi.fn().mockResolvedValue({ id: 'grp1', sessions: [] }),
    getGroupSession: vi.fn().mockResolvedValue({ id: 'grp1', sessions: [] }),
    updateGroupSharedContent: vi.fn().mockResolvedValue({ id: 'grp1' }),
    getPeriodicSummary: vi.fn().mockResolvedValue({ reportType: 'PROGRESS_REVIEW', goalProgressTable: [] }),
    exportCaseSoapJson: vi.fn().mockResolvedValue({ notes: [] }),
    getCaregiverSummary: vi.fn().mockResolvedValue({ noteId: 'n1', homeProgram: 'Practice daily' }),
  };

  beforeAll(async () => {
    app = await createHttpApp({
      controllers: [SoapReportsController],
      providers: [{ provide: SoapGroupReportsService, useValue: soapGroupReportsService }],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /therapy/group-sessions creates group session', async () => {
    const res = await http(app)
      .post('/therapy/group-sessions')
      .send({
        title: 'Social Communication Group',
        scheduledAt: '2026-12-14T10:00:00Z',
        participantCaseIds: ['c1', 'c2'],
      });
    expect(res.status).toBe(201);
    expect(soapGroupReportsService.createGroupSession).toHaveBeenCalledWith(
      'clinic_a',
      {
        title: 'Social Communication Group',
        scheduledAt: '2026-12-14T10:00:00Z',
        participantCaseIds: ['c1', 'c2'],
      },
      'user_admin_1',
    );
  });

  it('GET /therapy/cases/:caseId/periodic-summary builds summary', async () => {
    const res = await http(app).get('/therapy/cases/c1/periodic-summary?reportType=DISCHARGE_SUMMARY');
    expect(res.status).toBe(200);
    expect(soapGroupReportsService.getPeriodicSummary).toHaveBeenCalledWith('c1', 'clinic_a', {
      fromDate: undefined,
      toDate: undefined,
      reportType: 'DISCHARGE_SUMMARY',
    });
  });

  it('GET /therapy/soap-notes/:noteId/caregiver-summary returns caregiver view', async () => {
    const res = await http(app).get('/therapy/soap-notes/n1/caregiver-summary');
    expect(res.status).toBe(200);
    expect(soapGroupReportsService.getCaregiverSummary).toHaveBeenCalledWith('n1', 'clinic_a');
  });
});

