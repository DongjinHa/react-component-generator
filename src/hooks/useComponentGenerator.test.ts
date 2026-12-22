import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useComponentGenerator } from './useComponentGenerator';
import { STORAGE_KEYS } from '../utils/storageKeys';

const stored = [
  { id: 'a', prompt: '버튼', code: 'render(<b/>)', createdAt: '2026-01-02T03:04:05.000Z' },
  { id: 'b', prompt: '카드', code: 'render(<i/>)', createdAt: '2026-01-02T03:04:06.000Z' },
];

const ndjsonResponse = (events: object[]) =>
  new Response(events.map((e) => JSON.stringify(e) + '\n').join(''), {
    headers: { 'Content-Type': 'application/x-ndjson' },
  });

const readStored = () => JSON.parse(localStorage.getItem(STORAGE_KEYS.components) ?? 'null');

describe('useComponentGenerator 영속화', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('저장된 컴포넌트 목록을 복원한다', () => {
    localStorage.setItem(STORAGE_KEYS.components, JSON.stringify(stored));
    const { result } = renderHook(() => useComponentGenerator());

    expect(result.current.components.map((c) => c.id)).toEqual(['a', 'b']);
    expect(result.current.components[0].createdAt).toBeInstanceOf(Date);
  });

  it('생성된 컴포넌트를 저장한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(ndjsonResponse([{ type: 'done', code: 'render(<u/>)' }])),
    );
    const { result } = renderHook(() => useComponentGenerator());

    await act(() => result.current.generate('새 컴포넌트', undefined, 'google'));

    await waitFor(() => expect(readStored()).toHaveLength(1));
    expect(readStored()[0]).toMatchObject({ prompt: '새 컴포넌트', code: 'render(<u/>)' });
  });

  it('삭제하면 저장된 목록에서도 빠진다', () => {
    localStorage.setItem(STORAGE_KEYS.components, JSON.stringify(stored));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => result.current.removeComponent('a'));

    expect(readStored().map((c: { id: string }) => c.id)).toEqual(['b']);
  });

  it('전체 삭제하면 저장된 목록도 비운다', () => {
    localStorage.setItem(STORAGE_KEYS.components, JSON.stringify(stored));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => result.current.clearAll());

    expect(readStored()).toEqual([]);
  });
});

describe('useComponentGenerator 스트리밍', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('스트림 중에는 streamingCode에 조각을 누적하고 완료되면 null로 돌아간다', async () => {
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({ start: (c) => (controller = c) });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body)));
    const { result } = renderHook(() => useComponentGenerator());

    expect(result.current.streamingCode).toBeNull();

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.generate('버튼', undefined, 'google');
    });
    await waitFor(() => expect(result.current.streamingCode).toBe(''));

    await act(async () => {
      controller.enqueue(encoder.encode('{"type":"delta","text":"const A"}\n'));
      controller.enqueue(encoder.encode('{"type":"delta","text":" = 1;"}\n'));
    });
    await waitFor(() => expect(result.current.streamingCode).toBe('const A = 1;'));

    await act(async () => {
      controller.enqueue(encoder.encode('{"type":"done","code":"const A = 1;\\nrender(<A />);"}\n'));
      controller.close();
      await pending;
    });

    expect(result.current.streamingCode).toBeNull();
    expect(result.current.components[0].code).toBe('const A = 1;\nrender(<A />);');
  });

  it('error 이벤트를 받으면 error에 메시지를 담고 컴포넌트를 추가하지 않는다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        ndjsonResponse([{ type: 'delta', text: 'x' }, { type: 'error', error: '잘렸습니다' }]),
      ),
    );
    const { result } = renderHook(() => useComponentGenerator());

    await act(() => result.current.generate('버튼', undefined, 'google'));

    expect(result.current.error).toBe('잘렸습니다');
    expect(result.current.components).toHaveLength(0);
    expect(result.current.streamingCode).toBeNull();
  });

  it('HTTP 에러 응답이면 본문의 error를 표시한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: '요청이 너무 많습니다.' }), { status: 429 }),
      ),
    );
    const { result } = renderHook(() => useComponentGenerator());

    await act(() => result.current.generate('버튼', undefined, 'google'));

    expect(result.current.error).toBe('요청이 너무 많습니다.');
    expect(result.current.streamingCode).toBeNull();
  });
  it('개행 없이 끝난 마지막 done 이벤트도 처리한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('{"type":"done","code":"render(<z/>)"}')),
    );
    const { result } = renderHook(() => useComponentGenerator());

    await act(() => result.current.generate('버튼', undefined, 'google'));

    expect(result.current.error).toBeNull();
    expect(result.current.components[0].code).toBe('render(<z/>)');
  });

  it('생성 중에 다시 generate를 호출하면 두 번째 요청은 무시한다', async () => {
    const fetchMock = vi.fn().mockReturnValue(new Promise(() => {}));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('첫째', undefined, 'google');
    });
    await act(() => result.current.generate('둘째', undefined, 'google'));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
