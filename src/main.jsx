import { initTheme } from './utils/theme';
initTheme();
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(registration => {
      console.log('SW registered: ', registration);
    }).catch(registrationError => {
      console.log('SW registration failed: ', registrationError);
    });
  });
}

// Guarda la opción "Instalar app" del navegador para ofrecerla en Configuración.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__installPrompt = e;
  window.dispatchEvent(new Event('autopro-install-available'));
});
window.addEventListener('appinstalled', () => {
  window.__installPrompt = null;
  window.dispatchEvent(new Event('autopro-install-available'));
});
