import type { GeneratedComponent, Provider } from '../types';

// localStorage에서 읽은 값은 신뢰할 수 없으므로 형식을 검증하고, 맞지 않으면 null을 돌려준다.

const PROVIDERS: Provider[] = ['anthropic', 'google'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function decodeProvider(raw: unknown): Provider | null {
  return PROVIDERS.find((p) => p === raw) ?? null;
}

export function decodeApiKeys(raw: unknown): Record<Provider, string> | null {
  if (!isRecord(raw)) return null;
  const read = (provider: Provider) => (typeof raw[provider] === 'string' ? raw[provider] : '');
  return { anthropic: read('anthropic'), google: read('google') };
}

export function decodeStringList(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter((item): item is string => typeof item === 'string');
}

export function encodeComponents(list: GeneratedComponent[]): unknown {
  return list.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }));
}

export function decodeComponents(raw: unknown): GeneratedComponent[] | null {
  if (!Array.isArray(raw)) return null;

  const result: GeneratedComponent[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const { id, prompt, code, createdAt } = item;
    if (typeof id !== 'string' || typeof prompt !== 'string' || typeof code !== 'string') continue;
    if (typeof createdAt !== 'string') continue;
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) continue;
    result.push({ id, prompt, code, createdAt: date });
  }
  return result;
}
