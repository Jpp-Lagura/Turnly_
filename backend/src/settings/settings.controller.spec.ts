import { SettingsController } from './settings.controller.js';

describe('SettingsController', () => {
  const prisma = {
    userSettings: {
      upsert: vi.fn(),
    },
  };
  let controller: SettingsController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new SettingsController(prisma as never);
  });

  it('creates or updates settings using the authenticated user unique key', async () => {
    const body = {
      profile: { displayName: 'Admin' },
      appearance: { theme: 'dark' },
    };
    const existing = { id: 'settings-1', userId: 1, ...body };
    prisma.userSettings.upsert.mockResolvedValue(existing);

    const result = await controller.createSettings(body, {
      user: { userId: 1, email: 'admin@gmail.com', role: 'Admin' },
    } as never);

    expect(result).toBe(existing);
    expect(prisma.userSettings.upsert).toHaveBeenCalledWith({
      where: { userId: 1 },
      create: {
        id: expect.any(String),
        userId: 1,
        profile: body.profile,
        workspace: {},
        appearance: body.appearance,
        notifications: {},
        account: {},
      },
      update: {
        profile: body.profile,
        appearance: body.appearance,
      },
    });
  });
});
