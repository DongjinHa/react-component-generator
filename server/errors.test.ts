import { describe, it, expect } from 'vitest';
import { toClientError, TRUNCATED_MESSAGE } from './errors';

describe('toClientError', () => {
  it('503이 포함되면 503과 한국어 과부하 문구를 반환한다', () => {
    const result = toClientError('Gemini API error: 503');
    expect(result.status).toBe(503);
    expect(result.error).toContain('과부하');
  });

  it('429가 포함되면 429와 한국어 문구를 반환한다', () => {
    const result = toClientError('Claude API error: 429');
    expect(result.status).toBe(429);
    expect(result.error).toContain('너무 많습니다');
  });

  it.each([
    'overloaded: request req_503abc failed',
    'rate id 4291 exceeded',
  ])('상태 코드가 아닌 부분 문자열(%s)로는 503/429를 판정하지 않는다', (message) => {
    expect(toClientError(message).status).toBe(500);
  });

  it.each(['Claude API error: 401', 'Gemini API error: 400'])('연결 단계 에러(%s)는 상태 코드와 함께 그대로 노출한다', (message) => {
    expect(toClientError(message)).toEqual({ status: 500, error: message });
  });

  it('잘림 안내 문구는 그대로 노출한다', () => {
    expect(toClientError(TRUNCATED_MESSAGE)).toEqual({ status: 500, error: TRUNCATED_MESSAGE });
  });

  it.each([
    'fetch failed https://generativelanguage.googleapis.com/v1beta/models/m:stream?key=AIzaSECRET',
    'Unexpected token < in JSON at position 0',
    'Overloaded org-123 limit reached',
  ])('알 수 없는 메시지(%s)는 일반 문구로 치환하고 원문을 숨긴다', (message) => {
    const result = toClientError(message);
    expect(result.status).toBe(500);
    expect(result.error).not.toContain('AIzaSECRET');
    expect(result.error).not.toContain('org-123');
    expect(result.error).not.toContain('Unexpected token');
    expect(result.error).toMatch(/[가-힣]/);
  });
});
