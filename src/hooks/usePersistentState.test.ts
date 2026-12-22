import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePersistentState } from './usePersistentState';

const decodeString = (raw: unknown) => (typeof raw === 'string' ? raw : null);

describe('usePersistentState', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('저장된 값이 없으면 초기값을 쓴다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init', { decode: decodeString }));
    expect(result.current[0]).toBe('init');
  });

  it('마운트할 때 저장된 값을 복원한다', () => {
    localStorage.setItem('k', JSON.stringify('saved'));
    const { result } = renderHook(() => usePersistentState('k', 'init', { decode: decodeString }));
    expect(result.current[0]).toBe('saved');
  });

  it('저장된 값이 decode를 통과하지 못하면 초기값을 쓴다', () => {
    localStorage.setItem('k', JSON.stringify(123));
    const { result } = renderHook(() => usePersistentState('k', 'init', { decode: decodeString }));
    expect(result.current[0]).toBe('init');
  });

  it('값을 바꾸면 localStorage에도 저장한다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init', { decode: decodeString }));
    act(() => result.current[1]('next'));
    expect(result.current[0]).toBe('next');
    expect(localStorage.getItem('k')).toBe('"next"');
  });

  it('함수형 업데이트를 지원한다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'a', { decode: decodeString }));
    act(() => result.current[1]((prev) => prev + 'b'));
    expect(result.current[0]).toBe('ab');
  });

  it('encode가 있으면 저장 시 변환한다', () => {
    const { result } = renderHook(() =>
      usePersistentState<number>('k', 1, {
        decode: (raw) => (typeof raw === 'string' ? Number(raw) : null),
        encode: (value) => String(value),
      }),
    );
    act(() => result.current[1](5));
    expect(localStorage.getItem('k')).toBe('"5"');
  });
});
