import { ApiProperty } from '@nestjs/swagger';

export class VerifyDriverDto {
  // This DTO is intentionally empty - verification is done by admin action
  @ApiProperty({
    description: 'No additional data required for driver verification',
    required: false,
  })
  readonly _empty?: never;
}