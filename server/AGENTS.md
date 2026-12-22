# server/AGENTS.md

## Module Context

Bun 런타임의 API 프록시 서버. 프런트엔드 요청을 받아 Anthropic/Google API를 스트리밍으로 호출하고, 응답을 NDJSON(`delta`/`done`/`error`)으로 중계한다. `done`의 코드는 react-live에서 실행 가능하게 정규화된 것이다. 엔드포인트는 `POST /api/generate/stream`, `GET /api/config`뿐이다. Vite dev 서버가 `/api`를 `127.0.0.1:3002`로 프록시한다.

## Tech Stack & Constraints

- 런타임은 Bun(`Bun.serve`, `process.env`). Node 전용 API나 Express 같은 프레임워크를 추가하지 않는다.
- 외부 API 호출은 SDK 없이 `fetch`로 직접 호출한다 (`index.ts`의 `openAnthropicStream`, `openGoogleModelStream`). 의존성을 늘리지 않는다.
- 모델 ID는 코드에 고정되어 있다 (`index.ts`의 `GOOGLE_MODELS` 폴백 목록, `openAnthropicStream`의 Anthropic 모델). 변경 시 해당 줄만 수정한다.

## Implementation Patterns

- HTTP 핸들러와 외부 호출은 `index.ts`, 테스트 가능한 순수 로직은 별도 모듈(`generator`, `fallback`, `stream`, `validate`, `cors`, `errors`, `limiter`, `ndjsonStream`)과 같은 이름의 `*.test.ts`로 둔다.
- 모든 응답에 요청별 CORS 헤더(`cors = corsHeadersFor(origin)`)를 붙인다. 새 응답 분기를 추가할 때도 `{ headers: cors }`를 빠뜨리지 않는다. 허용 출처는 `localhost`, `127.0.0.1`, `[::1]`뿐이고 그 밖의 Origin은 403이다 (`cors.ts`).
- 요청 본문은 `parseGenerateRequest`로 검증한다 (provider 화이트리스트, prompt 길이 `PROMPT_MAX_LENGTH`, apiKey 길이). 새 필드를 받으면 `validate.ts`와 테스트를 함께 수정한다.
- 연결 단계 에러는 `{ error: string }` JSON과 상태 코드로 반환하고, 스트림 도중 에러는 `{ type: 'error', error }` 이벤트로 보낸다. 두 경우 모두 문구는 `toClientError`를 거친다. 프런트가 그대로 표시하며 (`src/hooks/useComponentGenerator.ts`), 사용자에게 보이는 문구는 한국어.
- NDJSON 이벤트 형식(`delta`/`done`/`error`)은 서버(`ndjsonStream.ts`)와 클라이언트(`useComponentGenerator.ts`의 `StreamEvent`)에 각각 정의되어 있다. 한쪽만 바꾸면 컴파일이 못 잡으므로 함께 수정한다.

## Testing Strategy

- 실행: `bun run test` (루트에서). 서버 테스트만: `bun run test server`.
- 순수 함수는 입출력 단위 테스트로 작성한다. 스트림 변환은 가짜 업스트림 `ReadableStream`으로 취소·에러·flush·멀티바이트 경계를 테스트한다 (`ndjsonStream.test.ts`). `index.ts`의 핸들러 조립과 외부 API `fetch`는 테스트가 없다 (연결 단계 폴백, 키 헤더 포함).

## Local Golden Rules

- Hard Constraint: 시스템 프롬프트(`index.ts`의 `SYSTEM_PROMPT`)의 규칙은 미리보기 동작과 직결된다. import 금지(react-live 스코프에 React만 제공), `render(<Name />)` 호출 필수(noInline 모드는 render 호출이 있어야 그린다, `generator.ts`의 `ensureRenderCall`), TypeScript 문법 금지. 규칙을 완화하거나 예시를 바꿀 때 이 세 가지를 유지한다.
- Double Defense: 프롬프트가 "코드펜스 없이, render 호출 포함"을 요구하고, `stripCodeFences`/`ensureRenderCall`이 후처리로 다시 막는다 (`ndjsonStream.ts`가 `done.code`에 적용). 한쪽만 지우지 않는다. 스트리밍 중 `delta`는 원본 그대로라 펜스가 보일 수 있고, `done`에서 정리된 코드로 교체된다.
- Asymmetry: 폴백 모델 순회와 `finishReason === 'MAX_TOKENS'` 감지는 Google 전용이다 (`index.ts`의 `openGoogleStream`, `stream.ts`의 `extractGoogleText`). Anthropic 호출은 `max_tokens: 4096` 단일 모델이다. 폴백은 연결 단계 실패에서만 동작하고, 200 이후 스트림 안의 에러는 폴백하지 않는다.
- Asymmetry: `withModelFallback`은 어떤 에러든 다음 모델로 넘어간다. `MAX_TOKENS` 에러도 다음 모델을 시도한다 (`fallback.ts:13-17`).
- Security Boundary: Google API 키는 URL이 아니라 `x-goog-api-key` 헤더로 보낸다 (`index.ts`의 `openGoogleModelStream`). 키를 URL 쿼리에 다시 넣지 않는다. 클라이언트로 가는 에러 문구는 `toClientError`를 거쳐 알려진 형식만 노출하고 업스트림 원문은 숨긴다. `fetch` 에러 객체를 로그나 응답에 그대로 출력하지 않는다.
- Security Boundary: 클라이언트가 보낸 `apiKey`가 서버 `.env` 키보다 우선한다 (`index.ts`의 `resolveApiKey`). `/api/config`는 boolean만 반환한다.
- Security Boundary: 요청 본문은 `MAX_REQUEST_BODY_BYTES`(64KB)로, 업스트림 호출은 `UPSTREAM_TIMEOUT_MS`(120초)로 제한한다. 둘 다 동시 스트림 자리와 서버 키 비용을 지키는 장치이므로 함부로 늘리거나 빼지 않는다.
- Security Boundary: 서버는 `127.0.0.1`에만 바인딩하고, 허용 Origin 밖 요청은 403이다. 서버 `.env` 키를 외부 웹페이지가 쓰지 못하게 하는 방어선이므로 `hostname`이나 `cors.ts`를 완화하지 않는다. 동시 스트림은 `MAX_CONCURRENT_STREAMS`(4)로 제한하며 초과하면 429다 (`limiter.ts`).
- Hard Constraint: 상태 코드 분기는 에러 메시지 문자열 매칭이다 (`errors.ts`의 `toClientError`). 새 Provider를 추가할 때 에러 메시지에 `<status>`를 포함하는 기존 형식(`Claude API error: <status>`, `Gemini API error: <status>`)을 따르고, 이 형식은 `UPSTREAM_STATUS_ERROR` 정규식에도 등록한다. 스트림 도중 업스트림 원문은 부분 문자열로 상태를 판정하지 않고 일반 문구로 치환한다.
