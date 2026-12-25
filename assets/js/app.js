/**
 * Fibbl App Shell, Navigation, Notifications Bell, Theme, Modals, Toasts & Count-Up Animations
 */
(function (global) {
  'use strict';

  const ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3l4 4-4 4"/><path d="M3 7h18"/><path d="M7 21l-4-4 4-4"/><path d="M21 17H3"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 12h.01"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>',
    percent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>',
    calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8" y2="11.01"/><line x1="12" y1="11" x2="12" y2="11.01"/><line x1="16" y1="11" x2="16" y2="11.01"/><line x1="8" y1="16" x2="8" y2="16.01"/><line x1="12" y1="16" x2="16" y2="16"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'
  };

  const NAV_SECTIONS = [
    {
      label: 'Overview',
      items: [
        { href: './dashboard.html', id: 'dashboard', label: 'Dashboard', icon: 'home' },
        { href: './transactions.html', id: 'transactions', label: 'Transactions', icon: 'swap' },
        { href: './accounts.html', id: 'accounts', label: 'Accounts', icon: 'wallet' },
        { href: './search.html', id: 'search', label: 'Search', icon: 'search' }
      ]
    },
    {
      label: 'Bills & Obligations',
      items: [
        { href: './bills-subscriptions.html', id: 'bills', label: 'Bills & Subs', icon: 'calendar' },
        { href: './loans.html', id: 'loans', label: 'Loans & EMIs', icon: 'percent' },
        { href: './credit-cards.html', id: 'cards', label: 'Credit Cards', icon: 'card' },
        { href: './persons.html', id: 'persons', label: 'Persons Ledger', icon: 'users' },
        { href: './reminders.html', id: 'reminders', label: 'Reminders', icon: 'bell' }
      ]
    },
    {
      label: 'Savings & Tools',
      items: [
        { href: './planning.html', id: 'planning', label: 'Planning & Goals', icon: 'target' },
        { href: './reports.html', id: 'reports', label: 'Reports', icon: 'chart' },
        { href: './tools.html', id: 'tools', label: 'Calculators', icon: 'calc' },
        { href: './import.html', id: 'import', label: 'Import Data', icon: 'upload' }
      ]
    },
    {
      label: 'Account',
      items: [
        { href: './profile.html', id: 'profile', label: 'Profile', icon: 'user' },
        { href: './settings.html', id: 'settings', label: 'Settings', icon: 'settings' }
      ]
    }
  ];

  let deferredInstallPrompt = null;

  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.innerHTML = t === 'dark' ? ICONS.sun : ICONS.moon;
  }

  function animateValue(el, targetAmount, formatter, duration = 420) {
    if (!el) return;
    const end = Number(targetAmount) || 0;
    const reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || Math.abs(end) < 1) {
      el.textContent = formatter(end);
      return;
    }
    const start = 0;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatter(start + (end - start) * eased);
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = formatter(end);
    };
    requestAnimationFrame(tick);
  }

  function renderShell(activeId, pageTitle) {
    const navHtml = NAV_SECTIONS.map((sec) => {
      const links = sec.items.map((item) => {
        const cls = item.id === activeId ? 'nav-link active' : 'nav-link';
        return `<a class="${cls}" href="${item.href}">${ICONS[item.icon]}<span>${item.label}</span></a>`;
      }).join('');
      return `<div class="nav-section-label">${sec.label}</div>${links}`;
    }).join('');

    const sidebarEl = document.getElementById('appSidebar');
    if (sidebarEl) {
      sidebarEl.innerHTML = `
        <div class="sidebar-brand">
          <img src="../assets/images/apple-touch-icon.png" alt="Fibbl logo">
          <div>
            <span class="brand-name">Fibbl</span>
            <span class="brand-sub">Smart Finance</span>
          </div>
        </div>
        <nav class="sidebar-nav" aria-label="Main navigation">${navHtml}</nav>
        <a class="sidebar-footer" href="./profile.html">
          <div class="sidebar-avatar" id="sidebarAvatar">F</div>
          <div class="sidebar-profile-meta">
            <div class="name" id="sidebarProfileName">Personal Account</div>
            <div class="sub">Offline-first vault</div>
          </div>
        </a>
      `;
    }

    const topbarEl = document.getElementById('appTopbar');
    if (topbarEl) {
      topbarEl.innerHTML = `
        <div class="topbar-left">
          <button type="button" class="icon-btn menu-toggle" id="menuToggleBtn" aria-label="Open menu">${ICONS.menu}</button>
          <h1 class="topbar-title">${global.StorageService.escapeHtml(pageTitle)}</h1>
        </div>
        <div class="topbar-actions">
          <button type="button" class="btn btn-primary btn-sm hidden" id="pwaInstallBtn">${ICONS.download}<span>Install</span></button>
          <button type="button" class="icon-btn" id="notifBellBtn" aria-label="Payment due alerts" title="Payment Alerts">
            ${ICONS.bell}
            <span class="notif-count hidden" id="notifBadgeCount">0</span>
          </button>
          <button type="button" class="icon-btn" id="themeToggleBtn" aria-label="Toggle light or dark theme" title="Theme">${ICONS.moon}</button>
        </div>
      `;
    }

    let mobileNav = document.getElementById('appMobileNav');
    if (!mobileNav) {
      mobileNav = document.createElement('nav');
      mobileNav.id = 'appMobileNav';
      mobileNav.className = 'mobile-nav';
      mobileNav.setAttribute('aria-label', 'Mobile navigation');
      document.body.appendChild(mobileNav);
    }
    mobileNav.innerHTML = [
      { href: './dashboard.html', id: 'dashboard', label: 'Home', icon: 'home' },
      { href: './transactions.html', id: 'transactions', label: 'Activity', icon: 'swap' },
      { href: './bills-subscriptions.html', id: 'bills', label: 'Bills', icon: 'calendar' },
      { href: './planning.html', id: 'planning', label: 'Savings', icon: 'target' },
      { href: './loans.html', id: 'loans', label: 'EMIs', icon: 'percent' }
    ].map((i) => `<a href="${i.href}" class="${i.id === activeId ? 'active' : ''}">${ICONS[i.icon]}<span>${i.label}</span></a>`).join('');

    let backdrop = document.getElementById('sidebarBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'sidebarBackdrop';
      backdrop.className = 'sidebar-backdrop';
      document.body.appendChild(backdrop);
    }

    const menuBtn = document.getElementById('menuToggleBtn');
    const closeDrawer = () => {
      sidebarEl && sidebarEl.classList.remove('open');
      backdrop.classList.remove('open');
    };
    menuBtn && menuBtn.addEventListener('click', () => {
      sidebarEl && sidebarEl.classList.toggle('open');
      backdrop.classList.toggle('open');
    });
    backdrop.addEventListener('click', closeDrawer);

    const bellBtn = document.getElementById('notifBellBtn');
    bellBtn && bellBtn.addEventListener('click', () => {
      if (global.FibblNotifications) {
        global.FibblNotifications.openDrawer();
      } else {
        window.location.href = './reminders.html';
      }
    });

    const themeBtn = document.getElementById('themeToggleBtn');
    themeBtn && themeBtn.addEventListener('click', async () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      await global.SettingsRepository.set('theme', next);
      global.dispatchEvent(new CustomEvent('fibbl:themechange', { detail: next }));
    });

    const installBtn = document.getElementById('pwaInstallBtn');
    if (installBtn && deferredInstallPrompt) installBtn.classList.remove('hidden');
    installBtn && installBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
    });
  }

  function ensureToastContainer() {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  function toast(message, type = 'info') {
    const container = ensureToastContainer();
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 3400);
  }

  function openModal(title, bodyHtml, footerHtml) {
    let backdrop = document.getElementById('fibblModalBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'fibblModalBackdrop';
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal" role="dialog" aria-modal="true">
          <div class="sheet-handle"></div>
          <div class="modal-header">
            <h3 id="fibblModalTitle"></h3>
            <button type="button" class="icon-btn" id="fibblModalClose" aria-label="Close">&times;</button>
          </div>
          <div class="modal-body" id="fibblModalBody"></div>
          <div class="modal-footer" id="fibblModalFooter"></div>
        </div>
      `;
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal();
      });
      document.getElementById('fibblModalClose').addEventListener('click', closeModal);
    }
    document.getElementById('fibblModalTitle').textContent = title;
    document.getElementById('fibblModalBody').innerHTML = bodyHtml;
    document.getElementById('fibblModalFooter').innerHTML = footerHtml || '';
    backdrop.classList.add('open');
    return backdrop;
  }

  function closeModal() {
    const backdrop = document.getElementById('fibblModalBackdrop');
    if (backdrop) backdrop.classList.remove('open');
  }

  function confirmDialog(title, message, confirmLabel = 'Confirm', danger = false) {
    return new Promise((resolve) => {
      const btnCls = danger ? 'btn-danger' : 'btn-primary';
      openModal(
        title,
        `<p style="margin:0;color:var(--text-muted)">${global.StorageService.escapeHtml(message)}</p>`,
        `<button type="button" class="btn btn-secondary" id="confirmCancelBtn">Cancel</button>
         <button type="button" class="btn ${btnCls}" id="confirmOkBtn">${global.StorageService.escapeHtml(confirmLabel)}</button>`
      );
      document.getElementById('confirmCancelBtn').addEventListener('click', () => {
        closeModal();
        resolve(false);
      });
      document.getElementById('confirmOkBtn').addEventListener('click', () => {
        closeModal();
        resolve(true);
      });
    });
  }

  async function refreshProfileChip() {
    const nameEl = document.getElementById('sidebarProfileName');
    const avEl = document.getElementById('sidebarAvatar');
    if (!nameEl && !avEl) return;
    const settings = await global.SettingsRepository.getAll();
    const displayName = settings.profile_name || 'Personal Account';
    if (nameEl) nameEl.textContent = displayName;
    if (avEl) {
      if (settings.profile_avatar) {
        avEl.innerHTML = `<img src="${settings.profile_avatar}" alt="Avatar">`;
      } else {
        avEl.textContent = displayName.trim().charAt(0).toUpperCase() || 'F';
      }
    }
  }

  async function init(activeId, pageTitle, onReady) {
    renderShell(activeId, pageTitle);
    try {
      await global.FibblDB.ready();
      const settings = await global.SettingsRepository.getAll();
      global.CURRENCY_SYMBOL = settings.currency_symbol || '₹';
      global.DATE_FORMAT = settings.date_format || 'd/m/Y';
      applyTheme(settings.theme || 'light');
      await refreshProfileChip();
      if (global.FibblNotifications) {
        await global.FibblNotifications.updateBellBadge();
        global.FibblNotifications.maybePushBrowserNotifications(false);
      }
      if (typeof onReady === 'function') {
        await onReady(settings);
      }
    } catch (err) {
      console.error('Fibbl init error:', err);
      toast('Error loading local database: ' + (err.message || err), 'danger');
    }
  }

  global.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById('pwaInstallBtn');
    if (btn) btn.classList.remove('hidden');
  });

  global.addEventListener('load', () => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('../sw.js').catch(() => {});
    }
  });

  global.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      if (global.FibblNotifications) global.FibblNotifications.closeDrawer();
    } else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      if (!window.location.pathname.endsWith('search.html')) {
        e.preventDefault();
        window.location.href = './search.html';
      }
    }
  });

  global.FibblApp = {
    init,
    toast,
    openModal,
    closeModal,
    confirmDialog,
    applyTheme,
    refreshProfileChip,
    animateValue,
    ICONS
  };
})(window);
