import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentService } from './assignment.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('AssignmentService', () => {
  let service: AssignmentService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AssignmentService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<AssignmentService>(AssignmentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
