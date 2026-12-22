import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { STORAGE_KEYS } from './utils/storageKeys';

const readJSON = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');

describe('App 설정 영속화', () => {
  beforeEach(() => {
    localStorage.clear();
    // /api/config 응답을 보류해 테스트 중 비동기 상태 업데이트가 일어나지 않게 한다.
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('저장된 Provider를 복원한다', () => {
    localStorage.setItem(STORAGE_KEYS.provider, JSON.stringify('anthropic'));
    render(<App />);
    expect(screen.getByLabelText('Provider')).toHaveValue('anthropic');
  });

  it('저장된 값이 없으면 Google이 기본 Provider다', () => {
    render(<App />);
    expect(screen.getByLabelText('Provider')).toHaveValue('google');
  });

  it('Provider를 바꾸면 저장한다', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('Provider'), 'anthropic');

    expect(readJSON(STORAGE_KEYS.provider)).toBe('anthropic');
  });

  it('저장된 API 키를 복원한다', () => {
    localStorage.setItem(
      STORAGE_KEYS.apiKeys,
      JSON.stringify({ anthropic: 'sk-ant-1', google: 'AIza-1' }),
    );
    render(<App />);
    expect(screen.getByLabelText('API Key')).toHaveValue('AIza-1');
  });

  it('API 키를 입력하면 현재 Provider의 키로 저장한다', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('API Key'), 'AIza-typed');

    expect(readJSON(STORAGE_KEYS.apiKeys)).toEqual({ anthropic: '', google: 'AIza-typed' });
  });

  it('Provider를 바꿔도 각 Provider의 키가 유지된다', async () => {
    localStorage.setItem(
      STORAGE_KEYS.apiKeys,
      JSON.stringify({ anthropic: 'sk-ant-1', google: 'AIza-1' }),
    );
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('Provider'), 'anthropic');
    expect(screen.getByLabelText('API Key')).toHaveValue('sk-ant-1');

    await user.selectOptions(screen.getByLabelText('Provider'), 'google');
    expect(screen.getByLabelText('API Key')).toHaveValue('AIza-1');
  });
});
