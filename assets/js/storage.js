/**
 * Fibbl Storage & Formatting Utilities
 */
(function (global) {
  'use strict';

  const StorageService = {
    async requestPersistence() {
      try {
        if (navigator.storage && navigator.storage.persist) {
          return await navigator.storage.persist();
        }
      } catch (_err) {
        return false;
      }
      return false;
    },

    async getEstimate() {
      try {
        if (navigator.storage && navigator.storage.estimate) {
          const est = await navigator.storage.estimate();
          return {
            usage: est.usage || 0,
            quota: est.quota || 0,
            percent: est.quota ? ((est.usage || 0) / est.quota) * 100 : 0
          };
        }
      } catch (_err) {
        // ignore
      }
      return { usage: 0, quota: 0, percent: 0 };
    },

    formatBytes(bytes) {
      if (!bytes || bytes <= 0) return '0 B';
      const units = ['B', 'KB', 'MB', 'GB'];
      const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
      return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
    },

    formatCurrency(amount, symbolOverride) {
      const symbol = symbolOverride || global.CURRENCY_SYMBOL || '₹';
      const num = Number(amount) || 0;
      const absVal = Math.abs(num);
      const formatted = absVal.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `${num < 0 ? '-' : ''}${symbol}${formatted}`;
    },

    formatCompactCurrency(amount, symbolOverride) {
      const symbol = symbolOverride || global.CURRENCY_SYMBOL || '₹';
      const num = Number(amount) || 0;
      const abs = Math.abs(num);
      const sign = num < 0 ? '-' : '';
      if (abs >= 1e7) return `${sign}${symbol}${(abs / 1e7).toFixed(2)}Cr`;
      if (abs >= 1e5) return `${sign}${symbol}${(abs / 1e5).toFixed(2)}L`;
      if (abs >= 1e3) return `${sign}${symbol}${(abs / 1e3).toFixed(1)}K`;
      return `${sign}${symbol}${abs.toFixed(0)}`;
    },

    todayISO() {
      const d = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    },

    currentMonthISO() {
      return this.todayISO().slice(0, 7);
    },

    formatDate(isoStr, fmt) {
      if (!isoStr) return '—';
      const datePart = String(isoStr).slice(0, 10);
      const parts = datePart.split('-');
      if (parts.length !== 3) return isoStr;
      const [y, m, d] = parts;
      const format = fmt || global.DATE_FORMAT || 'd/m/Y';
      if (format === 'm/d/Y') return `${m}/${d}/${y}`;
      if (format === 'Y-m-d') return `${y}-${m}-${d}`;
      return `${d}/${m}/${y}`;
    },

    escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    csvEscape(val) {
      const s = String(val ?? '');
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    },

    downloadFile(filename, content, mimeType) {
      const blob = new Blob([content], { type: mimeType || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 150);
    },

    getLocal(key, fallback) {
      try {
        const raw = global.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (_err) {
        return fallback;
      }
    },

    setLocal(key, value) {
      try {
        global.localStorage.setItem(key, JSON.stringify(value));
      } catch (_err) {
        // ignore quota errors
      }
    }
  };

  global.StorageService = StorageService;
})(window);
