import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateVendorDto } from './dto/create-vendor.dto'
import { VendorActionDto, VendorActionType } from './dto/vendor-action.dto'
import { VendorSubmitDto } from './dto/vendor-submit.dto'
import { VendorStatus, Role } from '@prisma/client'
import { randomBytes } from 'crypto'
import { MailService } from '../mail/mail.service'

// Parallel approval departments
const APPROVAL_DEPARTMENTS = [
  'FINANCE',
  'COMMERCIALS',
  'QUALITY',
  'MDM',
  'MANAGER',
]

@Injectable()
export class VendorsService {
  constructor(private prisma: PrismaService,
    private mailService: MailService,
  ) { }

  // Generate request number
  private async generateRequestNumber(): Promise<string> {
    const count = await this.prisma.vendorRequest.count()
    const number = String(count + 1).padStart(5, '0')
    return `VEN-${new Date().getFullYear()}-${number}`
  }

  // Generate secure portal token
  private generateToken(): string {
    return randomBytes(32).toString('hex')
  }

  // Create vendor request
  async create(dto: CreateVendorDto) {
    const requestNumber = await this.generateRequestNumber()
    const portalToken = this.generateToken()

    const vendor = await this.prisma.vendorRequest.create({
      data: {
        requestNumber,
        vendorName: dto.vendorName,
        panNumber: dto.panNumber,
        gstNumber: dto.gstNumber,
        email: dto.email,
        mobile: dto.mobile,
        portalToken,
        status: 'PENDING',
        fieldValues: {},

      }

    })

    // TODO: Send email to vendor with portal link
    // Vendor ला email पाठवा
    this.mailService.sendVendorPortalLink({
      toEmail: dto.email,
      vendorName: dto.vendorName,
      requestNumber,
      portalLink: `${process.env.FRONTEND_URL}/vendor-portal/${portalToken}`,
    }).catch(err => console.error('Email error:', err))
    // portalLink: `http://localhost:5173/vendor-portal/${portalToken}`

    return {
      ...vendor,
      portalLink: `http://localhost:5173/vendor-portal/${portalToken}`,
    }
  }

  // Get all vendor requests
  async findAll(userRole: Role) {
    const allowedRoles = [Role.ADMIN, Role.MDM, Role.MANAGER, Role.CFO,
    Role.FINANCE, Role.QUALITY]

    return this.prisma.vendorRequest.findMany({
      include: {
        vendorApprovals: true,
        _count: { select: { documents: true } }
      },
      orderBy: { createdAt: 'desc' }
    })
  }

  // Get single vendor request
  async findOne(id: string) {
    const vendor = await this.prisma.vendorRequest.findUnique({
      where: { id },
      include: {
        vendorApprovals: true,
        documents: true,
      }
    })

    if (!vendor) throw new NotFoundException('Vendor request not found')

    // Check approval status per department
    const approvalStatus = APPROVAL_DEPARTMENTS.map(dept => {
      const approval = vendor.vendorApprovals.find(a => a.department === dept)
      return {
        department: dept,
        status: approval?.action || 'PENDING',
        comment: approval?.comment,
        timestamp: approval?.timestamp,
      }
    })

    return { ...vendor, approvalStatus }
  }

  // Vendor self-service portal submit
  async vendorPortalSubmit(token: string, dto: VendorSubmitDto) {
    const vendor = await this.prisma.vendorRequest.findUnique({
      where: { portalToken: token }
    })

    if (!vendor) throw new NotFoundException('Invalid portal link')
    if (vendor.status !== 'PENDING') {
      throw new ForbiddenException('This request has already been submitted')
    }

    return this.prisma.vendorRequest.update({
      where: { portalToken: token },
      data: {
        status: 'VENDOR_SUBMITTED',
        fieldValues: {
          ...dto.fieldValues,
          addressLine1: dto.addressLine1,
          addressLine2: dto.addressLine2,
          city: dto.city,
          state: dto.state,
          pincode: dto.pincode,
          bankName: dto.bankName,
          accountNumber: dto.accountNumber,
          ifscCode: dto.ifscCode,
        },
      }
    })
  }

