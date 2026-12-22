// Stop 훅: 코드 파일이 변경됐는데 이 세션에서 evaluator 서브 에이전트를 호출한 적이 없으면
// 종료를 막고 evaluator 호출을 요구한다. stop_hook_active면 무한 루프 방지를 위해 통과시킨다.
import { existsSync, readFileSync } from 'node:fs'

const input = JSON.parse(await Bun.stdin.text())
if (input?.stop_hook_active) process.exit(0)

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
const status = Bun.spawnSync(['git', 'status', '--porcelain'], { cwd, stdout: 'pipe', stderr: 'pipe' })
if (status.exitCode !== 0) process.exit(0)

const CODE_FILE = /^(src|server)\/.+\.(ts|tsx)$/
const changed = new TextDecoder()
  .decode(status.stdout)
  .split('\n')
  .map((line) => line.slice(3).trim().replace(/^"|"$/g, ''))
  .filter((path) => CODE_FILE.test(path))
if (changed.length === 0) process.exit(0)

const transcriptPath: string | undefined = input?.transcript_path
if (transcriptPath && existsSync(transcriptPath)) {
  const transcript = readFileSync(transcriptPath, 'utf8')
  if (/"subagent_type"\s*:\s*"evaluator"/.test(transcript)) process.exit(0)
}

console.log(
  JSON.stringify({
    decision: 'block',
    reason: `코드 변경이 있습니다(${changed.slice(0, 5).join(', ')}${changed.length > 5 ? ' 외' : ''}). 사용자에게 보고하기 전에 evaluator 서브 에이전트를 호출해 적대적 리뷰를 받으세요. 변경 파일 경로와 작업 의도를 프롬프트로 전달하고, 지적된 Critical/Major 결함은 수정한 뒤 보고하세요.`,
  }),
)
