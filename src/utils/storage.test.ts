import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadStored, saveStored } from './storage';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe('loadStored', () => {
    it('저장된 값이 없으면 fallback을 돌려준다', () => {
      expect(loadStored('k', (raw) => raw as string, 'init')).toBe('init');
    });

    it('저장된 JSON을 decode해서 돌려준다', () => {
      localStorage.setItem('k', JSON.stringify({ a: 1 }));
      expect(loadStored('k', (raw) => raw as { a: number }, { a: 0 })).toEqual({ a: 1 });
    });

    it('JSON이 깨져 있으면 fallback을 돌려준다', () => {
      localStorage.setItem('k', '{broken');
      expect(loadStored('k', (raw) => raw as string, 'init')).toBe('init');
    });

    it('decode가 null을 돌려주면(형식 불일치) fallback을 돌려준다', () => {
      localStorage.setItem('k', JSON.stringify(123));
      expect(loadStored('k', () => null, 'init')).toBe('init');
    });

    it('localStorage 접근이 실패해도 fallback을 돌려준다', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked');
      });
      expect(loadStored('k', (raw) => raw as string, 'init')).toBe('init');
    });
  });

  describe('saveStored', () => {
    it('값을 JSON으로 저장한다', () => {
      saveStored('k', { a: 1 });
      expect(localStorage.getItem('k')).toBe('{"a":1}');
    });

    it('저장이 실패해도(용량 초과 등) 예외를 던지지 않는다', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('quota');
      });
      expect(() => saveStored('k', 'v')).not.toThrow();
    });
  });
});
