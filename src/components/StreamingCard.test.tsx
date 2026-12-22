import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StreamingCard } from './StreamingCard';

// jsdom은 레이아웃이 없으므로 스크롤 관련 속성을 직접 정의한다.
function mockScrollMetrics(pre: HTMLElement, { scrollHeight, clientHeight }: { scrollHeight: number; clientHeight: number }) {
  let top = 0;
  Object.defineProperty(pre, 'scrollHeight', { configurable: true, value: scrollHeight });
  Object.defineProperty(pre, 'clientHeight', { configurable: true, value: clientHeight });
  Object.defineProperty(pre, 'scrollTop', {
    configurable: true,
    get: () => top,
    set: (value: number) => {
      top = value;
    },
  });
}

describe('StreamingCard', () => {
  it('코드 탭이 선택되고 미리보기 탭은 비활성이다', () => {
    render(<StreamingCard code="" />);

    expect(screen.getByRole('tab', { name: '코드', selected: true })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '미리보기' })).toBeDisabled();
  });

  it('상태 영역(role=status)으로 노출된다', () => {
    render(<StreamingCard code="" />);

    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('코드가 비어 있으면 응답 대기 문구를 보여준다', () => {
    render(<StreamingCard code="" />);

    expect(screen.getByText('모델 응답을 기다리는 중...')).toBeInTheDocument();
  });

  it('코드가 있으면 코드와 작성 중 문구를 보여준다', () => {
    render(<StreamingCard code="const A = 1;" />);

    expect(screen.getByText('const A = 1;')).toBeInTheDocument();
    expect(screen.getByText('코드를 작성하고 있습니다...')).toBeInTheDocument();
  });

  it('바닥에 붙어 있으면 코드가 늘어날 때 계속 바닥으로 스크롤한다', () => {
    const { container, rerender } = render(<StreamingCard code="a" />);
    const pre = container.querySelector('pre') as HTMLElement;
    mockScrollMetrics(pre, { scrollHeight: 1000, clientHeight: 400 });

    rerender(<StreamingCard code="ab" />);

    expect(pre.scrollTop).toBe(1000);
  });

  it('사용자가 위로 스크롤했으면 코드가 늘어도 위치를 유지한다', () => {
    const { container, rerender } = render(<StreamingCard code="a" />);
    const pre = container.querySelector('pre') as HTMLElement;
    mockScrollMetrics(pre, { scrollHeight: 1000, clientHeight: 400 });

    pre.scrollTop = 100;
    fireEvent.scroll(pre);
    rerender(<StreamingCard code="ab" />);

    expect(pre.scrollTop).toBe(100);
  });

  it('다시 바닥으로 내려오면 자동 스크롤을 재개한다', () => {
    const { container, rerender } = render(<StreamingCard code="a" />);
    const pre = container.querySelector('pre') as HTMLElement;
    mockScrollMetrics(pre, { scrollHeight: 1000, clientHeight: 400 });

    pre.scrollTop = 100;
    fireEvent.scroll(pre);
    pre.scrollTop = 600;
    fireEvent.scroll(pre);
    rerender(<StreamingCard code="ab" />);

    expect(pre.scrollTop).toBe(1000);
  });
});
