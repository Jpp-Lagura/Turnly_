import { AdminBootstrapService } from './admin-bootstrap.service.js';

describe('AdminBootstrapService', () => {
  function createMockPrisma(existingUser: unknown = null) {
    return {
      department: {
        upsert: vi.fn().mockResolvedValue({ departmentId: 1, departmentName: 'General' }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue(existingUser),
        create: vi.fn().mockResolvedValue({ userId: 1, role: 'Admin' }),
      },
    };
  }

  it('skips silently when bootstrap env vars are unset', async () => {
    const prisma = createMockPrisma();
    const service = new AdminBootstrapService(prisma as never);

    const created = await service.bootstrapFromEnv({});

    expect(created).toBe(false);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rejects passwords shorter than 8 characters without creating a user', async () => {
    const prisma = createMockPrisma();
    const service = new AdminBootstrapService(prisma as never);

    const created = await service.bootstrapFromEnv({
      BOOTSTRAP_ADMIN_EMAIL: 'admin@school.edu',
      BOOTSTRAP_ADMIN_PASSWORD: 'short',
    });

    expect(created).toBe(false);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('is idempotent when the admin email already exists', async () => {
    const prisma = createMockPrisma({ userId: 1, email: 'admin@school.edu', role: 'Admin' });
    const service = new AdminBootstrapService(prisma as never);

    const created = await service.bootstrapFromEnv({
      BOOTSTRAP_ADMIN_EMAIL: 'admin@school.edu',
      BOOTSTRAP_ADMIN_PASSWORD: 'StrongPassword123!',
    });

    expect(created).toBe(false);
    expect(prisma.department.upsert).toHaveBeenCalledOnce();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('creates an initial Admin user and General department when absent', async () => {
    const prisma = createMockPrisma(null);
    const service = new AdminBootstrapService(prisma as never);

    const created = await service.bootstrapFromEnv({
      BOOTSTRAP_ADMIN_EMAIL: '  Admin@School.edu ',
      BOOTSTRAP_ADMIN_PASSWORD: 'StrongPassword123!',
      BOOTSTRAP_ADMIN_NAME: 'Platform Admin',
    });

    expect(created).toBe(true);
    expect(prisma.department.upsert).toHaveBeenCalledWith({
      where: { departmentName: 'General' },
      update: {},
      create: { departmentName: 'General' },
    });
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'admin@school.edu',
        name: 'Platform Admin',
        role: 'Admin',
        status: 'Active',
      }),
    });
  });
});
