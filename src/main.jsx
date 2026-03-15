import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Fail fast if required environment variables are missing
const requiredEnvVars = [
  'VITE_GEMINI_API_KEY',
  'VITE_N8N_WEBHOOK_URL',
];

const missing = requiredEnvVars.filter(
  (key) => !import.meta.env[key] || import.meta.env[key].startsWith('your_')
);

if (missing.length > 0) {
  document.getElementById('root').innerHTML = `
    <div style="font-family:monospace;color:#ff3366;padding:2rem;background:#0a0a0f;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;">
      <h1 style="font-size:1.5rem;margin-bottom:1rem;">⚠️ Missing Environment Variables</h1>
      <p style="color:#aaa;margin-bottom:1rem;">Copy <code>.env.example</code> to <code>.env</code> and fill in your keys:</p>
      <ul style="list-style:none;padding:0;color:#ffb340;">
        ${missing.map((k) => `<li style="margin:4px 0;">${k}</li>`).join('')}
      </ul>
    </div>
  `;
} else {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
