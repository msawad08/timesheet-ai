import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let prisma: any;
  let jwt: any;
  let service: AuthService;

  const user = { id: 'u1', email: 'a@b.co', role: 'ADMIN', tenantId: 't1', name: 'A' };

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn(), create: jest.fn() },
      tenant: { findUnique: jest.fn(), create: jest.fn() },
      refreshToken: {
        findUnique: jest.fn(),
        create: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    jwt = { sign: jest.fn().mockReturnValue('access-token') };
    service = new AuthService(prisma, jwt);
  });

  describe('register', () => {
    it('refuses to join an existing tenant by slug', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', slug: 'acme' });

      await expect(
        service.register({ email: 'x@acme.co', password: 'password123', tenantSlug: 'acme', tenantName: 'Acme' } as any)
      ).rejects.toThrow(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('rotates the presented refresh token', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt1', token: 'old', userId: 'u1', isRevoked: false,
        expiresAt: new Date(Date.now() + 60_000), user,
      });

      const result = await service.refresh({ refreshToken: 'old' } as any);

      expect(prisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'rt1' }, data: { isRevoked: true },
      });
      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toEqual(expect.any(String));
      expect(result.refreshToken).not.toBe('old');
    });

    it('revokes all of a user\'s sessions when a revoked token is reused', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt1', token: 'old', userId: 'u1', isRevoked: true,
        expiresAt: new Date(Date.now() + 60_000), user,
      });

      await expect(service.refresh({ refreshToken: 'old' } as any)).rejects.toThrow(UnauthorizedException);
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u1', isRevoked: false },
        data: { isRevoked: true },
      });
    });

    it('rejects expired tokens', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt1', token: 'old', userId: 'u1', isRevoked: false,
        expiresAt: new Date(Date.now() - 1000), user,
      });
      await expect(service.refresh({ refreshToken: 'old' } as any)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('revokes the given refresh token', async () => {
      await service.logout({ refreshToken: 'rt-value' } as any);
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { token: 'rt-value', isRevoked: false },
        data: { isRevoked: true },
      });
    });
  });
});
