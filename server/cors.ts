// CORS 출처 판정. 로컬 개발 출처만 허용해 외부 웹페이지가 서버 키로 호출하지 못하게 한다.

const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** Origin 헤더가 없으면(서버 간 호출, 동일 출처 GET) 허용한다. */
export function isAllowedOrigin(origin: string | null): boolean {
  return origin === null || LOCAL_ORIGIN.test(origin);
}

export function corsHeadersFor(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
  if (origin !== null && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}
