import { describe, it, expect } from 'vitest';
import { isAllowedOrigin, corsHeadersFor } from './cors';

describe('isAllowedOrigin', () => {
  it.each([
    'http://localhost:5173',
    'http://localhost',
    'http://127.0.0.1:5174',
    'http://[::1]:5173',
    'https://localhost:3000',
  ])('로컬 출처(%s)는 허용한다', (origin) => {
    expect(isAllowedOrigin(origin)).toBe(true);
  });

  it('Origin 헤더가 없으면(서버 간 호출, 동일 출처 GET) 허용한다', () => {
    expect(isAllowedOrigin(null)).toBe(true);
  });

  it.each([
    'https://evil.example',
    'http://localhost.evil.example',
    'http://evil.example:5173',
    'http://127.0.0.1.evil.example',
    'null',
    'file://',
  ])('외부 출처(%s)는 거부한다', (origin) => {
    expect(isAllowedOrigin(origin)).toBe(false);
  });
});

describe('corsHeadersFor', () => {
  it('허용된 출처는 그대로 돌려주고 Vary: Origin을 붙인다', () => {
    const headers = corsHeadersFor('http://localhost:5173');
    expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:5173');
    expect(headers.Vary).toBe('Origin');
  });

  it('거부된 출처에는 Allow-Origin 헤더를 붙이지 않는다', () => {
    expect(corsHeadersFor('https://evil.example')).not.toHaveProperty('Access-Control-Allow-Origin');
  });

  it('Origin이 없으면 Allow-Origin 헤더를 붙이지 않는다', () => {
    expect(corsHeadersFor(null)).not.toHaveProperty('Access-Control-Allow-Origin');
  });

  it('메서드와 헤더 허용 목록은 항상 포함한다', () => {
    const headers = corsHeadersFor('https://evil.example');
    expect(headers['Access-Control-Allow-Methods']).toContain('POST');
    expect(headers['Access-Control-Allow-Headers']).toContain('Content-Type');
  });
});
