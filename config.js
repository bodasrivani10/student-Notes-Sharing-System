/**
 * StudyShare Frontend Runtime Configuration
 * 
 * To connect your Vercel frontend to your deployed Render backend:
 * Option 1 (Direct API): Set your Render backend URL here:
 *   window.STUDYSHARE_API_BASE_URL = "https://your-backend-app.onrender.com/api";
 * 
 * Option 2 (Vercel Proxy Rewrite - Recommended):
 *   Leave this as "" and set your Render URL in vercel.json.
 *   This avoids cross-origin (CORS) issues completely!
 */
window.STUDYSHARE_API_BASE_URL = window.STUDYSHARE_API_BASE_URL || "";
