// PostToolUse 훅: src/·server/의 소스 파일을 수정했는데 같은 위치에 테스트 파일이 없으면 경고한다.
// 차단하지 않고(exit 0) 사용자와 Claude에게 경고만 전달한다.
import { existsSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'

const input = JSON.parse(await Bun.stdin.text())
const filePath: string = input?.tool_input?.file_path ?? ''
if (!filePath) process.exit(0)

const root = resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd())
const rel = relative(root, resolve(filePath)).replaceAll('\\', '/')

const ext = extname(rel)
const inScope = /^(src|server)\//.test(rel) && (ext === '.ts' || ext === '.tsx')
const exempt =
  /\.test\.tsx?$/.test(rel) || rel.endsWith('.d.ts') || rel.startsWith('src/types/') || basename(rel) === 'main.tsx'
if (!inScope || exempt) process.exit(0)

const stem = basename(rel, ext)
const dir = dirname(resolve(root, rel))
const hasTest = ['.test.ts', '.test.tsx'].some((suffix) => existsSync(join(dir, stem + suffix)))
if (hasTest) process.exit(0)

const message = `⚠️ 테스트 누락: ${rel}에 대응하는 ${stem}.test.ts(x)가 없습니다. 로직(분기·계산·상태·API)이 있다면 TDD 규칙에 따라 실패하는 테스트부터 작성하세요. 타입·설정·순수 UI는 제외입니다.`

console.log(
  JSON.stringify({
    systemMessage: message,
    hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: message },
  }),
)
