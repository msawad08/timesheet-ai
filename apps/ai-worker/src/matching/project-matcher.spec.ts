import { matchProject } from './project-matcher';

describe('matchProject tenant scoping', () => {
  const projects = [
    { id: 'p-a', name: 'Core Engineering', description: null, isActive: true, tenantId: 't-a' },
    { id: 'p-b', name: 'Core Engineering', description: null, isActive: true, tenantId: 't-b' },
  ];

  // Mock Prisma: honours the tenantId and id filters the matcher passes.
  function fakePrisma() {
    return {
      project: {
        findMany: jest.fn(async ({ where }: any) =>
          projects.filter(
            (p) =>
              (!where.tenantId || p.tenantId === where.tenantId) &&
              (!where.id?.in || where.id.in.includes(p.id)) &&
              (where.isActive === undefined || p.isActive === where.isActive)
          )
        ),
      },
      $queryRaw: jest.fn(async () => []),
    } as any;
  }

  it('never returns a project from another tenant, even with no assignments', async () => {
    const prisma = fakePrisma();
    const result = await matchProject(prisma, 'u1', 't-a', [], ['core']);
    expect(result.suggestions.map((s) => s.id)).toEqual(['p-a']);
    expect(prisma.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenantId: 't-a' }) })
    );
  });

  it('returns no candidates when the caller has no tenant', async () => {
    const prisma = fakePrisma();
    const result = await matchProject(prisma, 'u1', '', [], ['core']);
    expect(result.status).toBe('NOT_FOUND');
    expect(prisma.project.findMany).not.toHaveBeenCalled();
  });

  it('sends the embedding to pgvector as a literal, not a raw array', async () => {
    const prisma = fakePrisma();
    await matchProject(prisma, 'u1', 't-a', [], ['core'], [0.25, 0.5]);
    const call = prisma.$queryRaw.mock.calls[0];
    expect(call).toContain('[0.25,0.5]');
  });
});
