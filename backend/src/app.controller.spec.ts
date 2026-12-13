import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return welcome message on /test', () => {
      expect(appController.getHello()).toEqual({
        message: 'Welcome to the Assignment Grading System API!',
      });
    });

    it('should return health payload on /health', () => {
      expect(appController.health()).toEqual({
        ok: true,
        status: 'ok',
        service: 'turnly',
      });
    });
  });
});
