import { withModelFallback } from './fallback';
import { extractAnthropicText, extractGoogleText } from './stream';
import { createNdjsonStream, type UpstreamStream } from './ndjsonStream';
import { parseGenerateRequest, type Provider } from './validate';
import { corsHeadersFor, isAllowedOrigin } from './cors';
import { toClientError } from './errors';
import { createLimiter } from './limiter';


// 우선순위 순서. 앞 모델이 실패하면 다음 모델로 폴백한다.
const GOOGLE_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash'];

const SYSTEM_PROMPT = `You are a React component generator. Generate a single React component based on the user's description.

Rules:
- Use inline styles only (no CSS imports, no CSS modules)
- Do NOT use import statements — React is already available in scope as a global
- Define the component as a function, then call render(<ComponentName />) at the end
- Make the component visually appealing with proper styling
- Use React hooks if needed (e.g., React.useState, React.useEffect)
- The component must be completely self-contained
- Respond with ONLY the code block — no explanations, no markdown fences
- Use descriptive variable names and clean formatting
- For colors, prefer modern palettes (gradients, shadows, etc.)
- Ensure the component is interactive where appropriate (hover states, click handlers, etc.)
- Do NOT use TypeScript syntax — no type annotations, no interfaces, no generics, no "as" casts. Write plain JavaScript only.

Example output format:
const GradientButton = () => {
  const [hovered, setHovered] = React.useState(false);

  return (
    <button
      style={{
        background: hovered
          ? 'linear-gradient(135deg, #667eea, #764ba2)'
          : 'linear-gradient(135deg, #764ba2, #667eea)',
        color: 'white',
        border: 'none',
        padding: '12px 24px',
        borderRadius: '8px',
        fontSize: '16px',
        cursor: 'pointer',
        transition: 'all 0.3s ease',
        transform: hovered ? 'scale(1.05)' : 'scale(1)',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      Click me
    </button>
  );
};

render(<GradientButton />);`;

// 서버 키로 병렬 요청을 보내 과금·쿼터를 소진하는 것을 막는 동시 스트림 상한.
const MAX_CONCURRENT_STREAMS = 4;
const streamLimiter = createLimiter(MAX_CONCURRENT_STREAMS);

// 업스트림이 멈춰도 동시 스트림 자리가 영구히 묶이지 않도록 요청 전체에 상한을 둔다.
const UPSTREAM_TIMEOUT_MS = 120_000;
// 검증 전에 거대한 본문을 메모리로 읽지 않도록 본문 크기를 제한한다. (Bun이 초과 시 413을 반환한다)
const MAX_REQUEST_BODY_BYTES = 64 * 1024;

const ENV_KEYS: Record<Provider, string | undefined> = {
  anthropic: process.env.ANTHROPIC_API_KEY,
  google: process.env.GOOGLE_API_KEY,
};

function resolveApiKey(provider: Provider, clientKey?: string): string | null {
  return clientKey || ENV_KEYS[provider] || null;
}

// 업스트림 연결(상태 코드 검사)까지만 await 하고, 본문은 NDJSON으로 흘려보낸다.
// 연결 단계의 에러는 JSON 에러 응답이 되고, 스트림 도중 에러는 error 이벤트가 된다.
async function openAnthropicStream(prompt: string, apiKey: string): Promise<UpstreamStream> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      stream: true,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok || !response.body) {
    throw new Error(`Claude API error: ${response.status}`);
  }
  return { body: response.body, extractText: extractAnthropicText };
}

async function openGoogleModelStream(
  prompt: string,
  apiKey: string,
  model: string
): Promise<UpstreamStream> {
  // 키는 URL 쿼리가 아니라 헤더로 보낸다. fetch 에러나 프록시 로그에 키가 남지 않게 한다.
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 8192 },
    }),
  });

  if (!response.ok || !response.body) {
    throw new Error(`Gemini API error: ${response.status}`);
  }
  return { body: response.body, extractText: extractGoogleText };
}

// 모델 폴백은 연결 단계에서만 동작한다. 연결이 200인 뒤 스트림 안에서 나는 에러(쿼터 등)는
// 폴백하지 않고 error 이벤트로 전달한다.
function openGoogleStream(prompt: string, apiKey: string): Promise<UpstreamStream> {
  return withModelFallback(GOOGLE_MODELS, (model) => openGoogleModelStream(prompt, apiKey, model));
}

function errorResponse(err: unknown, cors: Record<string, string>): Response {
  const message = err instanceof Error ? err.message : 'Unknown error';
  const { status, error } = toClientError(message);
  return Response.json({ error }, { status, headers: cors });
}

const server = Bun.serve({
  port: 3002,
  // 로컬 개발 도구이므로 루프백에만 바인딩한다. (vite.config.ts의 프록시 target도 127.0.0.1)
  hostname: '127.0.0.1',
  maxRequestBodySize: MAX_REQUEST_BODY_BYTES,
  async fetch(req) {
    const origin = req.headers.get('Origin');
    const cors = corsHeadersFor(origin);

    if (!isAllowedOrigin(origin)) {
      return Response.json({ error: '허용되지 않은 출처입니다.' }, { status: 403, headers: cors });
    }

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: cors });
    }

    const url = new URL(req.url);

    if (req.method === 'GET' && url.pathname === '/api/config') {
      return Response.json(
        {
          envKeys: {
            anthropic: !!ENV_KEYS.anthropic,
            google: !!ENV_KEYS.google,
          },
        },
        { headers: cors }
      );
    }

    if (req.method === 'POST' && url.pathname === '/api/generate/stream') {
      let release: (() => void) | null = null;
      try {
        const body = await req.json().catch(() => null);
        const parsed = parseGenerateRequest(body);

        if (!parsed.ok) {
          return Response.json({ error: parsed.error }, { status: parsed.status, headers: cors });
        }

        const { prompt, apiKey, provider } = parsed;
        const resolvedKey = resolveApiKey(provider, apiKey);

        if (!resolvedKey) {
          return Response.json(
            { error: `API key is required. Set ${provider === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'GOOGLE_API_KEY'} in .env or enter it manually.` },
            { status: 400, headers: cors }
          );
        }

        release = streamLimiter.tryAcquire();
        if (!release) {
          return Response.json(
            { error: '동시에 생성 중인 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
            { status: 429, headers: cors }
          );
        }

        const upstream =
          provider === 'google'
            ? await openGoogleStream(prompt, resolvedKey)
            : await openAnthropicStream(prompt, resolvedKey);

        return new Response(createNdjsonStream(upstream, { onClose: release }), {
          headers: { ...cors, 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-cache' },
        });
      } catch (err) {
        // 스트림이 시작되기 전에 실패하면 자리를 바로 반환한다.
        release?.();
        return errorResponse(err, cors);
      }
    }

    return Response.json({ error: 'Not found' }, { status: 404, headers: cors });
  },
});

console.log(`API server running at http://127.0.0.1:${server.port}`);
