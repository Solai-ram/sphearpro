import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { DoctorDashboardService } from './doctor-dashboard.service';
import { TherapyDashboardService } from './therapy-dashboard.service';
import { createHttpApp, http } from '../../test/http-app';

describe('DashboardController (HTTP)', () => {
  let app: INestApplication;
  const dashboardService = {
    getMetrics: vi.fn().mockResolvedValue({}),
  };
  const doctorDashboardService = {
    listSelectableDoctors: vi.fn().mockResolvedValue([{ id: 'doc1', name: 'Dr. Ananya' }]),
    getDoctorPerformance: vi.fn().mockResolvedValue({ scope: 'ALL_DOCTORS', kpis: {} }),
  };
  const therapyDashboardService = {
    getTherapyPatientDashboard: vi.fn().mockResolvedValue({ kpis: {}, patients: [] }),
  };

  beforeAll(async () => {
    app = await createHttpApp({
      controllers: [DashboardController],
      providers: [
        { provide: DashboardService, useValue: dashboardService },
        { provide: DoctorDashboardService, useValue: doctorDashboardService },
        { provide: TherapyDashboardService, useValue: therapyDashboardService },
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /dashboard/doctors lists selectable doctors for clinic', async () => {
    const res = await http(app).get('/dashboard/doctors');
    expect(res.status).toBe(200);
    expect(doctorDashboardService.listSelectableDoctors).toHaveBeenCalledWith(
      'clinic_a',
      'user_admin_1',
      ['ADMIN'],
    );
  });

  it('GET /dashboard/doctor-performance passes doctorId and period', async () => {
    const res = await http(app).get('/dashboard/doctor-performance?doctorId=doc1&period=weekly');
    expect(res.status).toBe(200);
    expect(doctorDashboardService.getDoctorPerformance).toHaveBeenCalledWith({
      clinicId: 'clinic_a',
      userId: 'user_admin_1',
      roles: ['ADMIN'],
      doctorId: 'doc1',
      period: 'weekly',
      startDate: undefined,
      endDate: undefined,
    });
  });

  it('GET /dashboard/therapy-patients passes filters and clinic context', async () => {
    const res = await http(app).get('/dashboard/therapy-patients?attentionFilter=pending_soap');
    expect(res.status).toBe(200);
    expect(therapyDashboardService.getTherapyPatientDashboard).toHaveBeenCalledWith({
      clinicId: 'clinic_a',
      userId: 'user_admin_1',
      roles: ['ADMIN'],
      search: undefined,
      status: undefined,
      therapistId: undefined,
      attentionFilter: 'pending_soap',
    });
  });
});

