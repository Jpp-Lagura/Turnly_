import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { isEmail } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') {
      return;
    }
    await this.bootstrapFromEnv();
  }

  async bootstrapFromEnv(env: NodeJS.ProcessEnv = process.env): Promise<boolean> {
    const rawEmail = env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
    const password = env.BOOTSTRAP_ADMIN_PASSWORD?.trim();
    const name = env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Administrator';

    if (!rawEmail && !password) {
      return false;
    }

    if (!rawEmail || !password) {
      this.logger.warn(
        'Both BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must be set to bootstrap an initial Admin account; skipping.',
      );
      return false;
    }

    if (!isEmail(rawEmail)) {
      this.logger.error(
        'BOOTSTRAP_ADMIN_EMAIL is not a valid email address; skipping admin bootstrap.',
      );
      return false;
    }

    if (password.length < 8) {
      this.logger.error(
        'BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters; skipping admin bootstrap.',
      );
      return false;
    }

    await this.prisma.department.upsert({
      where: { departmentName: 'General' },
      update: {},
      create: { departmentName: 'General' },
    });

    const existing = await this.prisma.user.findUnique({
      where: { email: rawEmail },
    });

    

    if (existing) {
      if (existing.role !== 'Admin') {
        this.logger.warn(
          `Account ${rawEmail} already exists with role ${existing.role}; refusing to overwrite role.`,
        );
        return false;
      }
      this.logger.log(
        `Bootstrap Admin account (${rawEmail}) already exists; skipping.`,
      );
      return false;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await this.prisma.user.create({
      data: {
        email: rawEmail,
        name,
        passwordHash,
        role: 'Admin',
        status: 'Active',
      },
    });

    this.logger.log(`Created initial bootstrap Admin account (${rawEmail}).`);
    return true;
  }
}
