import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { MailService } from '../mail/mail.service'
@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService,
    private mailService: MailService
  ) { }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

async create(data: {
  name: string
  email: string
  password: string
  role?: Role
  department?: string
}) {
  const originalPassword = data.password  // ← हे add करा
  const hashedPassword = await bcrypt.hash(data.password, 10)
  const user = await this.prisma.user.create({
    data: { ...data, password: hashedPassword }
  })

  // Welcome email
  this.mailService.sendWelcomeEmail({
    toEmail: data.email,
    name: data.name,
    role: data.role || 'REQUESTOR',
    password: originalPassword,
  }).catch(err => console.error('Email error:', err))

  return user
}
  async findAll() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        isActive: true,
        createdAt: true,
      },
    });
  }
  async updateUser(id: string, data: {
    name?: string
    role?: Role
    department?: string
    isActive?: boolean
  }) {
    return this.prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        isActive: true,
        createdAt: true,
      }
    })
  }

  async deleteUser(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: { isActive: false },
      select: { id: true, name: true, isActive: true }
    })
  }

  async getUserStats() {
    const [total, active, inactive] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.user.count({ where: { isActive: false } }),
    ])

    const roleStats = await this.prisma.user.groupBy({
      by: ['role'],
      _count: { role: true },
      where: { isActive: true },
    })

    return {
      total,
      active,
      inactive,
      roleStats: roleStats.map(r => ({
        role: r.role,
        count: r._count.role,
      }))
    }
  }

}