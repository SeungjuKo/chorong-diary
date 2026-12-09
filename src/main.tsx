import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { DiaryProvider } from './state/diary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DiaryProvider>
      <App />
    </DiaryProvider>
  </StrictMode>,
);

// index.html 의 시작 화면 닫기
(window as unknown as { __hideSplash?: () => void }).__hideSplash?.();

// index.html 의 시작 화면 닫기
(window as unknown as { __hideSplash?: () => void }).__hideSplash?.();
