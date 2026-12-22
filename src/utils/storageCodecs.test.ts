import { describe, it, expect } from 'vitest';
import {
  decodeProvider,
  decodeApiKeys,
  decodeStringList,
  encodeComponents,
  decodeComponents,
} from './storageCodecs';

describe('decodeProvider', () => {
  it('유효한 provider만 통과시킨다', () => {
    expect(decodeProvider('anthropic')).toBe('anthropic');
    expect(decodeProvider('google')).toBe('google');
  });

  it('알 수 없는 값이나 문자열이 아니면 null', () => {
    expect(decodeProvider('openai')).toBeNull();
    expect(decodeProvider(1)).toBeNull();
    expect(decodeProvider(null)).toBeNull();
  });
});

describe('decodeApiKeys', () => {
  it('provider별 키를 읽는다', () => {
    expect(decodeApiKeys({ anthropic: 'a', google: 'g' })).toEqual({ anthropic: 'a', google: 'g' });
  });

  it('없거나 문자열이 아닌 provider 키는 빈 문자열로 채운다', () => {
    expect(decodeApiKeys({ google: 'g', anthropic: 5 })).toEqual({ anthropic: '', google: 'g' });
  });

  it('객체가 아니면 null', () => {
    expect(decodeApiKeys('x')).toBeNull();
    expect(decodeApiKeys(null)).toBeNull();
    expect(decodeApiKeys(['a'])).toBeNull();
  });
});

describe('decodeStringList', () => {
  it('문자열 배열을 읽고 문자열이 아닌 항목은 버린다', () => {
    expect(decodeStringList(['a', 1, 'b', null])).toEqual(['a', 'b']);
  });

  it('배열이 아니면 null', () => {
    expect(decodeStringList('a')).toBeNull();
    expect(decodeStringList({})).toBeNull();
  });
});

describe('components 인코딩/디코딩', () => {
  const sample = {
    id: '1-abc',
    prompt: '버튼',
    code: 'render(<b/>)',
    createdAt: new Date('2026-01-02T03:04:05.000Z'),
  };

  it('encode는 createdAt을 ISO 문자열로 바꾼다', () => {
    expect(encodeComponents([sample])).toEqual([{ ...sample, createdAt: '2026-01-02T03:04:05.000Z' }]);
  });

  it('encode한 값을 decode하면 Date가 복원된다', () => {
    const decoded = decodeComponents(JSON.parse(JSON.stringify(encodeComponents([sample]))));
    expect(decoded).toEqual([sample]);
    expect(decoded?.[0].createdAt).toBeInstanceOf(Date);
  });

  it('형식이 맞지 않는 항목은 버리고 나머지를 돌려준다', () => {
    const raw = [
      { id: '1', prompt: 'p', code: 'c', createdAt: '2026-01-02T03:04:05.000Z' },
      { id: 2, prompt: 'p', code: 'c', createdAt: '2026-01-02T03:04:05.000Z' },
      { id: '3', prompt: 'p', code: 'c', createdAt: 'not-a-date' },
      'junk',
    ];
    expect(decodeComponents(raw)?.map((c) => c.id)).toEqual(['1']);
  });

  it('배열이 아니면 null', () => {
    expect(decodeComponents({})).toBeNull();
  });
});
