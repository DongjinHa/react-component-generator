import { describe, it, expect, vi } from 'vitest';
import { createNdjsonStream } from './ndjsonStream';

const encoder = new TextEncoder();

// 테스트용 SSE 이벤트: data 페이로드는 {"t":"텍스트"} 형식이다.
const extractText = (data: string) => {
  const parsed = JSON.parse(data) as { t?: string };
  return parsed.t ?? '';
};
const sse = (t: string) => `data: ${JSON.stringify({ t })}\n\n`;

function upstreamOf(chunks: Array<string | Uint8Array>, onCancel?: () => void) {
  let index = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index >= chunks.length) return controller.close();
      const chunk = chunks[index++];
      controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
    },
    cancel: onCancel,
  });
  return { body, extractText };
}

async function readEvents(stream: ReadableStream<Uint8Array>) {
  const text = await new Response(stream).text();
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { type: string; text?: string; code?: string; error?: string });
}

describe('createNdjsonStream', () => {
  it('delta들을 보낸 뒤 코드펜스 제거와 render 주입을 거친 done을 한 번 보낸다', async () => {
    const events = await readEvents(
      createNdjsonStream(upstreamOf([sse('```jsx\nconst Card = () => null;'), sse('\n```')])),
    );

    expect(events.filter((e) => e.type === 'delta').map((e) => e.text).join('')).toBe(
      '```jsx\nconst Card = () => null;\n```',
    );
    const done = events.filter((e) => e.type === 'done');
    expect(done).toHaveLength(1);
    expect(done[0].code).toBe('const Card = () => null;\n\nrender(<Card />);');
  });

  it('개행 없이 끝난 마지막 data 줄도 처리한다', async () => {
    const last = `data: ${JSON.stringify({ t: 'render(<B />)' })}`;
    const events = await readEvents(createNdjsonStream(upstreamOf([sse('const B = 1;\n'), last])));

    expect(events.at(-1)).toMatchObject({ type: 'done', code: 'const B = 1;\nrender(<B />)' });
  });

  it('청크 경계에서 쪼개진 한글 바이트를 온전히 복원한다', async () => {
    const bytes = encoder.encode(sse('한글'));
    const cut = bytes.indexOf(0xed) + 1; // '한'의 3바이트 중간에서 자른다
    const events = await readEvents(
      createNdjsonStream(upstreamOf([bytes.slice(0, cut), bytes.slice(cut)])),
    );

    expect(events.filter((e) => e.type === 'delta').map((e) => e.text).join('')).toBe('한글');
  });

  it('업스트림이 중간에 실패하면 원문을 숨긴 error 이벤트를 보내고 닫는다', async () => {
    let step = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (step++ === 0) return controller.enqueue(encoder.encode(sse('const A')));
        controller.error(new Error('socket reset https://x?key=AIzaSECRET'));
      },
    });

    const events = await readEvents(createNdjsonStream({ body, extractText }));

    expect(events.at(-1)?.type).toBe('error');
    expect(events.at(-1)?.error).not.toContain('AIzaSECRET');
    expect(events.some((e) => e.type === 'done')).toBe(false);
  });

  it('텍스트 추출이 던지면(깨진 JSON 등) 일반 문구의 error 이벤트를 보낸다', async () => {
    const events = await readEvents(createNdjsonStream(upstreamOf(['data: not-json\n\n'])));

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('error');
    expect(events[0].error).not.toContain('JSON');
  });

  it('응답 본문을 취소하면 업스트림도 취소하고 이후 예외를 던지지 않는다', async () => {
    const onCancel = vi.fn();
    const onClose = vi.fn();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        await gate;
        controller.enqueue(encoder.encode(sse('late')));
      },
      cancel: onCancel,
    });

    const stream = createNdjsonStream({ body, extractText }, { onClose });
    const reader = stream.getReader();
    await reader.cancel();
    release();
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('정상 종료와 에러 종료 모두 onClose를 한 번만 호출한다', async () => {
    const ok = vi.fn();
    await readEvents(createNdjsonStream(upstreamOf([sse('const A = 1;')]), { onClose: ok }));
    expect(ok).toHaveBeenCalledTimes(1);

    const failed = vi.fn();
    await readEvents(createNdjsonStream(upstreamOf(['data: x\n\n']), { onClose: failed }));
    expect(failed).toHaveBeenCalledTimes(1);
  });
});
