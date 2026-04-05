import { IsEnum, IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator'
import { Priority } from '@prisma/client'

export class CreateMaterialDto {
  @IsString()
  @IsNotEmpty()
  materialDescription!: string

  @IsString()
  @IsNotEmpty()
  materialType!: string

  @IsString()
  @IsOptional()
  plant?: string

  @IsEnum(Priority)
  @IsOptional()
  priority?: Priority

  @IsObject()
  @IsOptional()
  fieldValues?: Record<string, any>
}