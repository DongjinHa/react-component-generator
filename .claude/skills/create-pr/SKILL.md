---
name: create-pr
description: 현재 브랜치의 변경사항을 분석해 템플릿에 맞는 본문으로 GitHub Pull Request를 생성한다. 이 프로젝트(react-component-generator)는 KR 템플릿, 그 외 프로젝트는 EN 템플릿을 사용한다. "PR 만들어줘", "PR 생성", "풀리퀘스트 올려줘", "create a PR" 같은 요청에 활성화한다.
context: fork
---

# Create PR

현재 브랜치와 기본 브랜치의 차이를 분석해 PR 본문을 작성하고 `gh`로 Pull Request를 만든다. `context: fork`로 실행되므로 서브 에이전트가 사용자에게 되묻지 않고 끝까지 진행한다. 이 스킬을 호출한 것 자체가 브랜치 푸시와 PR 생성에 대한 요청이다.

## 절차

### 1. 사전 확인

독립적인 명령이므로 병렬로 실행한다.

```bash
git branch --show-current
git status --short
git remote get-url origin
gh repo view --json nameWithOwner,defaultBranchRef -q '.nameWithOwner+" "+.defaultBranchRef.name'
gh pr list --head "$(git branch --show-current)" --json number,url
```

중단 조건 (사유를 보고하고 끝낸다):

- `gh` 미설치 또는 미인증, `origin` 원격 없음
- 현재 브랜치가 기본 브랜치(`main`/`master`)이다. PR은 작업 브랜치에서만 만든다. 이 경우 어떤 브랜치에서 만들지 안내만 한다.
- 기본 브랜치 대비 커밋 차이가 없다

커밋되지 않은 변경(`git status --short`)이 남아 있으면 PR에 포함되지 않는다는 점을 최종 보고에 적는다. 대신 커밋하지 않는다.

이미 같은 브랜치의 열린 PR이 있으면 새로 만들지 않고 `gh pr edit <번호> --body-file`로 본문을 갱신한 뒤 URL을 보고한다.

### 2. 변경사항 분석

기본 브랜치를 `<base>`라 할 때:

```bash
git log <base>..HEAD --format='%h %s%n%b'
git diff <base>...HEAD --stat
git diff <base>...HEAD
```

- 커밋 메시지는 PR 본문의 뼈대로 쓰고, diff로 실제 변경을 확인한다. 커밋 메시지와 diff가 다르면 diff를 따른다.
- 변경이 큰 경우 파일별 전체 diff 대신 핵심 파일만 읽는다.
- `.env`, 키, 토큰 등 비밀 정보가 diff에 보이면 푸시하지 않고 중단한 뒤 보고한다.

### 3. 템플릿 선택

저장소 이름(`gh repo view`의 `nameWithOwner`에서 `/` 뒤 부분)으로 결정한다.

| 조건 | 템플릿 | 본문·제목 언어 |
|------|--------|----------------|
| 저장소 이름이 `react-component-generator` | `references/template-kr.md` | 한국어 |
| 그 외 모든 프로젝트 | `references/template-en.md` | English |

- 템플릿 파일은 이 스킬 디렉토리의 `references/` 아래에 있다. 반드시 읽고 섹션 구조를 그대로 따른다.
- 템플릿의 섹션을 임의로 추가·삭제·순서 변경하지 않는다. 해당 사항이 없는 섹션은 `해당 없음`(KR) / `N/A`(EN)로 채운다.
- 템플릿의 HTML 주석(`<!-- -->`)은 작성 가이드이므로 본문에서 제거한다.

### 4. 제목과 본문 작성

제목:

- 형식 `<type>: <요약>`, type은 `feat` / `fix` / `refactor` / `chore`.
- 70자 이내, 마침표 없음, 템플릿 언어와 같은 언어.
- 커밋이 하나면 그 메시지를, 여럿이면 전체를 아우르는 한 줄을 쓴다.

본문:

- 변경의 이유와 영향을 쓴다. diff를 그대로 나열하지 않는다.
- 테스트 섹션에는 실제로 실행한 명령과 결과만 적는다. 실행하지 않은 검증을 통과한 것처럼 쓰지 않는다. 프로젝트에 테스트 명령이 있으면 PR 작성 전에 실행해 결과를 반영한다.
- 체크리스트는 실제로 확인한 항목만 체크한다.
- 시스템 리마인더에 PR 본문 attribution 지침이 있으면 본문 맨 끝에 그대로 붙인다.
- 작성한 본문은 임시 파일(저장소 밖, 예: `$TMPDIR` 또는 `/tmp`)에 저장해 `--body-file`로 전달한다. 셸 인용 문제와 저장소 오염을 피한다.

### 5. 푸시와 PR 생성

```bash
git push -u origin "$(git branch --show-current)"
gh pr create --base <base> --title "<제목>" --body-file <본문 파일>
```

- 푸시는 현재 브랜치만 한다. `--force`는 쓰지 않는다. 거부되면 원인을 보고하고 중단한다.
- 기본값은 일반 PR이다. 사용자가 draft를 요청한 경우에만 `--draft`를 붙인다.
- 리뷰어, 라벨, 머지는 요청받지 않았다면 하지 않는다. 절대 머지하지 않는다.

### 6. 보고

PR URL, 사용한 템플릿(KR/EN), 포함된 커밋 수, 테스트 실행 결과, PR에 포함되지 않은 미커밋 변경(있다면)을 사용자의 언어로 간결하게 보고한다.

## 하지 말 것

- 기본 브랜치에서 PR 생성 시도, `--force` 푸시
- 비밀 정보가 포함된 변경의 푸시
- 실행하지 않은 테스트를 통과로 기재
- 템플릿 구조 변경, 템플릿 언어 혼용
- PR 머지
