// Fill these in after deploying the Google Apps Script web app (see SETUP.md).
// If SCRIPT_URL is left as the placeholder, sync is silently skipped and the
// app continues to work fully offline.
export const SCRIPT_URL = 'PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE';
export const SECRET = 'PASTE_YOUR_SECRET_HERE';

export const SYNC_CONFIGURED =
  SCRIPT_URL.startsWith('http') && SECRET.length > 0 && SECRET !== 'PASTE_YOUR_SECRET_HERE';
