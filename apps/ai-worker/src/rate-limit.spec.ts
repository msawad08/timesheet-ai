import { createRateLimiter } from './rate-limit';

describe('createRateLimiter', () => {
  it('allows up to the limit within a window, then blocks', () => {
    const limiter = createRateLimiter(3, 60_000);
    expect(limiter.allow('u1', 0)).toBe(true);
    expect(limiter.allow('u1', 1)).toBe(true);
    expect(limiter.allow('u1', 2)).toBe(true);
    expect(limiter.allow('u1', 3)).toBe(false);
  });

  it('resets after the window passes', () => {
    const limiter = createRateLimiter(1, 1000);
    expect(limiter.allow('u1', 0)).toBe(true);
    expect(limiter.allow('u1', 500)).toBe(false);
    expect(limiter.allow('u1', 1000)).toBe(true);
  });

  it('counts each user separately', () => {
    const limiter = createRateLimiter(1, 60_000);
    expect(limiter.allow('u1', 0)).toBe(true);
    expect(limiter.allow('u2', 0)).toBe(true);
    expect(limiter.allow('u1', 0)).toBe(false);
  });
});
