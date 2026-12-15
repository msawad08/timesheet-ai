import { Injectable, NotFoundException, ForbiddenException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTimeEntryDto, UpdateTimeEntryDto } from '@libs/shared-dto';
import { EmbeddingService, toVectorLiteral } from './embedding.service';

@Injectable()
export class TimeEntryService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly embeddings?: EmbeddingService
  ) {}

  /** Stores an embedding for the entry's text. Failures are ignored. */
  private async storeEmbedding(entryId: string, text: string | null | undefined) {
    if (!this.embeddings || !text) return;
    const vector = await this.embeddings.embed(text);
    if (!vector) return;
    await this.prisma.$executeRaw`
      UPDATE "TimeEntry" SET embedding = ${toVectorLiteral(vector)}::vector WHERE id = ${entryId}
    `;
  }

  async findAllForUser(userId: string, tenantId?: string) {
    const where: any = { userId };
    if (tenantId) {
      where.project = { tenantId };
    }

    return this.prisma.timeEntry.findMany({
      where,
      include: {
        project: {
          select: { id: true, name: true },
        },
      },
      orderBy: { date: 'desc' },
    });
  }

  async create(dto: CreateTimeEntryDto, userId: string, tenantId?: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: dto.projectId },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (tenantId && project.tenantId !== tenantId) {
      throw new ForbiddenException('Cannot associate time entry with a project belonging to another tenant');
    }

    const entry = await this.prisma.timeEntry.create({
      data: {
        userId,
        projectId: dto.projectId,
        date: new Date(dto.date),
        durationMinutes: dto.durationMinutes,
        rawComment: dto.rawComment,
        enrichedComment: dto.rawComment || 'Standard timesheet log entry',
      },
      include: {
        project: {
          select: { id: true, name: true },
        },
      },
    });

    await this.storeEmbedding(entry.id, entry.enrichedComment);
    return entry;
  }

  async update(id: string, dto: UpdateTimeEntryDto, userId: string, tenantId?: string) {
    const existing = await this.prisma.timeEntry.findUnique({
      where: { id },
      include: { project: true },
    });

    if (!existing) {
      throw new NotFoundException('Time entry not found');
    }

    if (tenantId && existing.project.tenantId !== tenantId) {
      throw new ForbiddenException('Cross-tenant resource modification is forbidden');
    }

    if (userId && existing.userId !== userId) {
      throw new ForbiddenException('Cannot modify time entry of another user');
    }

    // Moving an entry to another project must not cross a tenant boundary.
    if (dto.projectId && dto.projectId !== existing.projectId) {
      const targetProject = await this.prisma.project.findUnique({
        where: { id: dto.projectId },
      });
      if (!targetProject) {
        throw new NotFoundException('Project not found');
      }
      if (tenantId && targetProject.tenantId !== tenantId) {
        throw new ForbiddenException('Cannot associate time entry with a project belonging to another tenant');
      }
    }

    return this.prisma.timeEntry.update({
      where: { id },
      data: {
        ...(dto.projectId ? { projectId: dto.projectId } : {}),
        ...(dto.date ? { date: new Date(dto.date) } : {}),
        ...(dto.durationMinutes ? { durationMinutes: dto.durationMinutes } : {}),
        ...(dto.rawComment !== undefined ? { rawComment: dto.rawComment } : {}),
        ...(dto.enrichedComment !== undefined ? { enrichedComment: dto.enrichedComment } : {}),
      },
    });
  }

  async delete(id: string, userId: string, tenantId?: string) {
    const existing = await this.prisma.timeEntry.findUnique({
      where: { id },
      include: { project: true },
    });

    if (!existing) {
      throw new NotFoundException('Time entry not found');
    }

    if (tenantId && existing.project.tenantId !== tenantId) {
      throw new ForbiddenException('Cross-tenant resource modification is forbidden');
    }

    if (userId && existing.userId !== userId) {
      throw new ForbiddenException('Cannot modify time entry of another user');
    }

    return this.prisma.timeEntry.delete({
      where: { id },
    });
  }

  async getAnalytics(tenantId?: string, userId?: string) {
    const where: any = {};
    if (tenantId) {
      where.project = { tenantId };
    }
    if (userId) {
      where.userId = userId;
    }

    const entries = await this.prisma.timeEntry.findMany({
      where,
      include: {
        project: {
          select: { id: true, name: true },
        },
      },
      orderBy: { date: 'asc' },
    });

    const totalMinutes = entries.reduce((sum, e) => sum + e.durationMinutes, 0);
    const totalHours = Number((totalMinutes / 60).toFixed(2));

    const projectMap = new Map<
      string,
      { id: string; name: string; minutes: number; entriesCount: number }
    >();

    for (const e of entries) {
      const pid = e.projectId;
      const pname = e.project?.name || 'Unassigned';
      const current = projectMap.get(pid) || {
        id: pid,
        name: pname,
        minutes: 0,
        entriesCount: 0,
      };
      current.minutes += e.durationMinutes;
      current.entriesCount += 1;
      projectMap.set(pid, current);
    }

    const projectBreakdown = Array.from(projectMap.values()).map((p) => ({
      ...p,
      hours: Number((p.minutes / 60).toFixed(2)),
      percentage: totalMinutes > 0 ? Math.round((p.minutes / totalMinutes) * 100) : 0,
    }));

    const dailyMap = new Map<string, number>();
    for (const e of entries) {
      const dateKey = e.date.toISOString().split('T')[0];
      dailyMap.set(dateKey, (dailyMap.get(dateKey) || 0) + e.durationMinutes);
    }

    const dailyBreakdown = Array.from(dailyMap.entries()).map(([date, minutes]) => ({
      date,
      minutes,
      hours: Number((minutes / 60).toFixed(2)),
    }));

    return {
      totalEntries: entries.length,
      totalMinutes,
      totalHours,
      projectBreakdown,
      dailyBreakdown,
    };
  }
}

