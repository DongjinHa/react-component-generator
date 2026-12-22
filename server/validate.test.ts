import { describe, it, expect } from 'vitest';
import { parseGenerateRequest, PROMPT_MAX_LENGTH, API_KEY_MAX_LENGTH } from './validate';

describe('parseGenerateRequest', () => {
  it('유효한 요청을 정규화해 반환한다', () => {
    expect(parseGenerateRequest({ prompt: '  버튼  ', provider: 'google', apiKey: 'k' })).toEqual({
      ok: true,
      prompt: '버튼',
      provider: 'google',
      apiKey: 'k',
    });
  });

  it('provider가 없으면 anthropic이 기본값이다', () => {
    expect(parseGenerateRequest({ prompt: 'a' })).toMatchObject({ ok: true, provider: 'anthropic' });
  });

  it('빈 apiKey는 없는 것으로 취급한다', () => {
    const result = parseGenerateRequest({ prompt: 'a', apiKey: '' });
    expect(result).toMatchObject({ ok: true });
    expect(result.ok && result.apiKey).toBeUndefined();
  });

  it.each([null, undefined, 'text', 42, [], true])('본문이 객체가 아니면(%j) 400이다', (body) => {
    expect(parseGenerateRequest(body)).toMatchObject({ ok: false, status: 400 });
  });

  it.each([undefined, null, 123, {}, '', '   '])('prompt가 비었거나 문자열이 아니면(%j) 400이다', (prompt) => {
    expect(parseGenerateRequest({ prompt })).toMatchObject({ ok: false, status: 400 });
  });

  it('prompt가 길이 상한을 넘으면 400이다', () => {
    const result = parseGenerateRequest({ prompt: 'a'.repeat(PROMPT_MAX_LENGTH + 1) });
    expect(result).toMatchObject({ ok: false, status: 400 });
  });

  it('prompt가 길이 상한과 같으면 통과한다', () => {
    expect(parseGenerateRequest({ prompt: 'a'.repeat(PROMPT_MAX_LENGTH) })).toMatchObject({ ok: true });
  });

  it.each(['openai', '__proto__', 1, {}])('허용되지 않은 provider(%j)는 400이다', (provider) => {
    expect(parseGenerateRequest({ prompt: 'a', provider })).toMatchObject({ ok: false, status: 400 });
  });

  it.each([123, {}, ['k']])('apiKey가 문자열이 아니면(%j) 400이다', (apiKey) => {
    expect(parseGenerateRequest({ prompt: 'a', apiKey })).toMatchObject({ ok: false, status: 400 });
  });

  it('apiKey가 길이 상한을 넘으면 400이다', () => {
    const result = parseGenerateRequest({ prompt: 'a', apiKey: 'k'.repeat(API_KEY_MAX_LENGTH + 1) });
    expect(result).toMatchObject({ ok: false, status: 400 });
  });

  it('에러 메시지는 한국어다', () => {
    const result = parseGenerateRequest({ prompt: '' });
    expect(!result.ok && result.error).toMatch(/[가-힣]/);
  });
});
