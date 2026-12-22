import { describe, it, expect } from 'vitest';
import { isNearBottom } from './scroll';

describe('isNearBottom', () => {
  it('바닥에 닿아 있으면 true다', () => {
    expect(isNearBottom({ scrollHeight: 1000, scrollTop: 600, clientHeight: 400 })).toBe(true);
  });

  it('임계값 이내로 가까우면 true다', () => {
    expect(isNearBottom({ scrollHeight: 1000, scrollTop: 580, clientHeight: 400 })).toBe(true);
  });

  it('임계값보다 멀리 위로 올라갔으면 false다', () => {
    expect(isNearBottom({ scrollHeight: 1000, scrollTop: 100, clientHeight: 400 })).toBe(false);
  });

  it('내용이 영역보다 짧으면 true다', () => {
    expect(isNearBottom({ scrollHeight: 200, scrollTop: 0, clientHeight: 400 })).toBe(true);
  });
});
