import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { STORAGE_KEYS } from './utils/storageKeys';

// react-live를 jsdom에서 실행하지 않고, 전달된 코드 문자열만 확인한다.
vi.mock('./components/LivePreview', () => ({
  LivePreview: ({ code }: { code: string }) => <div data-testid="live-preview">{code}</div>,
}));

const encoder = new TextEncoder();

function stubFetchWithControllableStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start: (c) => (controller = c) });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/api/config'
        ? Response.json({ envKeys: { anthropic: true, google: true } })
        : new Response(body),
    ),
  );
  const send = (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
  return { send, close: () => controller.close() };
}

async function submitPrompt(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole('textbox'), '버튼');
  await user.click(screen.getByRole('button', { name: '컴포넌트 생성' }));
}

describe('App 스트리밍 생성 흐름', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(STORAGE_KEYS.provider, JSON.stringify('google'));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('생성 중에는 코드 탭에 코드가 실시간으로 쌓이고, 완료되면 미리보기 탭으로 전환된다', async () => {
    const stream = stubFetchWithControllableStream();
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByText('.env 키가 연결되어 있습니다.')).toBeInTheDocument());

    await submitPrompt(user);

    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '코드', selected: true })).toBeInTheDocument();

    await act(async () => stream.send({ type: 'delta', text: 'const Card = () => null;' }));
    expect(await screen.findByText('const Card = () => null;')).toBeInTheDocument();

    await act(async () => {
      stream.send({ type: 'done', code: 'const Card = () => null;\n\nrender(<Card />);' });
      stream.close();
    });

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    expect(screen.getByRole('tab', { name: '미리보기', selected: true })).toBeInTheDocument();
    expect(screen.getByTestId('live-preview')).toHaveTextContent('render(<Card />);');
  });

  it('error 이벤트를 받으면 에러 배너를 보이고 스트리밍 카드를 치운다', async () => {
    const stream = stubFetchWithControllableStream();
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByText('.env 키가 연결되어 있습니다.')).toBeInTheDocument());

    await submitPrompt(user);
    await screen.findByRole('status');

    await act(async () => {
      stream.send({ type: 'error', error: '요청이 너무 많습니다.' });
      stream.close();
    });

    expect(await screen.findByText('요청이 너무 많습니다.')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByTestId('live-preview')).not.toBeInTheDocument();
  });
});
