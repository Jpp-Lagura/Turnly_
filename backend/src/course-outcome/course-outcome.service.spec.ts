import { Test, TestingModule } from '@nestjs/testing';
import { CourseOutcomeService } from './course-outcome.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('CourseOutcomeService', () => {
  let service: CourseOutcomeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CourseOutcomeService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<CourseOutcomeService>(CourseOutcomeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
