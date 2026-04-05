import { Module } from '@nestjs/common'
import { MaterialsService } from './materials.service'
import { MaterialsController } from './materials.controller'
import { MailModule } from '../mail/mail.module'

@Module({
  imports: [MailModule],
  controllers: [MaterialsController],
  providers: [MaterialsService],
  exports: [MaterialsService],
})
export class MaterialsModule {}