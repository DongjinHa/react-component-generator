/** 청크를 받아 완성된 줄을 JSON으로 파싱해 반환한다. 잘린 줄은 다음 호출로 이월한다. */
export function createNdjsonParser(): (chunk: string) => unknown[] {
  let buffer = '';
  return (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    return lines.filter((line) => line.trim()).map((line) => JSON.parse(line));
  };
}
