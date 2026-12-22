# src/AGENTS.md

## Module Context

React 19 + Vite 프런트엔드. `/api/generate`로 컴포넌트 코드를 받아 `react-live`로 렌더링하고 코드 탭으로 보여준다. 서버 계약은 `server/AGENTS.md` 참고.

## Tech Stack & Constraints

- 스타일은 CSS 파일(`App.css` 단일, `index.css`는 리셋과 body)로만 작성한다. CSS-in-JS나 UI 라이브러리를 추가하지 않는다.
- TypeScript 엄격 설정: `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`, `verbatimModuleSyntax` (`tsconfig.app.json`). 타입 import는 `import type`, enum/namespace는 쓰지 않는다.
- 서체는 `index.html`의 CDN 링크(Galmuri)로 로드하고 CSS 변수 `--font-ui`, `--font-code`로 참조한다 (`index.css`). 폰트를 직접 지정하지 않는다.

## Implementation Patterns

- 컴포넌트는 `src/components/<Name>.tsx`에 named export, 훅은 `src/hooks/`, 공용 타입은 `src/types/index.ts`.
- 서버 호출은 `useComponentGenerator` 한 곳에서만 한다 (`hooks/useComponentGenerator.ts:23`). 단, 키 설정 조회 `/api/config`는 `App.tsx:25`에서 직접 호출한다.
- 디자인 토큰은 `App.css` 상단 `:root` 변수(`--ink`, `--paper`, `--platinum`, `--yellow`, `--pink` 등)를 사용한다. 새 색을 하드코딩하지 말고 토큰을 추가한다.
- 레트로 테마 규칙: `border-radius` 0, 2px 잉크 테두리(`--bw`), 흐림 없는 오프셋 그림자(`--shadow`, `--shadow-sm`), 패널은 `.titlebar`가 있는 창 구조. 둥근 카드, 블러 그림자, 그라디언트를 새로 도입하지 않는다.
- 모션은 커서 깜빡임과 진행 막대뿐이며 `prefers-reduced-motion`에서 멈춘다 (`App.css` 하단 미디어 쿼리). 새 애니메이션을 추가하면 같은 블록에 정지 처리를 넣는다.

## Testing Strategy

- 실행: `bun run test src`. 환경은 jsdom, 셋업은 `src/test/setup.ts`, CSS는 로드하지 않는다 (`vite.config.ts:84-89`).
- 컴포넌트 테스트는 `@testing-library/react` + `user-event`로 접근성 역할과 이름으로 조회한다 (`PromptInput.test.tsx` 패턴).

## Local Golden Rules

- Hard Constraint: `LivePreview`는 `noInline`으로 실행한다 (`components/LivePreview.tsx:14`). 이 옵션을 빼면 서버가 만든 `render(...)` 형식의 코드가 동작하지 않는다.
- Test Boundary: 접근성 이름에 묶인 문구 `컴포넌트 생성`, `생성 중...` (`PromptInput.tsx:53-55`)은 테스트가 조회 기준으로 쓴다 (`PromptInput.test.tsx:9,18,27`). 문구를 바꾸면 테스트도 함께 바꾼다.
- Test Boundary: `ComponentCard`, `CodeView`, `LivePreview`에는 테스트가 없다. `App`은 설정 영속화(Provider, API 키)만, `useComponentGenerator`는 목록 영속화만 테스트한다. 생성 요청과 에러 흐름은 테스트가 없으므로 구조를 바꾸는 수정은 `bun run dev`로 화면에서 생성, 미리보기, 코드 탭, 재생성, 삭제를 확인한다.
- Asymmetry: 미리보기 갱신(`↻`)은 `LivePreview`의 `key`를 올려 리마운트하는 방식이다 (`ComponentCard.tsx`의 `previewKey`). 상태를 위로 끌어올리거나 `key`를 제거하면 애니메이션 컴포넌트 재실행 기능이 깨진다.
- Security Boundary: 사용자가 입력한 API 키는 Provider별로 `localStorage`(`rcg:apiKeys`)에 저장된다 (`App.tsx`의 `apiKeys`, 사용자 요청으로 도입). 키는 요청 본문으로만 서버에 보내고, 로그·URL·다른 저장소에 쓰지 않는다. 입력 필드는 기본 `type="password"`를 유지한다 (`App.tsx`의 `showKey`). 생성된 코드는 같은 출처에서 실행되므로(`LivePreview`) 저장된 키를 읽을 수 있다는 점을 염두에 두고, 생성 코드 실행 방식을 바꿀 때 격리를 먼저 검토한다.
- Do: 영속 상태는 `usePersistentState`와 `storageKeys.ts`의 키 상수를 사용하고, 읽은 값은 `storageCodecs.ts`로 검증한다. `localStorage`를 직접 호출하지 않는다.
- Double Defense: 키 누락은 클라이언트(`App.tsx`의 `handleGenerate` alert)와 서버(400 응답) 양쪽에서 검사한다. 한쪽만 바꿔 계약을 어긋나게 하지 않는다.
