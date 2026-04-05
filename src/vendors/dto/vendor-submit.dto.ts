import { IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator'

export class VendorSubmitDto {
  @IsObject()
  @IsNotEmpty()
  fieldValues!: Record<string, any>

  @IsString()
  @IsOptional()
  addressLine1?: string

  @IsString()
  @IsOptional()
  addressLine2?: string

  @IsString()
  @IsOptional()
  city?: string

  @IsString()
  @IsOptional()
  state?: string

  @IsString()
  @IsOptional()
  pincode?: string

  @IsString()
  @IsOptional()
  bankName?: string

  @IsString()
  @IsOptional()
  accountNumber?: string

  @IsString()
  @IsOptional()
  ifscCode?: string
}