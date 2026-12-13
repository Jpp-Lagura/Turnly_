import { Test, TestingModule } from '@nestjs/testing';
import { DepartmentService } from './department.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('DepartmentService', () => {
  let service: DepartmentService;
  const prisma = {
    department: {
      create: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [DepartmentService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<DepartmentService>(DepartmentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('creates a department with its optional code and description', async () => {
    const department = {
      departmentId: 3,
      departmentName: 'Data Science',
      code: 'DS',
      description: 'Data and analytics programs',
    };
    prisma.department.create.mockResolvedValue(department);

    await expect(service.create({
      departmentName: department.departmentName,
      code: department.code,
      description: department.description,
    })).resolves.toBe(department);
    expect(prisma.department.create).toHaveBeenCalledWith({
      data: {
        departmentName: department.departmentName,
        code: department.code,
        description: department.description,
      },
    });
  });
});
