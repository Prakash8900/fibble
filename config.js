/**
 * Fibbl Configuration (Static PWA)
 * Auto-detects base path for GitHub Pages compatibility.
 */

// Auto-detect BASE_PATH from current URL
// Works for both root deployment and subdirectory (e.g., /fibble/)
const BASE_PATH = (function() {
    const path = window.location.pathname;
    // If we're in a /pages/ subdirectory, go up one level
    if (path.includes('/pages/')) {
        return path.substring(0, path.indexOf('/pages/'));
    }
    // If at root index.html
    const lastSlash = path.lastIndexOf('/');
    const file = path.substring(lastSlash + 1);
    if (file === 'index.html' || file === '') {
        return path.substring(0, lastSlash) || '';
    }
    return path.substring(0, lastSlash) || '';
})();

const APP_URL = BASE_PATH;
const APP_NAME = 'Fibbl';
const APP_VERSION = '2.0.0';

// Default settings
const DEFAULT_CURRENCY = 'INR';
const DEFAULT_CURRENCY_SYMBOL = '₹';
const DEFAULT_DATE_FORMAT = 'd/m/Y';
const DEFAULT_THEME = 'light';

// Currency symbol global (overridden by SettingsRepository on page load)
window.CURRENCY_SYMBOL = DEFAULT_CURRENCY_SYMBOL;

// Optional: Google Drive Integration
// Set your OAuth 2.0 Client ID here after configuring in Google Cloud Console
const GOOGLE_CLIENT_ID = '';
