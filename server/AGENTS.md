# server/AGENTS.md

## Module Context

Bun 런타임의 API 프록시 서버. 프런트엔드 요청을 받아 Anthropic/Google API를 호출하고, 응답을 react-live에서 실행 가능한 코드로 정규화해 반환한다. Vite dev 서버가 `/api`를 3002 포트로 프록시한다.

## Tech Stack & Constraints

- 런타임은 Bun(`Bun.serve`, `process.env`). Node 전용 API나 Express 같은 프레임워크를 추가하지 않는다.
- 외부 API 호출은 SDK 없이 `fetch`로 직접 호출한다 (`index.ts:69,101`). 의존성을 늘리지 않는다.
- 모델 ID는 코드에 고정되어 있다 (`index.ts:5` Google 폴백 목록, `index.ts:77` Anthropic). 변경 시 해당 줄만 수정한다.

## Implementation Patterns

- HTTP 핸들러와 외부 호출은 `index.ts`, 테스트 가능한 순수 로직은 별도 모듈(`generator.ts`, `fallback.ts`)과 같은 이름의 `*.test.ts`로 둔다.
- 모든 응답에 `CORS_HEADERS`를 붙인다 (`index.ts:51-55`). 새 응답 분기를 추가할 때도 `{ headers: CORS_HEADERS }`를 빠뜨리지 않는다.
- 에러는 `{ error: string }` JSON과 상태 코드로 반환하며, 프런트가 `data.error`를 그대로 표시한다 (`src/hooks/useComponentGenerator.ts:32`). 사용자에게 보이는 문구는 한국어.

## Testing Strategy

- 실행: `bun run test` (루트에서). 서버 테스트만: `bun run test server`.
- 순수 함수는 입출력 단위 테스트로 작성한다. `index.ts`의 핸들러와 외부 API 호출은 현재 테스트가 없다.

## Local Golden Rules

- Hard Constraint: 시스템 프롬프트(`index.ts:7-49`)의 규칙은 미리보기 동작과 직결된다. import 금지(react-live 스코프에 React만 제공), `render(<Name />)` 호출 필수(noInline 모드는 render 호출이 있어야 그린다, `generator.ts:12-14`), TypeScript 문법 금지(`index.ts:20`). 규칙을 완화하거나 예시를 바꿀 때 이 세 가지를 유지한다.
- Double Defense: 프롬프트가 "코드펜스 없이, render 호출 포함"을 요구하고 (`index.ts:12,16`), `stripCodeFences`/`ensureRenderCall`이 후처리로 다시 막는다 (`index.ts:188`). 한쪽만 지우지 않는다.
- Asymmetry: 폴백 모델 순회와 `finishReason === 'MAX_TOKENS'` 감지는 Google 전용이다 (`index.ts:123,134`). Anthropic 호출은 `max_tokens: 4096` 단일 모델이다 (`index.ts:77-78`).
- Asymmetry: `withModelFallback`은 어떤 에러든 다음 모델로 넘어간다. `MAX_TOKENS` 에러도 다음 모델을 시도한다 (`fallback.ts:13-17`).
- Security Boundary: Google API 키가 요청 URL 쿼리에 들어간다 (`index.ts:99`). 이 URL이나 `fetch` 에러 객체를 로그나 응답에 그대로 출력하지 않는다. 클라이언트로 가는 에러는 `err.message`만 사용한다 (`index.ts:192`).
- Security Boundary: 클라이언트가 보낸 `apiKey`가 서버 `.env` 키보다 우선한다 (`index.ts:65`). `/api/config`는 boolean만 반환한다 (`index.ts:150-153`).
- Hard Constraint: 상태 코드 분기는 에러 메시지 문자열 매칭이다 (`index.ts:194,201`). 새 Provider를 추가할 때 에러 메시지에 `<status>`를 포함하는 기존 형식(`index.ts:85,112`)을 따른다.
