/**
 * StudyShare Frontend Runtime Configuration
 *
 * 1. If Frontend & Backend are deployed together on Render:
 *    The API is served directly from the same origin: window.location.origin + '/api'
 *
 * 2. If Frontend is deployed on Vercel / Netlify and Backend is on Render:
 *    Set PRODUCTION_BACKEND_URL below to your Render URL (e.g. 'https://studyshare-backend.onrender.com')
 *    or store it in localStorage: localStorage.setItem('studyshare_api_url', 'https://your-backend.onrender.com/api')
 */

// If you deploy your backend to Render and frontend to Vercel/Netlify, put your Render URL here:
const PRODUCTION_BACKEND_URL = ''; // Example: 'https://studyshare-backend.onrender.com'

const isLocalEnv = typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
   window.location.hostname === '127.0.0.1' ||
   window.location.protocol === 'file:');

// Resolve the active API base URL
let resolvedApiBaseUrl = 'http://localhost:3000/api';

if (isLocalEnv) {
  resolvedApiBaseUrl = 'http://localhost:3000/api';
} else if (PRODUCTION_BACKEND_URL && PRODUCTION_BACKEND_URL.trim()) {
  resolvedApiBaseUrl = PRODUCTION_BACKEND_URL.trim().replace(/\/$/, '') + '/api';
} else if (typeof window !== 'undefined' && window.location && window.location.origin) {
  resolvedApiBaseUrl = window.location.origin + '/api';
}

window.STUDYSHARE_API_BASE_URL = resolvedApiBaseUrl;

