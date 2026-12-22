import { useState, useCallback, useRef } from 'react';
import type { GeneratedComponent, Provider } from '../types';
import { usePersistentState } from './usePersistentState';
import { decodeComponents, encodeComponents } from '../utils/storageCodecs';
import { STORAGE_KEYS } from '../utils/storageKeys';
import { createNdjsonParser } from '../utils/ndjson';

const componentsCodec = { decode: decodeComponents, encode: encodeComponents };

type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; code: string }
  | { type: 'error'; error: string };

interface UseComponentGeneratorReturn {
  components: GeneratedComponent[];
  isLoading: boolean;
  /** 생성 중에는 지금까지 받은 코드(시작 직후 ''), 생성 중이 아니면 null. */
  streamingCode: string | null;
  error: string | null;
  generate: (prompt: string, apiKey: string | undefined, provider: Provider) => Promise<void>;
  removeComponent: (id: string) => void;
  clearAll: () => void;
}

export function useComponentGenerator(): UseComponentGeneratorReturn {
  const [components, setComponents] = usePersistentState<GeneratedComponent[]>(
    STORAGE_KEYS.components,
    [],
    componentsCodec,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [streamingCode, setStreamingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const generate = useCallback(async (prompt: string, apiKey: string | undefined, provider: Provider) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsLoading(true);
    setError(null);
    setStreamingCode('');
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

    try {
      const res = await fetch('/api/generate/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, ...(apiKey && { apiKey }), provider }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to generate component');
      }

      const parseLines = createNdjsonParser();
      // 깨진 줄의 SyntaxError 원문은 숨기고 고정 문구로 바꾼다.
      const parse = (chunk: string): StreamEvent[] => {
        try {
          return parseLines(chunk) as StreamEvent[];
        } catch {
          throw new Error('응답을 해석하지 못했습니다. 다시 시도해주세요.');
        }
      };
      const decoder = new TextDecoder();
      reader = res.body.getReader();
      const activeReader = reader;
      let accumulated = '';
      let finalCode: string | null = null;

      const handle = (events: StreamEvent[]) => {
        for (const event of events) {
          if (event.type === 'delta') {
            accumulated += event.text;
            setStreamingCode(accumulated);
          } else if (event.type === 'done') {
            finalCode = event.code;
          } else if (event.type === 'error') {
            throw new Error(event.error);
          }
        }
      };

      for (;;) {
        const { done, value } = await activeReader.read();
        if (done) break;
        handle(parse(decoder.decode(value, { stream: true })));
      }
      // 개행 없이 끝난 마지막 줄과 디코더 잔여 바이트를 비운다.
      handle(parse(decoder.decode() + '\n'));

      if (finalCode === null) {
        throw new Error('응답이 중간에 끊겼습니다. 다시 시도해주세요.');
      }

      const newComponent: GeneratedComponent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt,
        code: finalCode,
        createdAt: new Date(),
      };

      setComponents((prev) => [newComponent, ...prev]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
    } finally {
      // 에러로 중단했을 때 서버가 스트림을 끝까지 쓰며 자리를 잡고 있지 않도록 읽기를 취소한다.
      reader?.cancel().catch(() => {});
      inFlightRef.current = false;
      setStreamingCode(null);
      setIsLoading(false);
    }
  }, [setComponents]);

  const removeComponent = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
  }, [setComponents]);

  const clearAll = useCallback(() => {
    setComponents([]);
  }, [setComponents]);

  return { components, isLoading, streamingCode, error, generate, removeComponent, clearAll };
}
