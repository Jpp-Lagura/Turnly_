
import {
  IsInt,
  Min,
} from 'class-validator';

import { ApiProperty } from '@nestjs/swagger';

export class UpdateFacultyDepartmentDto {
  @ApiProperty({
    example: 2,
    description: 'ID of the new department assigned to the faculty member.',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  departmentId: number;
}
