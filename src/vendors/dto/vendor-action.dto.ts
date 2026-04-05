import { IsEnum, IsOptional, IsString } from 'class-validator'

export enum VendorActionType {
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export class VendorActionDto {
  @IsEnum(VendorActionType)
  action!: VendorActionType

  @IsString()
  @IsOptional()
  comment?: string
}