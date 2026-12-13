import { Test, TestingModule } from '@nestjs/testing';
import { RubricCategoryService } from './rubric-category.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('RubricCategoryService', () => {
  let service: RubricCategoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RubricCategoryService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<RubricCategoryService>(RubricCategoryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
