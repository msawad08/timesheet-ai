import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';

const prisma = new PrismaClient();

// Seed accounts share one password. Set SEED_PASSWORD to choose it; otherwise
// a random password is generated and printed once. Never use a known password.
const SEED_PASSWORD = process.env.SEED_PASSWORD || randomBytes(16).toString('base64url');
const DEFAULT_PASSWORD_HASH = bcrypt.hashSync(SEED_PASSWORD, 10);

async function main() {
  console.log('Seeding database...');

  if (!process.env.SEED_PASSWORD) {
    console.log(`Generated seed password for seeded accounts (shown once): ${SEED_PASSWORD}`);
  }

  // 1. Create Default Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'default-corp' },
    update: {},
    create: {
      name: 'Default Corp',
      slug: 'default-corp',
    },
  });
  console.log(`Tenant created or found: ${tenant.name} (${tenant.id})`);

  // 2. Create Admin User
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@default.com' },
    update: {},
    create: {
      email: 'admin@default.com',
      name: 'Admin User',
      password: DEFAULT_PASSWORD_HASH,
      role: Role.ADMIN,
      tenantId: tenant.id,
    },
  });
  console.log(`Admin user created or found: ${adminUser.email}`);

  // 3. Create Developer User
  const devUser = await prisma.user.upsert({
    where: { email: 'dev@default.com' },
    update: {},
    create: {
      email: 'dev@default.com',
      name: 'Dev User',
      password: DEFAULT_PASSWORD_HASH,
      role: Role.DEVELOPER,
      tenantId: tenant.id,
    },
  });
  console.log(`Developer user created or found: ${devUser.email}`);

  // 4. Create Standard Projects
  const project1 = await prisma.project.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Core Engineering',
      description: 'Infrastructure, API services, and core backend platform development.',
      isActive: true,
      tenantId: tenant.id,
    },
  });

  const project2 = await prisma.project.upsert({
    where: { id: '00000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000002',
      name: 'Internal Dashboard',
      description: 'Next.js frontend user dashboard and management interfaces.',
      isActive: true,
      tenantId: tenant.id,
    },
  });
  console.log(`Projects created: ${project1.name}, ${project2.name}`);

  // 5. Assign Users to Projects
  await prisma.projectAssignment.upsert({
    where: {
      userId_projectId: {
        userId: devUser.id,
        projectId: project1.id,
      },
    },
    update: {},
    create: {
      userId: devUser.id,
      projectId: project1.id,
    },
  });

  await prisma.projectAssignment.upsert({
    where: {
      userId_projectId: {
        userId: devUser.id,
        projectId: project2.id,
      },
    },
    update: {},
    create: {
      userId: devUser.id,
      projectId: project2.id,
    },
  });
  console.log('Assigned developer to default projects');

  // 6. Create Base Permission Rules
  await prisma.permissionRule.createMany({
    data: [
      {
        tenantId: tenant.id,
        role: Role.DEVELOPER,
        action: 'read',
        subject: 'Project',
        conditions: JSON.stringify({ isActive: true }),
      },
      {
        tenantId: tenant.id,
        role: Role.DEVELOPER,
        action: 'manage',
        subject: 'TimeEntry',
        conditions: JSON.stringify({ userId: '${user.id}' }),
      },
      {
        tenantId: tenant.id,
        role: Role.ADMIN,
        action: 'manage',
        subject: 'all',
      },
    ],
    skipDuplicates: true,
  });
  console.log('Default permission rules seeded');

  console.log('Seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
