import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { SoapMastersController } from './soap-masters.controller';
import { SoapTemplateService } from './soap-template.service';
import { SoapGoalsService } from './soap-goals.service';
import { createHttpApp, http } from '../../test/http-app';

describe('SoapMastersController (HTTP)', () => {
  let app: INestApplication;
  const soapTemplateService = {
    listTemplates: vi.fn().mockResolvedValue([{ id: 'tpl1', name: 'Speech (Default)' }]),
    resolveDefaultTemplate: vi.fn().mockResolvedValue({ id: 'tpl1', isDefault: true }),
    setDefaultTemplate: vi.fn().mockResolvedValue({ id: 'tpl1', isDefault: true }),
    createTemplate: vi.fn().mockResolvedValue({ id: 'tpl2', name: 'Custom' }),
  };
  const soapGoalsService = {
    listCaseGoals: vi.fn().mockResolvedValue([{ id: 'ltg1', shortTermGoals: [] }]),
    createLongTermGoal: vi.fn().mockResolvedValue({ id: 'ltg1', domain: 'Expressive language' }),
    createShortTermGoal: vi.fn().mockResolvedValue({ id: 'stg1', metricType: 'TRIALS_CORRECT' }),
  };

  beforeAll(async () => {
    app = await createHttpApp({
      controllers: [SoapMastersController],
      providers: [
        { provide: SoapTemplateService, useValue: soapTemplateService },
        { provide: SoapGoalsService, useValue: soapGoalsService },
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /therapy/soap-templates uses clinic context', async () => {
    const res = await http(app).get('/therapy/soap-templates?discipline=SPEECH_LANGUAGE');
    expect(res.status).toBe(200);
    expect(soapTemplateService.listTemplates).toHaveBeenCalledWith('clinic_a', {
      therapyTypeId: undefined,
      discipline: 'SPEECH_LANGUAGE',
      includeInactive: false,
    });
  });

  it('POST /therapy/soap-templates/:id/set-default sets default template', async () => {
    const res = await http(app).post('/therapy/soap-templates/tpl1/set-default');
    expect(res.status).toBe(201);
    expect(soapTemplateService.setDefaultTemplate).toHaveBeenCalledWith(
      'tpl1',
      'clinic_a',
      'user_admin_1',
    );
  });

  it('GET /therapy/cases/:caseId/goals lists LTG and STG hierarchy', async () => {
    const res = await http(app).get('/therapy/cases/case1/goals');
    expect(res.status).toBe(200);
    expect(soapGoalsService.listCaseGoals).toHaveBeenCalledWith('case1', 'clinic_a');
  });

  it('POST /therapy/cases/:caseId/goals/ltg creates LTG', async () => {
    const res = await http(app)
      .post('/therapy/cases/case1/goals/ltg')
      .send({ domain: 'Expressive language', goalText: 'Use 2-word phrases' });
    expect(res.status).toBe(201);
    expect(soapGoalsService.createLongTermGoal).toHaveBeenCalledWith(
      'case1',
      'clinic_a',
      { domain: 'Expressive language', goalText: 'Use 2-word phrases' },
      'user_admin_1',
    );
  });

  it('POST /therapy/goals/ltg/:ltgId/stg creates STG', async () => {
    const res = await http(app)
      .post('/therapy/goals/ltg/ltg1/stg')
      .send({ goalText: 'Request using more', metricType: 'TRIALS_CORRECT' });
    expect(res.status).toBe(201);
    expect(soapGoalsService.createShortTermGoal).toHaveBeenCalledWith(
      'ltg1',
      'clinic_a',
      { goalText: 'Request using more', metricType: 'TRIALS_CORRECT' },
      'user_admin_1',
    );
  });
});
