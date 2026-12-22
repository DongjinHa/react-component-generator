// 요청 본문 검증. Bun.serve와 분리된 순수 함수라 단위 테스트가 가능하다.

export type Provider = 'anthropic' | 'google';

export const PROMPT_MAX_LENGTH = 2000;
export const API_KEY_MAX_LENGTH = 512;

const PROVIDERS: readonly string[] = ['anthropic', 'google'];

export type ParseResult =
  | { ok: true; prompt: string; apiKey?: string; provider: Provider }
  | { ok: false; status: 400; error: string };

const fail = (error: string): ParseResult => ({ ok: false, status: 400, error });

export function parseGenerateRequest(body: unknown): ParseResult {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return fail('요청 본문이 올바르지 않습니다.');
  }
  const { prompt, apiKey, provider = 'anthropic' } = body as Record<string, unknown>;

  if (typeof provider !== 'string' || !PROVIDERS.includes(provider)) {
    return fail('지원하지 않는 provider입니다.');
  }
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return fail('프롬프트를 입력해주세요.');
  }
  if (prompt.trim().length > PROMPT_MAX_LENGTH) {
    return fail(`프롬프트는 ${PROMPT_MAX_LENGTH}자 이하로 입력해주세요.`);
  }
  if (apiKey !== undefined && typeof apiKey !== 'string') {
    return fail('API 키 형식이 올바르지 않습니다.');
  }
  if (typeof apiKey === 'string' && apiKey.length > API_KEY_MAX_LENGTH) {
    return fail('API 키가 너무 깁니다.');
  }

  return {
    ok: true,
    prompt: prompt.trim(),
    provider: provider as Provider,
    ...(apiKey ? { apiKey } : {}),
  };
}
