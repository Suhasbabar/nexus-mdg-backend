import { Module } from '@nestjs/common'
import { VendorsService } from './vendors.service'
import { VendorsController } from './vendors.controller'
import { MailModule } from '../mail/mail.module'

@Module({
  imports: [MailModule],
  controllers: [VendorsController],
  providers: [VendorsService],
  exports: [VendorsService],
})
export class VendorsModule {}