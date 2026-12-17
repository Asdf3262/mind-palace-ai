import { HttpStatus } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Response } from 'express';
import { DB } from '../database/database.module.js';
import { HealthController } from './health.controller.js';

async function controllerWith(execute: () => Promise<unknown>) {
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [{ provide: DB, useValue: { execute } }],
  }).compile();
  return moduleRef.get(HealthController);
}

function fakeResponse() {
  const status = vi.fn();
  const res = { status } as unknown as Response;
  status.mockReturnValue(res);
  return { res, status };
}

describe('HealthController', () => {
  it('reports ok when the database answers', async () => {
    const controller = await controllerWith(() => Promise.resolve({ rows: [] }));
    const { res, status } = fakeResponse();

    await expect(controller.check(res)).resolves.toEqual({ status: 'ok', database: 'up' });
    expect(status).not.toHaveBeenCalled();
  });

  it('reports degraded with 503 when the database is unreachable', async () => {
    const controller = await controllerWith(() => Promise.reject(new Error('ECONNREFUSED')));
    const { res, status } = fakeResponse();

    await expect(controller.check(res)).resolves.toEqual({ status: 'degraded', database: 'down' });
    expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });
});
