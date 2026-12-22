# AGENTS.md

## Operational Commands

- 패키지 매니저는 `bun` 고정 (`bun.lock` 사용). npm/yarn/pnpm으로 설치하지 않는다.
- 개발 서버 (API + Vite 동시 실행): `bun run dev`
- 테스트: `bun run test` (vitest). `bun test`는 Bun 자체 러너를 호출하므로 사용하지 않는다. 근거: `package.json` scripts.test = `vitest run`, 설정은 `vite.config.ts:84-89` (jsdom, `src/**`와 `server/**`의 `*.test.ts(x)`).
- 린트: `bun run lint`
- 타입체크 + 빌드: `bun run build` (`tsc -b && vite build`). 변경 후 린트, 테스트, 빌드를 모두 통과시킨다.
- API 서버 포트 3002와 바인딩 주소 `127.0.0.1`은 `server/index.ts`(`Bun.serve`)와 `vite.config.ts`(프록시 target)에 각각 하드코딩되어 있다. 바꾸면 두 곳을 함께 수정한다.

## Golden Rules

Immutable:

- API 키 값을 클라이언트 응답, 로그, 커밋에 노출하지 않는다. `/api/config`는 키 존재 여부(boolean)만 반환한다 (`server/index.ts`). `ENV_KEYS` 값을 응답에 넣지 않는다. 스트림 도중 에러도 업스트림 원문을 보내지 않고 `server/errors.ts`의 `toClientError`를 거친다.
- `.env`는 커밋하지 않는다 (`.gitignore:32`). 키는 서버에서 `process.env`로만 읽는다 (`server/index.ts`의 `ENV_KEYS`).
- 민감 파일(`.env`, `.env.*`, `*credential*`, `*secret*`, `*.pem`, `*.key`, `.aws/`, `.ssh/` 등)은 읽기·수정·셸 우회(`cat`, `type`, `Get-Content`, `grep`, `printenv`, `env`)를 모두 하지 않는다. `.claude/settings.json`의 `permissions.deny`가 차단하며, 거부되면 다른 도구나 스크립트로 우회하지 않고 사용자에게 알린다. 규칙을 바꾸면 `permissions.deny`와 이 항목을 함께 수정한다.
- 생성 코드가 미리보기에서 동작하려면 `react-live` noInline 모드의 제약(import 금지, `render()` 호출 필수, 순수 JS)을 지켜야 한다. 세부는 `server/AGENTS.md` 참고.

Do's & Don'ts:

- Do: Provider를 추가하거나 바꿀 때 `server/validate.ts`의 `Provider` 타입·`PROVIDERS` 화이트리스트와 `src/types/index.ts`의 `Provider` 타입을 동시에 수정한다. 두 곳에 중복 정의되어 있고 서로 import하지 않는다.
- Do: 서버 로직 중 테스트가 필요한 부분은 `Bun.serve`와 분리된 순수 모듈로 빼고 같은 위치에 `*.test.ts`를 둔다 (`generator.ts`, `fallback.ts`, `stream.ts`, `validate.ts`, `cors.ts`, `errors.ts`, `limiter.ts`, `ndjsonStream.ts`가 이 패턴).
- Don't: 서버가 던지는 에러 문구(`Claude API error: <status>`, `Gemini API error: <status>`)의 형식을 임의로 바꾸지 않는다. 503/429 분기가 `<Claude|Gemini> API error: <status>` 형식의 메시지 매칭에 의존한다 (`server/errors.ts`의 `toClientError`, 던지는 쪽은 `server/index.ts`의 `openAnthropicStream`/`openGoogleModelStream`).
- Don't: UI 라벨 `컴포넌트 생성`, `생성 중...`을 바꿀 때 테스트를 함께 수정하지 않고 두지 않는다. 테스트가 버튼 접근성 이름으로 조회한다 (`src/components/PromptInput.test.tsx:9,18,27`).

팀 고유 규칙 (코드 근거):

- 비대칭: 모델 폴백(`withModelFallback`)과 `MAX_TOKENS` 잘림 감지는 Google 경로에만 있다 (`server/index.ts`의 `openGoogleStream`, `server/stream.ts`의 `extractGoogleText`). Anthropic 경로(`openAnthropicStream`)에는 둘 다 없다. 폴백은 연결 단계(상태 코드 실패)에서만 동작한다. 연결이 200인 뒤 스트림 안에서 나는 에러(쿼터 등)는 폴백하지 않고 error 이벤트로 전달된다. Anthropic 쪽을 수정할 때 이 차이를 의도로 간주하고, 맞추려면 별도 변경으로 제안한다.
- 비대칭: 서버의 `provider` 기본값은 `'anthropic'` (`server/validate.ts`의 `parseGenerateRequest`), UI의 초기 선택은 `'google'` (`src/App.tsx:16`)이다. 한쪽만 바꾸면 provider 누락 요청의 동작이 달라진다.
- 테스트 경계: 서버는 순수 모듈(`generator`, `fallback`, `stream`, `validate`, `cors`, `errors`, `limiter`, `ndjsonStream`)이 테스트된다. `server/index.ts`(HTTP 핸들러 조립, 외부 API fetch)는 테스트가 없다. 클라이언트는 `PromptInput`, `StreamingCard`, `useComponentGenerator`(영속화와 스트림 소비), `App`(설정 영속화, 스트리밍 생성 흐름)이 테스트된다. `LivePreview`, `ComponentCard`, `CodeView`는 테스트가 없다. 이 영역을 수정하면 수동 확인 또는 테스트 추가를 함께 한다.
- 이중 방어: 코드펜스 제거와 `render()` 주입은 시스템 프롬프트 지시(`server/index.ts`의 `SYSTEM_PROMPT`)와 후처리(`server/generator.ts`, 스트림에서는 `server/ndjsonStream.ts`가 `done`에 적용) 양쪽에서 막고 있다. 한쪽을 제거하면 모델 응답 변동 시 미리보기가 깨진다. 둘 다 유지한다.

## Project Context

- 목적: 프롬프트로 React 컴포넌트를 생성하고 미리보기와 코드로 확인하는 로컬 도구.
- Tech Stack: React 19, TypeScript, Vite, react-live, Bun(API 서버), Vitest, ESLint.

## Standards & References

- 설치와 실행 방법은 `README.md`를 따른다.
- Git: 커밋 메시지는 `feat|fix|refactor|chore: 한국어 요약` 형식. `commit` 스킬(`.claude/skills/commit/SKILL.md`) 사용 가능.
- UI 문구와 에러 메시지는 한국어로 작성한다.
- Maintenance Policy: 이 파일의 규칙이 코드와 어긋나는 것을 발견하면 작업을 마친 뒤 업데이트를 제안한다.

## Context Map

- **[API 서버 / AI 호출 / 생성 코드 후처리 수정](./server/AGENTS.md)** — `server/` 아래 작업 시.
- **[UI 컴포넌트 / 스타일 / 훅 수정](./src/AGENTS.md)** — `src/` 아래 작업 시.
