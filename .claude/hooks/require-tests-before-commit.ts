// PreToolUse 훅: `git commit` 실행 전에 전체 테스트를 돌려 하나라도 실패하면 차단한다.
// stdin: 훅 입력 JSON, exit 0: 통과, exit 2: 차단(stderr가 Claude에게 전달됨).

const GIT_COMMIT = /(^|[\s;&|(])git\s+(?:-[^\s]+\s+(?:[^\s-][^\s]*\s+)?)*commit(\s|$)/

const input = JSON.parse(await Bun.stdin.text())
const command: string = input?.tool_input?.command ?? ''

if (!GIT_COMMIT.test(command)) process.exit(0)

const proc = Bun.spawnSync(['bun', 'run', 'test'], {
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  stdout: 'pipe',
  stderr: 'pipe',
})

if (proc.exitCode === 0) process.exit(0)

const tail = (buf: Uint8Array) => new TextDecoder().decode(buf).split('\n').slice(-40).join('\n')
console.error(
  [
    '커밋 차단: 테스트가 실패했습니다. 테스트를 모두 통과시킨 뒤 다시 커밋하세요.',
    tail(proc.stdout),
    tail(proc.stderr),
  ].join('\n'),
)
process.exit(2)
