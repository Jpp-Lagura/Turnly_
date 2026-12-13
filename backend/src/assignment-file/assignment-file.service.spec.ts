import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentFileService } from './assignment-file.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('AssignmentFileService', () => {
  let service: AssignmentFileService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AssignmentFileService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<AssignmentFileService>(AssignmentFileService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
