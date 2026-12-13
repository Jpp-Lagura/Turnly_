import { Test, TestingModule } from '@nestjs/testing';
import { RubricController } from './rubric.controller.js';
import { RubricService } from './rubric.service.js';

describe('RubricController', () => {
  let controller: RubricController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RubricController],
      providers: [{ provide: RubricService, useValue: {} }],
    }).compile();

    controller = module.get<RubricController>(RubricController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
