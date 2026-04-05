import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { PrismaModule } from './prisma/prisma.module'
import { AuthModule } from './auth/auth.module'
import { UsersModule } from './users/users.module'
import { MaterialsModule } from './materials/materials.module'
import { VendorsModule } from './vendors/vendors.module'
import { MailModule } from './mail/mail.module'
import { NotificationsModule } from './notifications/notifications.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    MailModule,
    NotificationsModule,
    AuthModule,
    UsersModule,
    MaterialsModule,
    VendorsModule,
  ],
})
export class AppModule {}