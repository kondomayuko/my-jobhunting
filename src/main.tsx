import { createRoot } from 'react-dom/client';
import '@fontsource/zen-kaku-gothic-new/400.css';
import '@fontsource/zen-kaku-gothic-new/500.css';
import '@fontsource/zen-kaku-gothic-new/700.css';
import '@fontsource/dotgothic16/400.css';
import './styles.css';
import App from './App';
import { start } from './store';

void start().catch(e => console.warn('ログイン機能を始められませんでした', e));
createRoot(document.getElementById('root')!).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* オフライン表示が使えないだけ */ });
