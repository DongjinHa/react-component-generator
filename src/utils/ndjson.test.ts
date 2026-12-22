import { describe, it, expect } from 'vitest';
import { createNdjsonParser } from './ndjson';

describe('createNdjsonParser', () => {
  it('완성된 줄을 JSON 객체로 반환한다', () => {
    const parse = createNdjsonParser();
    expect(parse('{"type":"delta","text":"a"}\n{"type":"done","code":"b"}\n')).toEqual([
      { type: 'delta', text: 'a' },
      { type: 'done', code: 'b' },
    ]);
  });

  it('청크 경계에서 잘린 줄은 다음 청크와 이어 처리한다', () => {
    const parse = createNdjsonParser();
    expect(parse('{"type":"del')).toEqual([]);
    expect(parse('ta","text":"a"}\n')).toEqual([{ type: 'delta', text: 'a' }]);
  });

  it('빈 줄은 무시한다', () => {
    const parse = createNdjsonParser();
    expect(parse('\n{"type":"done","code":"x"}\n\n')).toEqual([{ type: 'done', code: 'x' }]);
  });
});
