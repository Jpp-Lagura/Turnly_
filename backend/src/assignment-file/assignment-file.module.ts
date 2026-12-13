
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';

import { AssignmentFileController } from './assignment-file.controller.js';
import { AssignmentFileService } from './assignment-file.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [AssignmentFileController],
  providers: [AssignmentFileService],
})
export class AssignmentFileModule {}
