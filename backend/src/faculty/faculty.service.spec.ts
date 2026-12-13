import { Test, TestingModule } from '@nestjs/testing';
import { FacultyService } from './faculty.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('FacultyService', () => {
  let service: FacultyService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FacultyService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<FacultyService>(FacultyService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
