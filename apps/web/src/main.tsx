import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  const tree = (
    <StrictMode>
      <App />
    </StrictMode>
  );

  // Use hydrateRoot when serving SSG-prerendered HTML; fall back to createRoot in dev mode
  const hasPrerenderedMarkup = Array.from(rootEl.childNodes).some(
    (node) => node.nodeType === Node.ELEMENT_NODE
  );

  if (hasPrerenderedMarkup) {
    hydrateRoot(rootEl, tree);
  } else {
    createRoot(rootEl).render(tree);
  }
}
