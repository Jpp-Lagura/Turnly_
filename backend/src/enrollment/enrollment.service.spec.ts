import { Test, TestingModule } from '@nestjs/testing';
import { EnrollmentService } from './enrollment.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('EnrollmentService', () => {
  let service: EnrollmentService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EnrollmentService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<EnrollmentService>(EnrollmentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
