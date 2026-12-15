import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: {
    forgotPassword: ReturnType<typeof vi.fn>;
    resetPassword: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    authService = {
      forgotPassword: vi.fn().mockResolvedValue({
        email: 'mia@carsu.edu.ph',
        reset_token: 'token-123',
        expires_in_minutes: 15,
      }),
      resetPassword: vi.fn().mockResolvedValue({
        message: 'Your password has been reset successfully. You can now log in.',
        email: 'mia@carsu.edu.ph',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates forgotPassword and resetPassword requests to AuthService with client IP', async () => {
    const fakeReq = {
      headers: { 'x-forwarded-for': '203.0.113.42, 10.0.0.1' },
    } as any;

    await expect(
      controller.forgotPassword({ email: 'mia@carsu.edu.ph' }, fakeReq),
    ).resolves.toMatchObject({ reset_token: 'token-123' });
    expect(authService.forgotPassword).toHaveBeenCalledWith(
      { email: 'mia@carsu.edu.ph' },
      '203.0.113.42',
    );

    await expect(
      controller.resetPassword({
        token: 'token-123',
        newPassword: 'NewPassword123',
        confirmPassword: 'NewPassword123',
      }),
    ).resolves.toMatchObject({ email: 'mia@carsu.edu.ph' });
    expect(authService.resetPassword).toHaveBeenCalledWith(
      {
        token: 'token-123',
        newPassword: 'NewPassword123',
        confirmPassword: 'NewPassword123',
      },
      null,
    );
  });
});
