/**
 * StudyShare Frontend Runtime Configuration
 * 
 * Local Development:
 * Connects directly to localhost:3000 when running on your computer.
 * 
 * Cloud / Mobile 24/7 Deployment:
 * Automatically connects to your cloud server URL when deployed so it works
 * seamlessly on mobile phones without manual edits!
 */
const isLocalEnv = typeof window !== 'undefined' && 
  (window.location.hostname === 'localhost' || 
   window.location.hostname === '127.0.0.1' || 
   window.location.protocol === 'file:');

window.STUDYSHARE_API_BASE_URL = isLocalEnv 
  ? "http://localhost:3000/api" 
  : (typeof window !== 'undefined' ? window.location.origin + "/api" : "http://localhost:3000/api");

