import { describe, it, expect } from 'vitest';
import { createLimiter } from './limiter';

describe('createLimiter', () => {
  it('상한까지는 획득하고 초과하면 null을 반환한다', () => {
    const limiter = createLimiter(2);
    expect(limiter.tryAcquire()).toBeTypeOf('function');
    expect(limiter.tryAcquire()).toBeTypeOf('function');
    expect(limiter.tryAcquire()).toBeNull();
  });

  it('release하면 자리가 다시 생긴다', () => {
    const limiter = createLimiter(1);
    const release = limiter.tryAcquire()!;
    release();
    expect(limiter.tryAcquire()).toBeTypeOf('function');
  });

  it('같은 release를 여러 번 호출해도 한 번만 반환한다', () => {
    const limiter = createLimiter(1);
    const release = limiter.tryAcquire()!;
    release();
    release();
    expect(limiter.tryAcquire()).toBeTypeOf('function');
    expect(limiter.tryAcquire()).toBeNull();
  });
});
