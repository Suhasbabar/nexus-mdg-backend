import {
  Controller, Get, Patch, Param,
  UseGuards, Request, Delete
} from '@nestjs/common'
import { NotificationsService } from './notifications.service'
import { AuthGuard } from '@nestjs/passport'

@Controller('notifications')
@UseGuards(AuthGuard('jwt'))
export class NotificationsController {
  constructor(private notificationsService: NotificationsService) {}

  @Get()
  findAll(@Request() req) {
    return this.notificationsService.findAll(req.user.id)
  }

  @Get('unread-count')
  getUnreadCount(@Request() req) {
    return this.notificationsService.getUnreadCount(req.user.id)
  }

  @Patch(':id/read')
  markAsRead(@Param('id') id: string, @Request() req) {
    return this.notificationsService.markAsRead(id, req.user.id)
  }

  @Patch('mark-all-read')
  markAllAsRead(@Request() req) {
    return this.notificationsService.markAllAsRead(req.user.id)
  }

  @Delete('cleanup')
  deleteOld(@Request() req) {
    return this.notificationsService.deleteOld(req.user.id)
  }
}