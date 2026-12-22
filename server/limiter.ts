// 동시 스트림 수 상한. 서버 키로 병렬 요청을 보내 과금·쿼터를 소진하는 것을 막는다.

export function createLimiter(max: number): { tryAcquire: () => (() => void) | null } {
  let active = 0;
  return {
    tryAcquire() {
      if (active >= max) return null;
      active += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        active -= 1;
      };
    },
  };
}
