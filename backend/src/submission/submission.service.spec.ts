import { Test, TestingModule } from '@nestjs/testing';
import { SubmissionService } from './submission.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('SubmissionService', () => {
  let service: SubmissionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SubmissionService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<SubmissionService>(SubmissionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
