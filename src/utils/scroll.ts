const NEAR_BOTTOM_THRESHOLD = 24;

interface ScrollMetrics {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
}

/** 스크롤 위치가 바닥에서 임계값 이내인지 판정한다. */
export function isNearBottom({ scrollHeight, scrollTop, clientHeight }: ScrollMetrics): boolean {
  return scrollHeight - scrollTop - clientHeight <= NEAR_BOTTOM_THRESHOLD;
}
