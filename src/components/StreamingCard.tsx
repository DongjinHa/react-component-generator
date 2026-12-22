import { useEffect, useRef } from 'react';
import { isNearBottom } from '../utils/scroll';

interface StreamingCardProps {
  code: string;
}

/** 생성 중인 코드를 실시간으로 보여주는 카드. 완료되면 ComponentCard(미리보기 탭)로 교체된다. */
export function StreamingCard({ code }: StreamingCardProps) {
  const blockRef = useRef<HTMLPreElement>(null);
  // 사용자가 위로 스크롤해 읽는 중에는 바닥으로 끌어내리지 않는다.
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    const block = blockRef.current;
    if (block && stickToBottomRef.current) block.scrollTop = block.scrollHeight;
  }, [code]);

  const handleScroll = () => {
    const block = blockRef.current;
    if (block) stickToBottomRef.current = isNearBottom(block);
  };

  return (
    <div className="component-card streaming-card" role="status">
      <div className="titlebar">
        <span className="titlebar-title">생성 중</span>
      </div>
      <div className="card-tabs" role="tablist">
        <button role="tab" aria-selected={false} className="tab" disabled>
          미리보기
        </button>
        <button role="tab" aria-selected className="tab tab--active">
          코드
        </button>
      </div>
      <div className="card-content">
        <div className="code-panel">
          <div className="panel-header">
            <h3>코드</h3>
            <span className="streaming-hint">
              {code ? '코드를 작성하고 있습니다...' : '모델 응답을 기다리는 중...'}
            </span>
          </div>
          <pre ref={blockRef} className="code-block code-block--streaming" onScroll={handleScroll}>
            <code>{code}</code>
            <span className="cursor" aria-hidden="true" />
          </pre>
        </div>
      </div>
    </div>
  );
}
