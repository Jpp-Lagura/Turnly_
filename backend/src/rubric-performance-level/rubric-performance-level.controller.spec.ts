import { Test, TestingModule } from '@nestjs/testing';
import { RubricPerformanceLevelController } from './rubric-performance-level.controller.js';
import { RubricPerformanceLevelService } from './rubric-performance-level.service.js';

describe('RubricPerformanceLevelController', () => {
  let controller: RubricPerformanceLevelController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RubricPerformanceLevelController],
      providers: [{ provide: RubricPerformanceLevelService, useValue: {} }],
    }).compile();

    controller = module.get<RubricPerformanceLevelController>(RubricPerformanceLevelController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
