/**
 * Tenant isolation against a REAL database.
 *
 * Runs only when DATABASE_URL is set (CI sets it; locally, point it at a migrated
 * database). Unlike tenant-isolation.e2e-spec.ts, which uses an in-memory mock,
 * this exercises the actual Prisma queries and constraints.
 *
 * Auth is stubbed with the same token format as the e2e spec:
 *   "Bearer <userId>:<tenantId>:<role>"
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe, ExecutionContext } from '@nestjs/common';
import * as request from 'supertest';
import { randomUUID } from 'crypto';
import { PrismaService } from '../src/prisma/prisma.service';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { ProjectController } from '../src/project/project.controller';
import { ProjectService } from '../src/project/project.service';
import { TimeEntryController } from '../src/time-entry/time-entry.controller';
import { TimeEntryService } from '../src/time-entry/time-entry.service';

const describeIfDb = process.env.DATABASE_URL ? describe : describe.skip;

describeIfDb('Tenant isolation (real database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = randomUUID().slice(0, 8);
  const ids = {
    tenantA: '', tenantB: '',
    adminA: '', devA: '', adminB: '',
    projectA: '', projectB: '',
    entryA: '',
  };

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const tA = await prisma.tenant.create({ data: { name: 'Iso A', slug: `iso-a-${suffix}` } });
    const tB = await prisma.tenant.create({ data: { name: 'Iso B', slug: `iso-b-${suffix}` } });
    ids.tenantA = tA.id;
    ids.tenantB = tB.id;

    const pw = 'not-used-by-these-tests';
    const adminA = await prisma.user.create({ data: { email: `admin-a-${suffix}@x.test`, password: pw, role: 'ADMIN', tenantId: tA.id } });
    const devA = await prisma.user.create({ data: { email: `dev-a-${suffix}@x.test`, password: pw, role: 'DEVELOPER', tenantId: tA.id } });
    const adminB = await prisma.user.create({ data: { email: `admin-b-${suffix}@x.test`, password: pw, role: 'ADMIN', tenantId: tB.id } });
    ids.adminA = adminA.id;
    ids.devA = devA.id;
    ids.adminB = adminB.id;

    const pA = await prisma.project.create({ data: { name: 'Alpha', tenantId: tA.id } });
    const pB = await prisma.project.create({ data: { name: 'Beta', tenantId: tB.id } });
    ids.projectA = pA.id;
    ids.projectB = pB.id;

    const entry = await prisma.timeEntry.create({
      data: { userId: adminA.id, projectId: pA.id, date: new Date('2026-10-01'), durationMinutes: 60, enrichedComment: 'A work' },
    });
    ids.entryA = entry.id;

    const moduleRef = await Test.createTestingModule({
      controllers: [ProjectController, TimeEntryController],
      providers: [
        ProjectService,
        TimeEntryService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          const authHeader = req.headers['authorization'];
          if (!authHeader) return false;
          const [id, tenantId, role] = authHeader.replace('Bearer ', '').trim().split(':');
          req.user = { id, tenantId, role };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (prisma) {
      await prisma.timeEntry.deleteMany({ where: { projectId: { in: [ids.projectA, ids.projectB] } } });
      await prisma.project.deleteMany({ where: { id: { in: [ids.projectA, ids.projectB] } } });
      await prisma.user.deleteMany({ where: { id: { in: [ids.adminA, ids.devA, ids.adminB] } } });
      await prisma.tenant.deleteMany({ where: { id: { in: [ids.tenantA, ids.tenantB] } } });
      await prisma.$disconnect();
    }
  });

  // A function, not a constant: ids are filled in by beforeAll.
  const asAdminA = () => `Bearer ${ids.adminA}:${ids.tenantA}:ADMIN`;

  it('lists only the caller tenant\'s projects', async () => {
    const res = await request(app.getHttpServer()).get('/api/projects').set('Authorization', asAdminA());
    expect(res.status).toBe(200);
    const idsReturned = res.body.map((p: any) => p.id);
    expect(idsReturned).toContain(ids.projectA);
    expect(idsReturned).not.toContain(ids.projectB);
  });

  it('refuses to read another tenant\'s project', async () => {
    const res = await request(app.getHttpServer()).get(`/api/projects/${ids.projectB}`).set('Authorization', asAdminA());
    expect(res.status).toBe(403);
  });

  it('refuses to delete another tenant\'s project and leaves it in place', async () => {
    const res = await request(app.getHttpServer()).delete(`/api/projects/${ids.projectB}`).set('Authorization', asAdminA());
    expect(res.status).toBe(403);
    const still = await prisma.project.findUnique({ where: { id: ids.projectB } });
    expect(still).not.toBeNull();
  });

  it('refuses project creation by a DEVELOPER', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/projects')
      .set('Authorization', `Bearer ${ids.devA}:${ids.tenantA}:DEVELOPER`)
      .send({ name: 'Should not exist' });
    expect(res.status).toBe(403);
    const created = await prisma.project.findFirst({ where: { name: 'Should not exist', tenantId: ids.tenantA } });
    expect(created).toBeNull();
  });

  it('refuses to move a time entry into another tenant\'s project', async () => {
    const res = await request(app.getHttpServer())
      .put(`/api/time-entries/${ids.entryA}`)
      .set('Authorization', asAdminA())
      .send({ projectId: ids.projectB });
    expect(res.status).toBe(403);
    const entry = await prisma.timeEntry.findUnique({ where: { id: ids.entryA } });
    expect(entry?.projectId).toBe(ids.projectA);
  });

  it('allows a time entry to move within the same tenant', async () => {
    const res = await request(app.getHttpServer())
      .put(`/api/time-entries/${ids.entryA}`)
      .set('Authorization', asAdminA())
      .send({ durationMinutes: 90 });
    expect(res.status).toBe(200);
    expect(res.body.durationMinutes).toBe(90);
  });
});
