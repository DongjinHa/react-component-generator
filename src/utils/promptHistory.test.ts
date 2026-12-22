import { describe, it, expect } from 'vitest';
import { addPromptHistory, PROMPT_HISTORY_MAX } from './promptHistory';

describe('addPromptHistory', () => {
  it('새 프롬프트를 맨 앞에 추가한다', () => {
    expect(addPromptHistory(['a'], 'b')).toEqual(['b', 'a']);
  });

  it('앞뒤 공백을 제거해서 저장한다', () => {
    expect(addPromptHistory([], '  카드  ')).toEqual(['카드']);
  });

  it('빈 프롬프트는 추가하지 않는다', () => {
    expect(addPromptHistory(['a'], '   ')).toEqual(['a']);
  });

  it('이미 있는 프롬프트는 중복 없이 맨 앞으로 옮긴다', () => {
    expect(addPromptHistory(['a', 'b', 'c'], 'c')).toEqual(['c', 'a', 'b']);
  });

  it('최대 개수를 넘으면 가장 오래된 항목부터 버린다', () => {
    const full = Array.from({ length: PROMPT_HISTORY_MAX }, (_, i) => `p${i}`);
    const next = addPromptHistory(full, 'new');
    expect(next).toHaveLength(PROMPT_HISTORY_MAX);
    expect(next[0]).toBe('new');
    expect(next).not.toContain(`p${PROMPT_HISTORY_MAX - 1}`);
  });

  it('원본 배열을 변경하지 않는다', () => {
    const original = ['a'];
    addPromptHistory(original, 'b');
    expect(original).toEqual(['a']);
  });
});
