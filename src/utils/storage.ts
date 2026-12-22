/**
 * localStorage에서 값을 읽는다. 값이 없거나, JSON이 깨졌거나, decode가 null을 돌려주거나,
 * 저장소 접근이 막혀 있으면 fallback을 돌려준다.
 */
export function loadStored<T>(key: string, decode: (raw: unknown) => T | null, fallback: T): T {
  try {
    const text = localStorage.getItem(key);
    if (text === null) return fallback;
    return decode(JSON.parse(text)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** localStorage에 값을 JSON으로 저장한다. 용량 초과 등으로 실패해도 예외를 던지지 않는다. */
export function saveStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 실패는 앱 동작에 영향을 주지 않는다.
  }
}
