import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PromptInput } from './PromptInput';
import { STORAGE_KEYS } from '../utils/storageKeys';

describe('PromptInput', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('프롬프트가 비어 있으면 생성 버튼이 비활성이다', () => {
    render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
    expect(screen.getByRole('button', { name: '컴포넌트 생성' })).toBeDisabled();
  });

  it('입력하면 버튼이 활성화되고 클릭 시 입력값으로 onGenerate가 호출된다', async () => {
    const onGenerate = vi.fn();
    const user = userEvent.setup();
    render(<PromptInput onGenerate={onGenerate} isLoading={false} />);

    await user.type(screen.getByRole('textbox'), '프로필 카드');
    const submit = screen.getByRole('button', { name: '컴포넌트 생성' });
    expect(submit).toBeEnabled();

    await user.click(submit);
    expect(onGenerate).toHaveBeenCalledWith('프로필 카드');
  });

  it('로딩 중에는 생성 버튼이 비활성이고 "생성 중..." 을 보여준다', () => {
    render(<PromptInput onGenerate={vi.fn()} isLoading={true} />);
    expect(screen.getByRole('button', { name: '생성 중...' })).toBeDisabled();
  });

  describe('프롬프트 길이 제한', () => {
    const typeLength = (length: number) =>
      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'a'.repeat(length) } });

    it('현재 글자 수와 최대 글자 수를 보여준다', async () => {
      const user = userEvent.setup();
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);

      expect(screen.getByText('0 / 500')).toBeInTheDocument();
      await user.type(screen.getByRole('textbox'), '카드');
      expect(screen.getByText('2 / 500')).toBeInTheDocument();
    });

    it('500자까지는 에러 없이 제출할 수 있다', () => {
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
      typeLength(500);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: '컴포넌트 생성' })).toBeEnabled();
    });

    it('501자가 되면 에러 메시지를 보여주고 생성 버튼을 비활성화한다', () => {
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
      typeLength(501);

      expect(screen.getByRole('alert')).toHaveTextContent('프롬프트는 500자 이하로 입력해주세요.');
      expect(screen.getByRole('button', { name: '컴포넌트 생성' })).toBeDisabled();
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('501자일 때 Ctrl+Enter로도 제출되지 않는다', () => {
      const onGenerate = vi.fn();
      render(<PromptInput onGenerate={onGenerate} isLoading={false} />);
      typeLength(501);

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', ctrlKey: true });
      expect(onGenerate).not.toHaveBeenCalled();
    });

    it('글자 수를 줄여 500자 이하가 되면 에러가 사라진다', () => {
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
      typeLength(501);
      typeLength(500);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: '컴포넌트 생성' })).toBeEnabled();
    });
  });

  describe('프롬프트 히스토리', () => {
    const seed = (items: string[]) =>
      localStorage.setItem(STORAGE_KEYS.promptHistory, JSON.stringify(items));

    it('저장된 히스토리가 없으면 히스토리 영역을 보여주지 않는다', () => {
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
      expect(screen.queryByText('최근 프롬프트')).not.toBeInTheDocument();
    });

    it('저장된 히스토리를 복원해서 보여준다', () => {
      seed(['로그인 폼', '프로필 카드']);
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);

      expect(screen.getByText('최근 프롬프트')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '로그인 폼' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '프로필 카드' })).toBeInTheDocument();
    });

    it('제출한 프롬프트를 히스토리에 저장하고 보여준다', async () => {
      const user = userEvent.setup();
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);

      await user.type(screen.getByRole('textbox'), '토글 스위치');
      await user.click(screen.getByRole('button', { name: '컴포넌트 생성' }));

      expect(screen.getByRole('button', { name: '토글 스위치' })).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.promptHistory) ?? '[]')).toEqual([
        '토글 스위치',
      ]);
    });

    it('500자를 넘어 제출되지 않은 프롬프트는 히스토리에 저장하지 않는다', () => {
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'a'.repeat(501) } });
      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', ctrlKey: true });

      expect(screen.queryByText('최근 프롬프트')).not.toBeInTheDocument();
    });

    it('히스토리 항목을 누르면 입력창에 채워진다', async () => {
      seed(['로그인 폼']);
      const user = userEvent.setup();
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);

      await user.click(screen.getByRole('button', { name: '로그인 폼' }));
      expect(screen.getByRole('textbox')).toHaveValue('로그인 폼');
    });

    it('기록 지우기를 누르면 히스토리가 비워진다', async () => {
      seed(['로그인 폼']);
      const user = userEvent.setup();
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);

      await user.click(screen.getByRole('button', { name: '기록 지우기' }));

      expect(screen.queryByText('최근 프롬프트')).not.toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.promptHistory) ?? 'null')).toEqual([]);
    });
  });
});
