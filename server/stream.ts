// 업스트림 SSE 스트림을 파싱하는 순수 함수들. 부수효과가 없어 단위 테스트가 가능하다.
import { TRUNCATED_MESSAGE } from './errors';

/** 청크를 받아 완성된 `data:` 줄의 페이로드 목록을 반환한다. 잘린 줄은 다음 호출로 이월한다. */
export function createSseParser(): (chunk: string) => string[] {
  let buffer = '';
  return (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    return lines
      .map((line) => line.replace(/\r$/, ''))
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim());
  };
}

/** Anthropic 스트림 이벤트에서 텍스트 조각을 꺼낸다. error 이벤트는 예외로 던진다. */
export function extractAnthropicText(data: string): string {
  const event = JSON.parse(data) as {
    type?: string;
    delta?: { type?: string; text?: string };
    error?: { message?: string };
  };
  if (event.type === 'error') {
    throw new Error(event.error?.message ?? 'Claude API stream error');
  }
  if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
    return event.delta.text ?? '';
  }
  return '';
}

/** Gemini 스트림 청크에서 텍스트 조각을 꺼낸다. MAX_TOKENS 종료는 예외로 던진다. */
export function extractGoogleText(data: string): string {
  const chunk = JSON.parse(data) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
  };
  const candidate = chunk.candidates?.[0];
  if (candidate?.finishReason === 'MAX_TOKENS') {
    throw new Error(TRUNCATED_MESSAGE);
  }
  return candidate?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
}
