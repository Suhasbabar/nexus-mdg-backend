import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator'

export class CreateVendorDto {
  @IsString()
  @IsNotEmpty()
  vendorName!: string

  @IsString()
  @IsNotEmpty()
  panNumber!: string

  @IsString()
  @IsOptional()
  gstNumber?: string

  @IsEmail()
  email!: string

  @IsString()
  @IsOptional()
  mobile?: string
}