import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentFileController } from './assignment-file.controller.js';
import { AssignmentFileService } from './assignment-file.service.js';

describe('AssignmentFileController', () => {
  let controller: AssignmentFileController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentFileController],
      providers: [{ provide: AssignmentFileService, useValue: {} }],
    }).compile();

    controller = module.get<AssignmentFileController>(AssignmentFileController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
