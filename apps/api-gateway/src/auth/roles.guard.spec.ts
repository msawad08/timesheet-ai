import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard, Roles } from './roles.guard';

class FakeController {
  @Roles('ADMIN')
  adminOnly() {}

  unrestricted() {}
}

function ctx(handler: Function, user?: any): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => FakeController,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows routes without @Roles()', () => {
    expect(guard.canActivate(ctx(FakeController.prototype.unrestricted, { role: 'STAFF' }))).toBe(true);
  });

  it('allows a user whose role is listed', () => {
    expect(guard.canActivate(ctx(FakeController.prototype.adminOnly, { role: 'ADMIN' }))).toBe(true);
  });

  it('denies a DEVELOPER on an admin route', () => {
    expect(() => guard.canActivate(ctx(FakeController.prototype.adminOnly, { role: 'DEVELOPER' })))
      .toThrow(ForbiddenException);
  });

  it('denies when there is no authenticated user', () => {
    expect(() => guard.canActivate(ctx(FakeController.prototype.adminOnly, undefined)))
      .toThrow(ForbiddenException);
  });
});
