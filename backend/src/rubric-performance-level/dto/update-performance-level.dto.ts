
import { PartialType } from '@nestjs/swagger';
import { CreatePerformanceLevelDto } from './create-performance-level.dto.js';

export class UpdatePerformanceLevelDto extends PartialType(
  CreatePerformanceLevelDto,
) {}