  // Get vendor by portal token (for vendor portal page)
  async findByToken(token: string) {
    const vendor = await this.prisma.vendorRequest.findUnique({
      where: { portalToken: token }
    })
    if (!vendor) throw new NotFoundException('Invalid portal link')
    return vendor
  }

  // Requestor reviews vendor submitted data
  async reviewVendorData(id: string) {
    const vendor = await this.prisma.vendorRequest.findUnique({ where: { id } })
    if (!vendor) throw new NotFoundException('Vendor request not found')

    return this.prisma.vendorRequest.update({
      where: { id },
      data: { status: 'IN_REVIEW' }
    })
  }

  // Department approval (parallel)
  async takeAction(id: string, dto: VendorActionDto, department: string) {
    const vendor = await this.prisma.vendorRequest.findUnique({
      where: { id },
      include: { vendorApprovals: true }
    })

    if (!vendor) throw new NotFoundException('Vendor request not found')
    if (vendor.status !== 'IN_REVIEW') {
      throw new ForbiddenException('Vendor request is not in review status')
    }

    // Check if department already approved
    const existingApproval = vendor.vendorApprovals.find(
      a => a.department === department
    )
    if (existingApproval) {
      throw new ForbiddenException(`${department} has already taken action`)
    }

    // Create approval record
    await this.prisma.vendorApproval.create({
      data: {
        vendorId: id,
        department,
        action: dto.action,
        comment: dto.comment,
      }
    })

    // Check if rejected
    if (dto.action === VendorActionType.REJECTED) {
      await this.prisma.vendorRequest.update({
        where: { id },
        data: { status: 'REJECTED' }
      })
      return { message: `${department} rejected the vendor request` }
    }

    // Check if all departments approved
    const allApprovals = await this.prisma.vendorApproval.findMany({
      where: { vendorId: id, action: 'approved' }
    })

    const approvedDepts = allApprovals.map(a => a.department)
    const allApproved = APPROVAL_DEPARTMENTS.every(dept =>
      approvedDepts.includes(dept)
    )

    if (allApproved) {
      // Move to CFO approval
      await this.prisma.vendorRequest.update({
        where: { id },
        data: { status: 'APPROVED' }
      })
      return { message: 'All departments approved! Pending CFO final approval.' }
    }

    return {
      message: `${department} approved. Waiting for other departments.`,
      approvedCount: allApprovals.length,
      totalRequired: APPROVAL_DEPARTMENTS.length,
    }
  }

  // CFO Final Approval
  async cfoApproval(id: string, dto: VendorActionDto) {
    const vendor = await this.prisma.vendorRequest.findUnique({ where: { id } })
    if (!vendor) throw new NotFoundException('Vendor request not found')
    if (vendor.status !== 'APPROVED') {
      throw new ForbiddenException('Not ready for CFO approval yet')
    }

    const newStatus: VendorStatus = dto.action === VendorActionType.APPROVED
      ? 'COMPLETED'
      : 'REJECTED'

    await this.prisma.vendorApproval.create({
      data: {
        vendorId: id,
        department: 'CFO',
        action: dto.action,
        comment: dto.comment,
      }
    })

    return this.prisma.vendorRequest.update({
      where: { id },
      data: {
        status: newStatus,
        completedAt: newStatus === 'COMPLETED' ? new Date() : null,
      }
    })
  }

  // Get vendor stats
  async getStats() {
    const [total, pending, inReview, completed, rejected] = await Promise.all([
      this.prisma.vendorRequest.count(),
      this.prisma.vendorRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.vendorRequest.count({ where: { status: 'IN_REVIEW' } }),
      this.prisma.vendorRequest.count({ where: { status: 'COMPLETED' } }),
      this.prisma.vendorRequest.count({ where: { status: 'REJECTED' } }),
    ])
    return { total, pending, inReview, completed, rejected }
  }
}