import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let controller: AppController;
  const query = vi.fn();

  beforeEach(async () => {
    query.mockReset();
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService, { provide: getDataSourceToken(), useValue: { query } }],
    }).compile();
    controller = app.get(AppController);
  });

  it('returns API info with the docs path', () => {
    expect(controller.getInfo()).toMatchObject({ name: 'Korzinka API', docs: '/docs' });
  });

  it('reports ok when the database answers', async () => {
    query.mockResolvedValue([{ '?column?': 1 }]);
    await expect(controller.health()).resolves.toEqual({ status: 'ok', database: 'up' });
  });

  it('reports 503 when the database is down', async () => {
    query.mockRejectedValue(new Error('connection refused'));
    await expect(controller.health()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
