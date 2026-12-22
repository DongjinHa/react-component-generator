import { useState, useEffect, type Dispatch, type SetStateAction } from 'react';
import { loadStored, saveStored } from '../utils/storage';

export interface Codec<T> {
  /** 저장된 값을 검증·복원한다. 형식이 맞지 않으면 null을 돌려준다. */
  decode: (raw: unknown) => T | null;
  /** 저장 전에 JSON으로 직렬화 가능한 값으로 바꾼다. 생략하면 값을 그대로 저장한다. */
  encode?: (value: T) => unknown;
}

/**
 * useState와 같지만 값이 localStorage에 저장되고, 마운트 시 복원된다.
 * 불필요한 재저장을 피하려면 codec은 모듈 상수로 넘긴다.
 */
export function usePersistentState<T>(
  key: string,
  initial: T,
  codec: Codec<T>,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => loadStored(key, codec.decode, initial));

  useEffect(() => {
    saveStored(key, codec.encode ? codec.encode(value) : value);
  }, [key, value, codec]);

  return [value, setValue];
}
