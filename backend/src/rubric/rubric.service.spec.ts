import { Test, TestingModule } from '@nestjs/testing';
import { RubricService } from './rubric.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('RubricService', () => {
  let service: RubricService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RubricService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<RubricService>(RubricService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
