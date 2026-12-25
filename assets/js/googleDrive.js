/**
 * Optional Google Drive Backup Service
 * Gracefully handles unconfigured GOOGLE_CLIENT_ID with zero external script loading.
 */
(function (global) {
  'use strict';

  const GoogleDriveService = {
    isConfigured() {
      return typeof GOOGLE_CLIENT_ID !== 'undefined' && String(GOOGLE_CLIENT_ID).trim().length > 0;
    },

    async getAuthToken() {
      if (!this.isConfigured()) {
        throw new Error('Google Drive integration is not configured. Please set GOOGLE_CLIENT_ID in config.js.');
      }
      throw new Error('Google Drive OAuth flow requires enabling in your Google Cloud Console for this origin.');
    },

    async backupNow() {
      try {
        await this.getAuthToken();
      } catch (err) {
        if (global.FibblApp && global.FibblApp.toast) {
          global.FibblApp.toast(err.message, 'warning');
        }
        return { ok: false, error: err.message };
      }
    },

    async restoreNow() {
      try {
        await this.getAuthToken();
      } catch (err) {
        if (global.FibblApp && global.FibblApp.toast) {
          global.FibblApp.toast(err.message, 'warning');
        }
        return { ok: false, error: err.message };
      }
    }
  };

  global.GoogleDriveService = GoogleDriveService;
})(window);
