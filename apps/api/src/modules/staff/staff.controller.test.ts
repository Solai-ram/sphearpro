import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';
import { createHttpApp, http } from '../../test/http-app';

describe('StaffController (HTTP)', () => {
  let app: INestApplication;
  const staffService = {
    findAll: vi.fn().mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
    findMe: vi.fn().mockResolvedValue({ id: 'stf_me', userId: 'user_admin_1', name: 'Self' }),
    listProvidersDirectory: vi.fn().mockResolvedValue({ data: [{ id: 'stf1', name: 'Dr. Test', staffType: 'DOCTOR' }] }),
    create: vi.fn().mockResolvedValue({ id: 'stf1', name: 'Dr. Test', staffType: 'DOCTOR', isProvider: true }),
    createLoginForStaff: vi.fn().mockResolvedValue({ id: 'stf1', userId: 'u1', user: { id: 'u1', email: 'dr@clinic.in' } }),
  };

  beforeAll(async () => {
    app = await createHttpApp({
      controllers: [StaffController],
      providers: [{ provide: StaffService, useValue: staffService }],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /staff passes hasLogin and isActive filters with clinic context', async () => {
    const res = await http(app).get('/staff?hasLogin=false&isActive=true&staffType=DOCTOR');
    expect(res.status).toBe(200);
    expect(staffService.findAll).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      search: undefined,
      staffType: 'DOCTOR',
      isProvider: undefined,
      hasLogin: false,
      isActive: true,
      clinicId: 'clinic_a',
    });
  });

  it('POST /staff creates employee profile', async () => {
    const res = await http(app)
      .post('/staff')
      .send({ name: 'Dr. Test', staffType: 'DOCTOR', qualification: 'MASLP', registrationNumber: 'RCI-1234' });
    expect(res.status).toBe(201);
    expect(staffService.create).toHaveBeenCalledWith({
      name: 'Dr. Test',
      staffType: 'DOCTOR',
      qualification: 'MASLP',
      registrationNumber: 'RCI-1234',
      clinicId: 'clinic_a',
    });
  });

  it('POST /staff/:id/create-login creates login linked to employee', async () => {
    const res = await http(app)
      .post('/staff/stf1/create-login')
      .send({ email: 'dr@clinic.in', password: 'Password@123', roleIds: ['r_doc'] });
    expect(res.status).toBe(201);
    expect(staffService.createLoginForStaff).toHaveBeenCalledWith(
      'stf1',
      'clinic_a',
      { email: 'dr@clinic.in', password: 'Password@123', roleIds: ['r_doc'] },
      'user_admin_1',
    );
  });

  it('GET /staff/me scopes to logged-in user and clinic', async () => {
    const res = await http(app).get('/staff/me');
    expect(res.status).toBe(200);
    expect(staffService.findMe).toHaveBeenCalledWith('user_admin_1', 'clinic_a');
  });

  it('GET /staff/providers returns minimal clinic provider directory', async () => {
    const res = await http(app).get('/staff/providers');
    expect(res.status).toBe(200);
    expect(staffService.listProvidersDirectory).toHaveBeenCalledWith('clinic_a');
    expect(res.body.data).toHaveLength(1);
  });
});

