import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { assertSettingsOwner } from '../common/resource-api.helpers.js';
import type {
  ResourceBody,
  ResourceRequest,
} from '../common/resource-api.helpers.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class SettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('settings')
  findAllSettings(@Req() req: ResourceRequest) {
    return this.prisma.userSettings.findMany({
      where: req.user.role === 'Admin' ? {} : { userId: req.user.userId },
    });
  }

  @Post('settings')
  createSettings(@Body() body: ResourceBody, @Req() req: ResourceRequest) {
    const update = {
      ...(body.profile !== undefined ? { profile: body.profile as never } : {}),
      ...(body.workspace !== undefined ? { workspace: body.workspace as never } : {}),
      ...(body.appearance !== undefined ? { appearance: body.appearance as never } : {}),
      ...(body.notifications !== undefined ? { notifications: body.notifications as never } : {}),
      ...(body.account !== undefined ? { account: body.account as never } : {}),
    }

    return this.prisma.userSettings.upsert({
      where: { userId: req.user.userId },
      create: {
        id: String(body.id ?? randomUUID()),
        userId: req.user.userId,
        profile: (body.profile ?? {}) as never,
        workspace: (body.workspace ?? {}) as never,
        appearance: (body.appearance ?? {}) as never,
        notifications: (body.notifications ?? {}) as never,
        account: (body.account ?? {}) as never,
      },
      update,
    });
  }

  @Patch('settings/:id')
  async updateSettings(
    @Param('id') id: string,
    @Body() body: ResourceBody,
    @Req() req: ResourceRequest,
  ) {
    await assertSettingsOwner(this.prisma, id, req);
    return this.prisma.userSettings.update({
      where: { id },
      data: {
        profile: body.profile as never,
        workspace: body.workspace as never,
        appearance: body.appearance as never,
        notifications: body.notifications as never,
        account: body.account as never,
      },
    });
  }

  @Get('sessions')
  findAllSessions(@Req() req: ResourceRequest) {
    return this.prisma.userSession.findMany({
      where: req.user.role === 'Admin' ? {} : { userId: req.user.userId },
      orderBy: { lastActive: 'desc' },
    });
  }

  @Delete('sessions/:id')
  async removeSession(@Param('id') id: string, @Req() req: ResourceRequest) {
    const session = await this.prisma.userSession.findUnique({ where: { id } });
    if (!session || (req.user.role !== 'Admin' && session.userId !== req.user.userId)) {
      throw new NotFoundException('Session not found.');
    }
    return this.prisma.userSession.delete({ where: { id } });
  }
}
