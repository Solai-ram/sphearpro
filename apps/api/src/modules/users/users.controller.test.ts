import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { createHttpApp, http } from '../../test/http-app';

describe('UsersController (HTTP)', () => {
  let app: INestApplication;
  const usersService = {
    getAccessProfile: vi.fn().mockResolvedValue({
      user: { id: 'u1', name: 'Priya' },
      roleIds: ['r1'],
      rolePermissionIds: ['p1'],
      userOverrides: [],
      effectivePermissionIds: ['p1'],
    }),
    saveAccessProfile: vi.fn().mockResolvedValue({
      user: { id: 'u1', name: 'Priya' },
      roleIds: ['r1'],
      rolePermissionIds: ['p1'],
      userOverrides: [{ permissionId: 'p2', granted: true }],
      effectivePermissionIds: ['p1', 'p2'],
    }),
  };

  beforeAll(async () => {
    app = await createHttpApp({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersService }],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /users/:id/access-profile returns user permissions profile', async () => {
    const res = await http(app).get('/users/u1/access-profile');
    expect(res.status).toBe(200);
    expect(usersService.getAccessProfile).toHaveBeenCalledWith('u1', 'clinic_a');
  });

  it('PUT /users/:id/permissions saves bulk user overrides', async () => {
    const res = await http(app)
      .put('/users/u1/permissions')
      .send({ roleIds: ['r1'], effectivePermissionIds: ['p1', 'p2'] });
    expect(res.status).toBe(200);
    expect(usersService.saveAccessProfile).toHaveBeenCalledWith(
      'u1',
      { roleIds: ['r1'], effectivePermissionIds: ['p1', 'p2'] },
      'user_admin_1',
      'clinic_a',
    );
  });
});

