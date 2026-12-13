
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';

import { RubricCategoryController } from './rubric-category.controller.js';
import { RubricCategoryService } from './rubric-category.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [RubricCategoryController],
  providers: [RubricCategoryService],
})
export class RubricCategoryModule {}
