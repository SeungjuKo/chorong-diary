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
