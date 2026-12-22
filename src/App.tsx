import { useState, useEffect, useRef, useCallback } from 'react';
import { PromptInput } from './components/PromptInput';
import { ComponentCard } from './components/ComponentCard';
import { StreamingCard } from './components/StreamingCard';
import { useComponentGenerator } from './hooks/useComponentGenerator';
import { usePersistentState } from './hooks/usePersistentState';
import { decodeApiKeys, decodeProvider } from './utils/storageCodecs';
import { STORAGE_KEYS } from './utils/storageKeys';
import type { Provider } from './types';
import './App.css';

const PROVIDER_CONFIG = {
  anthropic: { label: 'Anthropic', placeholder: 'sk-ant-...' },
  google: { label: 'Google', placeholder: 'AIza...' },
} as const;

const providerCodec = { decode: decodeProvider };
const apiKeysCodec = { decode: decodeApiKeys };

function App() {
  const [apiKeys, setApiKeys] = usePersistentState<Record<Provider, string>>(
    STORAGE_KEYS.apiKeys,
    { anthropic: '', google: '' },
    apiKeysCodec,
  );
  const [showKey, setShowKey] = useState(false);
  const [provider, setProvider] = usePersistentState<Provider>(
    STORAGE_KEYS.provider,
    'google',
    providerCodec,
  );
  const apiKey = apiKeys[provider];
  const setApiKey = (value: string) => setApiKeys((prev) => ({ ...prev, [provider]: value }));
  const [envKeys, setEnvKeys] = useState<Record<Provider, boolean>>({
    anthropic: false,
    google: false,
  });
  const { components, isLoading, streamingCode, error, generate, removeComponent, clearAll } =
    useComponentGenerator();

  useEffect(() => {
    fetch('/api/config')
      .then((res) => res.json())
      .then((data) => setEnvKeys(data.envKeys))
      .catch(() => {});
  }, []);

  const hasEnvKey = envKeys[provider];

  const handleGenerate = (prompt: string) => {
    if (!apiKey.trim() && !hasEnvKey) {
      alert(`${PROVIDER_CONFIG[provider].label} API 키를 입력하거나 .env에 설정해주세요.`);
      return;
    }
    generate(prompt, apiKey || undefined, provider);
  };

  // 재생성 콜백은 참조를 고정하고 최신 handleGenerate를 ref로 호출한다.
  // 그래야 스트리밍 중 App이 리렌더돼도 memo된 ComponentCard가 다시 그려지지 않는다.
  const handleGenerateRef = useRef(handleGenerate);
  useEffect(() => {
    handleGenerateRef.current = handleGenerate;
  });
  const handleRegenerate = useCallback((prompt: string) => handleGenerateRef.current(prompt), []);

  const handleProviderChange = (newProvider: Provider) => {
    setProvider(newProvider);
  };

  const activeProvider = PROVIDER_CONFIG[provider].label;

  return (
    <div className="app">
      <header className="menubar">
        <span className="menubar-brand">
          <span className="brand-mark" aria-hidden="true">RC</span>
          React 컴포넌트 생성기
        </span>
        <div className="menubar-status" aria-label="현재 작업 상태">
          <span>Provider: {activeProvider}</span>
          <span>컴포넌트 {components.length}개</span>
        </div>
      </header>

      <div className="app-body">
      <div className="desktop-title">
        <h1>
          프롬프트로 만드는 UI 워크벤치<span className="cursor" aria-hidden="true" />
        </h1>
        <p>요청을 입력하면 React 컴포넌트를 만들어 바로 미리보고, 코드로 확인할 수 있습니다.</p>
      </div>

      <main className="workspace">
        <section className="composer-panel" aria-label="컴포넌트 생성">
          <div className="titlebar"><span className="titlebar-title">새 컴포넌트</span></div>
          <div className="window-body">
          <PromptInput onGenerate={handleGenerate} isLoading={isLoading} />
          </div>
        </section>

        <aside className="settings-panel" aria-label="실행 설정">
          <div className="titlebar"><span className="titlebar-title">실행 설정</span></div>
          <div className="window-body">
          <div className="provider-select">
            <label htmlFor="provider">Provider</label>
            <select
              id="provider"
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as Provider)}
            >
              {Object.entries(PROVIDER_CONFIG).map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="api-key-input">
            <label htmlFor="api-key">
              API Key
            </label>
            <div className="api-key-field">
              <input
                id="api-key"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  hasEnvKey
                    ? '서버 키 사용 중 (직접 입력으로 덮어쓰기 가능)'
                    : PROVIDER_CONFIG[provider].placeholder
                }
              />
              <button
                className="btn-toggle-key"
                onClick={() => setShowKey(!showKey)}
                type="button"
              >
                {showKey ? '숨기기' : '보기'}
              </button>
            </div>
            <p className={`key-status ${hasEnvKey ? 'key-status--ready' : ''}`}>
              {hasEnvKey ? '.env 키가 연결되어 있습니다.' : '직접 입력하거나 서버 환경변수를 설정하세요.'}
            </p>
          </div>
          </div>
        </aside>
      </main>

      {error && (
        <div className="error-banner">
          <p>{error}</p>
        </div>
      )}

      <section className="results-section">
        {components.length > 0 && (
          <div className="results-header">
            <h2>생성된 컴포넌트</h2>
            <button className="btn-clear" onClick={clearAll}>
              전체 삭제
            </button>
          </div>
        )}

        {components.length === 0 && streamingCode === null && (
          <div className="empty-state">
            <div className="titlebar"><span className="titlebar-title">빈 폴더</span></div>
            <div className="empty-body">
              <div className="empty-preview" aria-hidden="true">
                <div className="empty-card empty-card--primary" />
                <div className="empty-card" />
                <div className="empty-card empty-card--wide" />
              </div>
              <div className="empty-copy">
                <h2>아직 만든 컴포넌트가 없습니다.</h2>
                <p>위에서 요청을 입력하거나 예시를 골라 첫 컴포넌트를 만들어보세요.</p>
              </div>
            </div>
          </div>
        )}

        {streamingCode !== null && <StreamingCard code={streamingCode} />}

        <div className="results-grid">
          {components.map((component) => (
            <ComponentCard
              key={component.id}
              component={component}
              onRemove={removeComponent}
              onRegenerate={handleRegenerate}
              isLoading={isLoading}
            />
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}

export default App;
