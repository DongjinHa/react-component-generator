import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PromptInput } from './PromptInput';

describe('PromptInput', () => {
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
});
