export const PROMPT_HISTORY_MAX = 10;

/** 히스토리 맨 앞에 프롬프트를 추가한다. 중복은 제거하고 최대 개수를 넘으면 오래된 항목을 버린다. */
export function addPromptHistory(history: string[], prompt: string): string[] {
  const text = prompt.trim();
  if (!text) return history;
  return [text, ...history.filter((item) => item !== text)].slice(0, PROMPT_HISTORY_MAX);
}
