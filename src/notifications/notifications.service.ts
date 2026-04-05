import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  // Notification तयार करा
  async create(data: {
    userId: string
    title: string
    message: string
    type?: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR'
    link?: string
  }) {
    return this.prisma.notification.create({
      data: {
        userId: data.userId,
        title: data.title,
        message: data.message,
        type: data.type || 'INFO',
        link: data.link,
      }
    })
  }

  // User च्या सगळ्या notifications
  async findAll(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
  }

  // Unread count
  async getUnreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { userId, isRead: false }
    })
    return { count }
  }

  // Single notification read mark करा
  async markAsRead(id: string, userId: string) {
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true }
    })
  }

  // सगळ्या notifications read mark करा
  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true }
    })
  }

  // Role च्या सगळ्या users ना notify करा
  async notifyByRole(data: {
    role: string
    title: string
    message: string
    type?: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR'
    link?: string
  }) {
    const users = await this.prisma.user.findMany({
      where: { role: data.role as any, isActive: true },
      select: { id: true }
    })

    const notifications = users.map(user => ({
      userId: user.id,
      title: data.title,
      message: data.message,
      type: data.type || 'INFO',
      link: data.link,
    }))

    return this.prisma.notification.createMany({
      data: notifications
    })
  }

  // Delete old notifications (cleanup)
  async deleteOld(userId: string) {
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    return this.prisma.notification.deleteMany({
      where: {
        userId,
        createdAt: { lt: thirtyDaysAgo },
        isRead: true,
      }
    })
  }
}