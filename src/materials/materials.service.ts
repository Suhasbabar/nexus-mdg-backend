import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateMaterialDto } from './dto/create-material.dto'
import { ActionDto, ActionType } from './dto/action.dto'
import { Status, Role } from '@prisma/client'
import { MailService } from '../mail/mail.service'
import { NotificationsService } from '../notifications/notifications.service'

const WORKFLOW_STEPS = [
  { step: 1, role: Role.TBRC, label: 'TBRC Review', slaHours: 24 },
  { step: 2, role: Role.PRODUCTION, label: 'Production Review', slaHours: 24 },
  { step: 3, role: Role.WAREHOUSING, label: 'Warehousing Review', slaHours: 24 },
  { step: 4, role: Role.FINANCE, label: 'Finance Review', slaHours: 24 },
  { step: 5, role: Role.SALES, label: 'Sales Review', slaHours: 24 },
  { step: 6, role: Role.COMMERCIALS, label: 'Commercials Review', slaHours: 24 },
  { step: 7, role: Role.QUALITY, label: 'Quality Review', slaHours: 24 },
  { step: 8, role: Role.MDM, label: 'MDM Final Approval', slaHours: 48 },
]

@Injectable()
export class MaterialsService {
  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
    private notificationsService: NotificationsService,
  ) {}

  private async generateRequestNumber(): Promise<string> {
    const count = await this.prisma.materialRequest.count()
    const number = String(count + 1).padStart(5, '0')
    return `MAT-${new Date().getFullYear()}-${number}`
  }

  async create(dto: CreateMaterialDto, requestorId: string) {
    const requestNumber = await this.generateRequestNumber()

    const request = await this.prisma.materialRequest.create({
      data: {
        requestNumber,
        materialDescription: dto.materialDescription,
        materialType: dto.materialType,
        plant: dto.plant,
        priority: dto.priority || 'MEDIUM',
        fieldValues: dto.fieldValues || {},
        requestorId,
        status: 'SUBMITTED',
        currentStep: 1,
      },
      include: {
        requestor: {
          select: { id: true, name: true, email: true, role: true }
        }
      }
    })

    await this.prisma.stepTiming.create({
      data: {
        requestId: request.id,
        stepId: '1',
        stepLabel: 'TBRC Review',
        role: Role.TBRC,
        slaHours: 24,
      }
    })
    await this.notificationsService.notifyByRole({
    role: 'TBRC',
    title: '🔔 New Request Assigned',
    message: `${request.requestNumber} — ${request.materialDescription} needs your review`,
    type: 'WARNING',
    link: `/materials/${request.id}`,
  })

    return request
  }

  async findAll(userId: string, userRole: Role) {
    if (userRole === Role.REQUESTOR) {
      return this.prisma.materialRequest.findMany({
        where: { requestorId: userId },
        include: {
          requestor: { select: { id: true, name: true, email: true } },
          _count: { select: { comments: true, documents: true } }
        },
        orderBy: { createdAt: 'desc' }
      })
    }

    if (([Role.MDM, Role.ADMIN, Role.MANAGER, Role.CFO] as Role[]).includes(userRole)) {
      return this.prisma.materialRequest.findMany({
        include: {
          requestor: { select: { id: true, name: true, email: true } },
          _count: { select: { comments: true, documents: true } }
        },
        orderBy: { createdAt: 'desc' }
      })
    }

    const stepInfo = WORKFLOW_STEPS.find(s => s.role === userRole)
    if (!stepInfo) return []

    return this.prisma.materialRequest.findMany({
      where: {
        currentStep: stepInfo.step,
        status: 'IN_REVIEW',
      },
      include: {
        requestor: { select: { id: true, name: true, email: true } },
        _count: { select: { comments: true, documents: true } }
      },
      orderBy: { createdAt: 'desc' }
    })
  }

  async getInbox(userId: string, userRole: Role) {
    if (userRole === Role.REQUESTOR) {
      return this.prisma.materialRequest.findMany({
        where: {
          requestorId: userId,
          status: { in: ['SUBMITTED', 'IN_REVIEW'] }
        },
        include: {
          requestor: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' }
      })
    }

    const stepInfo = WORKFLOW_STEPS.find(s => s.role === userRole)
    if (!stepInfo) return []

    return this.prisma.materialRequest.findMany({
      where: {
        currentStep: stepInfo.step,
        status: { in: ['SUBMITTED', 'IN_REVIEW'] },
      },
      include: {
        requestor: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' }
    })
  }

  async findOne(id: string) {
    const request = await this.prisma.materialRequest.findUnique({
      where: { id },
      include: {
        requestor: { select: { id: true, name: true, email: true, role: true } },
        approvals: {
          include: {
            approver: { select: { id: true, name: true, email: true, role: true } }
          },
          orderBy: { timestamp: 'desc' }
        },
        comments: {
          include: {
            author: { select: { id: true, name: true, role: true } }
          },
          orderBy: { createdAt: 'desc' }
        },
        documents: true,
        stepTimings: { orderBy: { enteredAt: 'asc' } }
      }
    })

    if (!request) throw new NotFoundException('Request not found')
    return request
  }

  async takeAction(id: string, dto: ActionDto, approverId: string, approverRole: Role) {
    const request = await this.prisma.materialRequest.findUnique({
      where: { id }
    })

    if (!request) throw new NotFoundException('Request not found')

    const currentStepInfo = WORKFLOW_STEPS.find(s => s.step === request.currentStep)

    if (currentStepInfo && currentStepInfo.role !== approverRole) {
      if (!([Role.ADMIN, Role.MDM] as Role[]).includes(approverRole)) {
        throw new ForbiddenException('You are not authorized for this step')
      }
    }

    const openTiming = await this.prisma.stepTiming.findFirst({
      where: { requestId: id, exitedAt: null }
    })

    if (openTiming) {
      const durationHours = (Date.now() - openTiming.enteredAt.getTime()) / (1000 * 60 * 60)
      await this.prisma.stepTiming.update({
        where: { id: openTiming.id },
        data: {
          exitedAt: new Date(),
          durationHours,
          breach: durationHours > openTiming.slaHours,
        }
      })
    }

    await this.prisma.approval.create({
      data: {
        requestId: id,
        stepId: String(request.currentStep),
        role: approverRole,
        action: dto.action,
        comment: dto.comment,
        fieldValues: dto.fieldValues,
        approverId,
      }
    })

    const updatedFieldValues = dto.fieldValues
      ? { ...(request.fieldValues as object), ...dto.fieldValues }
      : request.fieldValues

    let newStatus: Status = 'IN_REVIEW'
    let newStep = request.currentStep
    let completedAt: Date | null = null

    if (dto.action === ActionType.APPROVED) {
      if (request.currentStep >= WORKFLOW_STEPS.length) {
        newStatus = 'COMPLETED'
        completedAt = new Date()

        const requestor = await this.prisma.user.findUnique({
          where: { id: request.requestorId }
        })
        if (requestor) {
          this.mailService.sendStatusUpdate({
            toEmail: requestor.email,
            toName: requestor.name,
            requestNumber: request.requestNumber,
            materialDescription: request.materialDescription,
            status: 'COMPLETED',
            action: 'approved',
            comment: dto.comment,
            requestId: id,
          }).catch(err => console.error('Email error:', err))
        }

      } else {
        newStep = request.currentStep + 1
        newStatus = 'IN_REVIEW'

        const nextStepInfo = WORKFLOW_STEPS.find(s => s.step === newStep)
        if (nextStepInfo) {
          await this.prisma.stepTiming.create({
            data: {
              requestId: id,
              stepId: String(newStep),
              stepLabel: nextStepInfo.label,
              role: nextStepInfo.role,
              slaHours: nextStepInfo.slaHours,
            }
          })

          const nextUser = await this.prisma.user.findFirst({
            where: { role: nextStepInfo.role, isActive: true }
          })
          if (nextUser) {
            this.mailService.sendStepNotification({
              toEmail: nextUser.email,
              toName: nextUser.name,
              requestNumber: request.requestNumber,
              materialDescription: request.materialDescription,
              stepLabel: nextStepInfo.label,
              role: String(nextStepInfo.role),
              requestId: id,
            }).catch(err => console.error('Email error:', err))
          }
        }

        const requestor = await this.prisma.user.findUnique({
          where: { id: request.requestorId }
        })
        if (requestor) {
          this.mailService.sendStatusUpdate({
            toEmail: requestor.email,
            toName: requestor.name,
            requestNumber: request.requestNumber,
            materialDescription: request.materialDescription,
            status: 'IN_REVIEW',
            action: 'approved',
            comment: dto.comment,
            requestId: id,
          }).catch(err => console.error('Email error:', err))
        }
      }

    } else if (dto.action === ActionType.REJECTED) {
      newStatus = 'REJECTED'

      const requestor = await this.prisma.user.findUnique({
        where: { id: request.requestorId }
      })
      if (requestor) {
        this.mailService.sendStatusUpdate({
          toEmail: requestor.email,
          toName: requestor.name,
          requestNumber: request.requestNumber,
          materialDescription: request.materialDescription,
          status: 'REJECTED',
          action: 'rejected',
          comment: dto.comment,
          requestId: id,
        }).catch(err => console.error('Email error:', err))
      }

    } else if (dto.action === ActionType.INFO_REQUESTED) {
      newStatus = 'IN_REVIEW'

      const requestor = await this.prisma.user.findUnique({
        where: { id: request.requestorId }
      })
      if (requestor) {
        this.mailService.sendStatusUpdate({
          toEmail: requestor.email,
          toName: requestor.name,
          requestNumber: request.requestNumber,
          materialDescription: request.materialDescription,
          status: 'IN_REVIEW',
          action: 'info_requested',
          comment: dto.comment,
          requestId: id,
        }).catch(err => console.error('Email error:', err))
      }
    }

    // ✅ In-App Notification — Next step user
    if (dto.action === ActionType.APPROVED && newStep <= WORKFLOW_STEPS.length) {
      const nextStepInfo = WORKFLOW_STEPS.find(s => s.step === newStep)
      if (nextStepInfo) {
        await this.notificationsService.notifyByRole({
          role: String(nextStepInfo.role),
          title: '🔔 Action Required',
          message: `${request.requestNumber} — ${request.materialDescription} needs your review at ${nextStepInfo.label}`,
          type: 'WARNING',
          link: `/materials/${request.id}`,
        })
      }
    }

    // ✅ In-App Notification — Requestor
    const requestorNotif = await this.prisma.user.findUnique({
      where: { id: request.requestorId }
    })
    if (requestorNotif) {
      const notifType = dto.action === ActionType.APPROVED ? 'SUCCESS' :
        dto.action === ActionType.REJECTED ? 'ERROR' : 'INFO'

      const notifTitle = dto.action === ActionType.APPROVED
        ? newStatus === 'COMPLETED' ? '✅ Request Completed!' : '✅ Step Approved'
        : dto.action === ActionType.REJECTED ? '❌ Request Rejected'
        : '⏳ Info Requested'

      await this.notificationsService.create({
        userId: requestorNotif.id,
        title: notifTitle,
        message: `${request.requestNumber} — ${request.materialDescription}${dto.comment ? ': ' + dto.comment : ''}`,
        type: notifType,
        link: `/materials/${request.id}`,
      })
    }

    // ✅ Final DB Update — सगळ्यात शेवटी
    return this.prisma.materialRequest.update({
      where: { id },
      data: {
        status: newStatus,
        currentStep: newStep,
        fieldValues: updatedFieldValues as any,
        completedAt,
        rejectionReason: dto.action === ActionType.REJECTED ? dto.comment : null,
      }
    })
  }

  async addComment(id: string, text: string, authorId: string) {
    return this.prisma.comment.create({
      data: { requestId: id, text, authorId },
      include: {
        author: { select: { id: true, name: true, role: true } }
      }
    })
  }

  async getStats(userId: string, userRole: Role) {
    if (userRole === Role.REQUESTOR) {
      const [total, pending, approved, rejected] = await Promise.all([
        this.prisma.materialRequest.count({ where: { requestorId: userId } }),
        this.prisma.materialRequest.count({ where: { requestorId: userId, status: { in: ['SUBMITTED', 'IN_REVIEW'] } } }),
        this.prisma.materialRequest.count({ where: { requestorId: userId, status: 'COMPLETED' } }),
        this.prisma.materialRequest.count({ where: { requestorId: userId, status: 'REJECTED' } }),
      ])
      return { total, pending, approved, rejected }
    }

    const [total, pending, approved, rejected] = await Promise.all([
      this.prisma.materialRequest.count(),
      this.prisma.materialRequest.count({ where: { status: { in: ['SUBMITTED', 'IN_REVIEW'] } } }),
      this.prisma.materialRequest.count({ where: { status: 'COMPLETED' } }),
      this.prisma.materialRequest.count({ where: { status: 'REJECTED' } }),
    ])
    return { total, pending, approved, rejected }
  }

  async getKPIReport() {
    const [
      totalMaterials,
      completedMaterials,
      rejectedMaterials,
      pendingMaterials,
      totalVendors,
      completedVendors,
      rejectedVendors,
      stepTimings,
      recentRequests,
    ] = await Promise.all([
      this.prisma.materialRequest.count(),
      this.prisma.materialRequest.count({ where: { status: 'COMPLETED' } }),
      this.prisma.materialRequest.count({ where: { status: 'REJECTED' } }),
      this.prisma.materialRequest.count({ where: { status: { in: ['SUBMITTED', 'IN_REVIEW'] } } }),
      this.prisma.vendorRequest.count(),
      this.prisma.vendorRequest.count({ where: { status: 'COMPLETED' } }),
      this.prisma.vendorRequest.count({ where: { status: 'REJECTED' } }),
      this.prisma.stepTiming.findMany({
        where: { exitedAt: { not: null } },
        select: {
          stepLabel: true,
          durationHours: true,
          slaHours: true,
          breach: true,
          role: true,
        }
      }),
      this.prisma.materialRequest.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          requestNumber: true,
          status: true,
          priority: true,
          createdAt: true,
          completedAt: true,
          totalTATHours: true,
        }
      }),
    ])

    const stepGroups: Record<string, number[]> = {}
    stepTimings.forEach(t => {
      if (!stepGroups[t.stepLabel]) stepGroups[t.stepLabel] = []
      if (t.durationHours) stepGroups[t.stepLabel].push(t.durationHours)
    })

    const stepTATData = Object.entries(stepGroups).map(([label, durations]) => ({
      step: label,
      avgHours: +(durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1),
      slaHours: stepTimings.find(t => t.stepLabel === label)?.slaHours || 24,
    }))

    const slaBreaches = stepTimings.filter(t => t.breach).length
    const slaCompliant = stepTimings.filter(t => !t.breach).length

    const monthlyData = await this.getMonthlyTrend()

    const [low, medium, high, critical] = await Promise.all([
      this.prisma.materialRequest.count({ where: { priority: 'LOW' } }),
      this.prisma.materialRequest.count({ where: { priority: 'MEDIUM' } }),
      this.prisma.materialRequest.count({ where: { priority: 'HIGH' } }),
      this.prisma.materialRequest.count({ where: { priority: 'CRITICAL' } }),
    ])

    return {
      summary: {
        totalMaterials,
        completedMaterials,
        rejectedMaterials,
        pendingMaterials,
        totalVendors,
        completedVendors,
        rejectedVendors,
        slaBreaches,
        slaCompliant,
        completionRate: totalMaterials > 0
          ? +((completedMaterials / totalMaterials) * 100).toFixed(1)
          : 0,
      },
      stepTATData,
      monthlyData,
      priorityData: [
        { name: 'Low', value: low, color: '#94a3b8' },
        { name: 'Medium', value: medium, color: '#3b82f6' },
        { name: 'High', value: high, color: '#f97316' },
        { name: 'Critical', value: critical, color: '#ef4444' },
      ],
      recentRequests,
    }
  }

  private async getMonthlyTrend(): Promise<{ month: string; submitted: number; completed: number }[]> {
    const months: { month: string; submitted: number; completed: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const date = new Date()
      date.setMonth(date.getMonth() - i)
      const start = new Date(date.getFullYear(), date.getMonth(), 1)
      const end = new Date(date.getFullYear(), date.getMonth() + 1, 0)

      const [submitted, completed] = await Promise.all([
        this.prisma.materialRequest.count({
          where: { createdAt: { gte: start, lte: end } }
        }),
        this.prisma.materialRequest.count({
          where: { completedAt: { gte: start, lte: end } }
        }),
      ])

      months.push({
        month: date.toLocaleString('en-IN', { month: 'short' }),
        submitted,
        completed,
      })
    }
    return months
  }

  async getTATReport() {
    const completedRequests = await this.prisma.materialRequest.findMany({
      where: { status: 'COMPLETED' },
      include: {
        stepTimings: true,
        requestor: { select: { name: true, department: true } }
      },
      orderBy: { completedAt: 'desc' }
    })

    const allRequests = await this.prisma.materialRequest.findMany({
      include: {
        stepTimings: true,
        requestor: { select: { name: true, department: true } }
      },
      orderBy: { createdAt: 'desc' }
    })

    const stepTimings = await this.prisma.stepTiming.findMany({
      where: { exitedAt: { not: null } }
    })

    const stepSummary = WORKFLOW_STEPS.map(step => {
      const timings = stepTimings.filter(t => t.stepId === String(step.step))
      const durations = timings.map(t => t.durationHours || 0)
      const breaches = timings.filter(t => t.breach).length

      const avgHours = durations.length > 0
        ? +(durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2)
        : 0
      const minHours = durations.length > 0 ? +Math.min(...durations).toFixed(2) : 0
      const maxHours = durations.length > 0 ? +Math.max(...durations).toFixed(2) : 0

      return {
        step: step.step,
        label: step.label,
        role: step.role,
        slaHours: step.slaHours,
        avgHours,
        minHours,
        maxHours,
        totalProcessed: timings.length,
        breaches,
        breachRate: timings.length > 0
          ? +((breaches / timings.length) * 100).toFixed(1)
          : 0,
      }
    })

    const requestTAT = allRequests.map(req => {
      const totalHours = req.stepTimings
        .filter(t => t.durationHours)
        .reduce((sum, t) => sum + (t.durationHours || 0), 0)

      const breachedSteps = req.stepTimings.filter(t => t.breach).length

      return {
        id: req.id,
        requestNumber: req.requestNumber,
        materialDescription: req.materialDescription,
        status: req.status,
        priority: req.priority,
        requestor: req.requestor.name,
        department: req.requestor.department,
        createdAt: req.createdAt,
        completedAt: req.completedAt,
        totalHours: +totalHours.toFixed(2),
        currentStep: req.currentStep,
        breachedSteps,
        stepTimings: req.stepTimings.map(t => ({
          stepLabel: t.stepLabel,
          role: t.role,
          durationHours: t.durationHours,
          slaHours: t.slaHours,
          breach: t.breach,
          enteredAt: t.enteredAt,
          exitedAt: t.exitedAt,
        }))
      }
    })

    const totalCompleted = completedRequests.length
    const avgTotalTAT = totalCompleted > 0
      ? +(requestTAT
          .filter(r => r.status === 'COMPLETED')
          .reduce((sum, r) => sum + r.totalHours, 0) / totalCompleted
        ).toFixed(2)
      : 0

    const totalBreaches = stepTimings.filter(t => t.breach).length
    const totalSteps = stepTimings.length

    return {
      summary: {
        totalRequests: allRequests.length,
        completedRequests: totalCompleted,
        avgTotalTATHours: avgTotalTAT,
        avgTotalTATDays: +(avgTotalTAT / 24).toFixed(1),
        totalBreaches,
        totalSteps,
        breachRate: totalSteps > 0
          ? +((totalBreaches / totalSteps) * 100).toFixed(1)
          : 0,
      },
      stepSummary,
      requestTAT,
    }
  }
}