import { Test, TestingModule } from '@nestjs/testing';
import { CourseService } from './course.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('CourseService', () => {
  let service: CourseService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CourseService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<CourseService>(CourseService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
