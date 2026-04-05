import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import * as nodemailer from 'nodemailer'

@Injectable()
export class MailService {
  private transporter: nodemailer.Transporter

  constructor(private configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: this.configService.get<string>('MAIL_USER'),
        pass: this.configService.get<string>('MAIL_PASS'),
      },
    })
  }

  // Material Request — Step ला गेल्यावर notify करा
  async sendStepNotification(data: {
    toEmail: string
    toName: string
    requestNumber: string
    materialDescription: string
    stepLabel: string
    role: string
    requestId: string
  }) {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL')
    const link = `${frontendUrl}/materials/${data.requestId}`

    await this.transporter.sendMail({
      from: this.configService.get<string>('MAIL_FROM'),
      to: data.toEmail,
      subject: `[Nexus MDG] Action Required — ${data.requestNumber}`,
      html: `
        <!DOCTYPE html>
        <html>
        <body style="font-family: Arial, sans-serif; background: #f4f4f4; padding: 20px;">
          <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
            
            <!-- Header -->
            <div style="background: #2563eb; padding: 24px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 22px;">Nexus MDG</h1>
              <p style="color: #bfdbfe; margin: 4px 0 0;">SAP Master Data Governance</p>
            </div>

            <!-- Body -->
            <div style="padding: 28px;">
              <p style="color: #374151; font-size: 16px;">Hello <strong>${data.toName}</strong>,</p>
              
              <p style="color: #6b7280;">A material request requires your action at <strong>${data.stepLabel}</strong>.</p>

              <!-- Request Card -->
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 13px; width: 40%;">Request Number</td>
                    <td style="padding: 6px 0; color: #1e40af; font-weight: bold; font-size: 13px;">${data.requestNumber}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 13px;">Description</td>
                    <td style="padding: 6px 0; color: #111827; font-size: 13px;">${data.materialDescription}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 13px;">Your Role</td>
                    <td style="padding: 6px 0; color: #111827; font-size: 13px;">${data.role}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 13px;">Current Step</td>
                    <td style="padding: 6px 0; color: #111827; font-size: 13px;">${data.stepLabel}</td>
                  </tr>
                </table>
              </div>

              <!-- CTA Button -->
              <div style="text-align: center; margin: 24px 0;">
                <a href="${link}" 
                   style="background: #2563eb; color: white; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 15px; display: inline-block;">
                  Review Request →
                </a>
              </div>

              <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 24px;">
                This is an automated notification from Nexus MDG System.<br/>
                Please do not reply to this email.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    })
  }

  // Requestor ला — status update notification
  async sendStatusUpdate(data: {
    toEmail: string
    toName: string
    requestNumber: string
    materialDescription: string
    status: string
    action: string
    comment?: string
    requestId: string
  }) {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL')
    const link = `${frontendUrl}/materials/${data.requestId}`

    const isApproved = data.action === 'approved'
    const isRejected = data.action === 'rejected'

    const statusColor = isApproved ? '#16a34a' : isRejected ? '#dc2626' : '#d97706'
    const statusText = isApproved ? '✅ Approved' : isRejected ? '❌ Rejected' : '⏳ Info Requested'

    await this.transporter.sendMail({
      from: this.configService.get<string>('MAIL_FROM'),
      to: data.toEmail,
      subject: `[Nexus MDG] Request ${statusText} — ${data.requestNumber}`,
      html: `
        <!DOCTYPE html>
        <html>
        <body style="font-family: Arial, sans-serif; background: #f4f4f4; padding: 20px;">
          <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
            
            <div style="background: ${statusColor}; padding: 24px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 22px;">Request ${statusText}</h1>
              <p style="color: rgba(255,255,255,0.8); margin: 4px 0 0;">${data.requestNumber}</p>
            </div>

            <div style="padding: 28px;">
              <p style="color: #374151; font-size: 16px;">Hello <strong>${data.toName}</strong>,</p>
              
              <p style="color: #6b7280;">Your material request has been <strong>${data.action}</strong>.</p>

              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 13px; width: 40%;">Request Number</td>
                    <td style="padding: 6px 0; color: #1e40af; font-weight: bold; font-size: 13px;">${data.requestNumber}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 13px;">Description</td>
                    <td style="padding: 6px 0; color: #111827; font-size: 13px;">${data.materialDescription}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 13px;">Status</td>
                    <td style="padding: 6px 0; font-weight: bold; font-size: 13px; color: ${statusColor};">${statusText}</td>
                  </tr>
                  ${data.comment ? `
                  <tr>
                    <td style="padding: 6px 0; color: #6b7280; font-size: 13px;">Comment</td>
                    <td style="padding: 6px 0; color: #111827; font-size: 13px;">${data.comment}</td>
                  </tr>` : ''}
                </table>
              </div>

              <div style="text-align: center; margin: 24px 0;">
                <a href="${link}" 
                   style="background: #2563eb; color: white; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 15px; display: inline-block;">
                  View Request →
                </a>
              </div>

              <p style="color: #9ca3af; font-size: 12px; text-align: center;">
                Nexus MDG — SAP Master Data Governance System
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    })
  }

  // Vendor Portal Link Email
  async sendVendorPortalLink(data: {
    toEmail: string
    vendorName: string
    requestNumber: string
    portalLink: string
  }) {
    await this.transporter.sendMail({
      from: this.configService.get<string>('MAIL_FROM'),
      to: data.toEmail,
      subject: `[Nexus MDG] Vendor Onboarding — Please fill your details`,
      html: `
        <!DOCTYPE html>
        <html>
        <body style="font-family: Arial, sans-serif; background: #f4f4f4; padding: 20px;">
          <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
            
            <div style="background: #7c3aed; padding: 24px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 22px;">Vendor Onboarding</h1>
              <p style="color: #ddd6fe; margin: 4px 0 0;">Nexus MDG Portal</p>
            </div>

            <div style="padding: 28px;">
              <p style="color: #374151; font-size: 16px;">Dear <strong>${data.vendorName}</strong>,</p>
              
              <p style="color: #6b7280;">
                You have been invited to complete your vendor onboarding process. 
                Please click the button below to fill in your details.
              </p>

              <div style="background: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; color: #6b7280; font-size: 13px;">Request Number</p>
                <p style="margin: 4px 0 0; color: #7c3aed; font-weight: bold; font-size: 16px;">${data.requestNumber}</p>
              </div>

              <div style="text-align: center; margin: 24px 0;">
                <a href="${data.portalLink}" 
                   style="background: #7c3aed; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 15px; display: inline-block;">
                  Fill Vendor Details →
                </a>
              </div>

              <div style="background: #fef9c3; border: 1px solid #fef08a; border-radius: 8px; padding: 12px; margin-top: 16px;">
                <p style="margin: 0; color: #854d0e; font-size: 12px;">
                  ⚠️ This link is unique to your onboarding request. Please do not share it with others.
                </p>
              </div>

              <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 24px;">
                Nexus MDG — SAP Master Data Governance System
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    })
  }

  // New User Welcome Email
  async sendWelcomeEmail(data: {
    toEmail: string
    name: string
    role: string
    password: string
  }) {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL')

    await this.transporter.sendMail({
      from: this.configService.get<string>('MAIL_FROM'),
      to: data.toEmail,
      subject: `[Nexus MDG] Welcome! Your account has been created`,
      html: `
        <!DOCTYPE html>
        <html>
        <body style="font-family: Arial, sans-serif; background: #f4f4f4; padding: 20px;">
          <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
            
            <div style="background: #2563eb; padding: 24px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 22px;">Welcome to Nexus MDG!</h1>
              <p style="color: #bfdbfe; margin: 4px 0 0;">Your account is ready</p>
            </div>

            <div style="padding: 28px;">
              <p style="color: #374151; font-size: 16px;">Hello <strong>${data.name}</strong>,</p>
              
              <p style="color: #6b7280;">Your Nexus MDG account has been created. Here are your login details:</p>

              <div style="background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280; font-size: 13px; width: 40%;">Email</td>
                    <td style="padding: 8px 0; color: #111827; font-weight: bold; font-size: 13px;">${data.toEmail}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280; font-size: 13px;">Password</td>
                    <td style="padding: 8px 0; color: #111827; font-weight: bold; font-size: 13px; font-family: monospace; background: #f1f5f9; padding: 4px 8px; border-radius: 4px;">${data.password}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280; font-size: 13px;">Role</td>
                    <td style="padding: 8px 0; color: #2563eb; font-weight: bold; font-size: 13px;">${data.role}</td>
                  </tr>
                </table>
              </div>

              <div style="text-align: center; margin: 24px 0;">
                <a href="${frontendUrl}/login" 
                   style="background: #2563eb; color: white; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 15px; display: inline-block;">
                  Login to Nexus MDG →
                </a>
              </div>

              <div style="background: #fef3c7; border: 1px solid #fde68a; border-radius: 8px; padding: 12px;">
                <p style="margin: 0; color: #92400e; font-size: 12px;">
                  🔒 Please change your password after first login for security.
                </p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `,
    })
  }
}