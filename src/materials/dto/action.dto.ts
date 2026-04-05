import { IsEnum, IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator'

export enum ActionType {
  APPROVED = 'approved',
  REJECTED = 'rejected',
  INFO_REQUESTED = 'info_requested',
}

export class ActionDto {
  @IsEnum(ActionType)
  action!: ActionType

  @IsString()
  @IsOptional()
  comment?: string

  @IsObject()
  @IsOptional()
  fieldValues?: Record<string, any>
}