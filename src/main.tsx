import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { applyCleanUrlParamIfPresent } from './lib/seedControl';
import App from './App.tsx';
import './index.css';

applyCleanUrlParamIfPresent();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
