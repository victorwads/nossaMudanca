import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@design/tokens/styles.css';
import { App } from './app/App';

const root = document.getElementById('root');
if (!root) throw new Error('#root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
