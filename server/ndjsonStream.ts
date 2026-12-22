import { stripCodeFences, ensureRenderCall } from './generator';
import { createSseParser } from './stream';
import { toClientError } from './errors';

export interface UpstreamStream {
  body: ReadableStream<Uint8Array>;
  extractText: (data: string) => string;
}

interface Options {
  /** 정상 종료, 에러, 클라이언트 취소 중 무엇이든 정확히 한 번 호출된다. */
  onClose?: () => void;
}

/**
 * 업스트림 SSE를 NDJSON(delta/done/error)으로 변환한다.
 * Bun.serve와 분리된 순수 모듈이라 가짜 업스트림으로 취소·에러·flush를 테스트할 수 있다.
 */
export function createNdjsonStream(
  upstream: UpstreamStream,
  { onClose }: Options = {},
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();
  let cancelled = false;
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    onClose?.();
  };

  // 클라이언트가 끊은 뒤에는 enqueue가 던지므로 보내지 않는다.
  const send = (controller: ReadableStreamDefaultController<Uint8Array>, event: object) => {
    if (cancelled) return;
    controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
  };

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const parse = createSseParser();
      let full = '';
      const handle = (chunk: string) => {
        for (const data of parse(chunk)) {
          const text = upstream.extractText(data);
          if (text) {
            full += text;
            send(controller, { type: 'delta', text });
          }
        }
      };

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          handle(decoder.decode(value, { stream: true }));
        }
        // 개행 없이 끝난 마지막 줄과 디코더 잔여 바이트를 비운다.
        handle(decoder.decode() + '\n');
        send(controller, { type: 'done', code: ensureRenderCall(stripCodeFences(full)) });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        send(controller, { type: 'error', error: toClientError(message).error });
      } finally {
        if (!cancelled) controller.close();
        close();
      }
    },
    // 클라이언트 연결이 끊기면 업스트림 읽기도 취소해 토큰 낭비를 막는다.
    async cancel() {
      cancelled = true;
      try {
        await reader.cancel();
      } finally {
        close();
      }
    },
  });
}
