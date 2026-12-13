import { Test, TestingModule } from '@nestjs/testing';
import { CourseOutcomeController } from './course-outcome.controller.js';
import { CourseOutcomeService } from './course-outcome.service.js';

describe('CourseOutcomeController', () => {
  let controller: CourseOutcomeController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CourseOutcomeController],
      providers: [{ provide: CourseOutcomeService, useValue: {} }],
    }).compile();

    controller = module.get<CourseOutcomeController>(CourseOutcomeController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
