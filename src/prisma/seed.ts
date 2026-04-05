import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const users = [
    { name: 'Suhas Requestor', email: 'requestor@nexus.com', role: Role.REQUESTOR, department: 'Procurement' },
    { name: 'Rahul TBRC', email: 'tbrc@nexus.com', role: Role.TBRC, department: 'TBRC' },
    { name: 'Priya Production', email: 'production@nexus.com', role: Role.PRODUCTION, department: 'Production' },
    { name: 'Amit Warehouse', email: 'warehouse@nexus.com', role: Role.WAREHOUSING, department: 'Warehousing' },
    { name: 'Neha Finance', email: 'finance@nexus.com', role: Role.FINANCE, department: 'Finance' },
    { name: 'Ravi Sales', email: 'sales@nexus.com', role: Role.SALES, department: 'Sales' },
    { name: 'Sneha Commercials', email: 'commercials@nexus.com', role: Role.COMMERCIALS, department: 'Commercials' },
    { name: 'Vikram Quality', email: 'quality@nexus.com', role: Role.QUALITY, department: 'Quality' },
    { name: 'Anjali MDM', email: 'mdm@nexus.com', role: Role.MDM, department: 'MDM' },
    { name: 'CFO Sharma', email: 'cfo@nexus.com', role: Role.CFO, department: 'Finance' },
    { name: 'Manager Singh', email: 'manager@nexus.com', role: Role.MANAGER, department: 'Management' },
    { name: 'Admin User', email: 'admin@nexus.com', role: Role.ADMIN, department: 'IT' },
  ];

  console.log('🌱 Seeding users...');

  for (const user of users) {
    const existing = await prisma.user.findUnique({
      where: { email: user.email },
    });

    if (!existing) {
      await prisma.user.create({
        data: {
          ...user,
          password: await bcrypt.hash('password123', 10),
        },
      });
      console.log(`✅ Created: ${user.email} (${user.role})`);
    } else {
      console.log(`⏭️ Skipped: ${user.email} (already exists)`);
    }
  }

  console.log('🎉 Seeding complete!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());