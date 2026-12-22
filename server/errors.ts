// 에러를 클라이언트에 보여줄 문구로 정규화한다. 업스트림 원문(요청 ID, URL, 키 조각)은 숨긴다.

export const TRUNCATED_MESSAGE = '생성된 코드가 너무 길어 잘렸습니다. 더 간단한 컴포넌트를 요청해주세요.';

const GENERIC_MESSAGE = '컴포넌트 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';

// 상태 코드 분기는 `<provider> API error: <status>` 형식의 메시지 매칭에 의존한다(server/AGENTS.md).
// 스트림 도중 업스트림 원문은 요청 ID 등에 숫자가 섞일 수 있어 부분 문자열로는 판정하지 않는다.
const UPSTREAM_STATUS_ERROR = /^(?:Claude|Gemini) API error: (\d+)$/;

export function toClientError(message: string): { status: number; error: string } {
  const upstreamStatus = message.match(UPSTREAM_STATUS_ERROR)?.[1];

  if (upstreamStatus === '503') {
    return { status: 503, error: 'API 서버가 일시적으로 과부하 상태입니다. 잠시 후 다시 시도해주세요.' };
  }
  if (upstreamStatus === '429') {
    return { status: 429, error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' };
  }
  if (upstreamStatus || message === TRUNCATED_MESSAGE) {
    return { status: 500, error: message };
  }
  return { status: 500, error: GENERIC_MESSAGE };
}
