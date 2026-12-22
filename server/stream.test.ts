import { describe, it, expect } from 'vitest';
import { createSseParser, extractAnthropicText, extractGoogleText } from './stream';

describe('createSseParser', () => {
  it('data: 줄의 페이로드를 이벤트 단위로 반환한다', () => {
    const parse = createSseParser();
    expect(parse('data: {"a":1}\n\ndata: {"a":2}\n\n')).toEqual(['{"a":1}', '{"a":2}']);
  });

  it('청크 경계에서 잘린 줄은 다음 청크와 이어 붙여 처리한다', () => {
    const parse = createSseParser();
    expect(parse('data: {"a"')).toEqual([]);
    expect(parse(':1}\n\n')).toEqual(['{"a":1}']);
  });

  it('data: 로 시작하지 않는 줄(event:, 주석)은 무시한다', () => {
    const parse = createSseParser();
    expect(parse('event: content_block_delta\ndata: x\n\n')).toEqual(['x']);
  });

  it('CRLF 줄바꿈도 처리한다', () => {
    const parse = createSseParser();
    expect(parse('data: x\r\n\r\n')).toEqual(['x']);
  });
});

describe('extractAnthropicText', () => {
  it('content_block_delta의 text_delta 텍스트를 반환한다', () => {
    const data = JSON.stringify({
      type: 'content_block_delta',
      delta: { type: 'text_delta', text: 'const A' },
    });
    expect(extractAnthropicText(data)).toBe('const A');
  });

  it('텍스트가 없는 이벤트는 빈 문자열을 반환한다', () => {
    expect(extractAnthropicText(JSON.stringify({ type: 'message_start' }))).toBe('');
  });

  it('error 이벤트는 메시지와 함께 예외를 던진다', () => {
    const data = JSON.stringify({ type: 'error', error: { message: 'overloaded' } });
    expect(() => extractAnthropicText(data)).toThrow('overloaded');
  });
});

describe('extractGoogleText', () => {
  it('candidates의 parts 텍스트를 이어 붙여 반환한다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] } }],
    });
    expect(extractGoogleText(data)).toBe('ab');
  });

  it('텍스트가 없으면 빈 문자열을 반환한다', () => {
    expect(extractGoogleText(JSON.stringify({ candidates: [{}] }))).toBe('');
  });

  it('finishReason이 MAX_TOKENS면 잘림 예외를 던진다', () => {
    const data = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'MAX_TOKENS' }],
    });
    expect(() => extractGoogleText(data)).toThrow('너무 길어');
  });
});
