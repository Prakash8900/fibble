/**
 * Fibbl Comprehensive Notification Engine
 * Tracks Bills (Bijli, Rent, Water, Wi-Fi), Loan EMIs, Credit Card Dues & High Utilization,
 * Reminders, Category Budget Alerts, Persons Ledger Settlements, and Goal Deadlines.
 * Includes filtering, snooze/dismiss persistence, configurable lead-time, browser alerts, and optional sound chime.
 */
(function (global) {
  'use strict';

  const DAY_MS = 86400000;
  const PREFS_KEY = 'fibbl_notif_prefs';
  const SNOOZE_KEY = 'fibbl_notif_snooze';
  const LAST_PUSH_KEY = 'fibbl_last_notif_date';

  let activeTab = 'all';

  function getPrefs() {
    const saved = global.StorageService.getLocal(PREFS_KEY, {});
    return {
      leadDays: Number(saved.leadDays) || 7,
      soundEnabled: saved.soundEnabled === true,
      budgetAlerts: saved.budgetAlerts !== false,
      cardAlerts: saved.cardAlerts !== false,
      goalAlerts: saved.goalAlerts !== false,
      personAlerts: saved.personAlerts !== false
    };
  }

  function savePrefs(patch) {
    const next = { ...getPrefs(), ...patch };
    global.StorageService.setLocal(PREFS_KEY, next);
    return next;
  }

  function getSnoozeMap() {
    return global.StorageService.getLocal(SNOOZE_KEY, {}) || {};
  }

  function snoozeAlert(uid, days = 1) {
    const map = getSnoozeMap();
    const until = new Date();
    until.setDate(until.getDate() + Number(days));
    map[uid] = until.toISOString().slice(0, 10);
    global.StorageService.setLocal(SNOOZE_KEY, map);
  }

  function clearAllSnoozed() {
    global.StorageService.setLocal(SNOOZE_KEY, {});
  }

  function isSnoozed(uid) {
    const map = getSnoozeMap();
    const until = map[uid];
    if (!until) return false;
    return until > global.StorageService.todayISO();
  }

  function toMidnight(dateStr) {
    const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  function nextDateForDayOfMonth(dueDay) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const clamped = Math.min(28, Math.max(1, Number(dueDay) || 1));
    let candidate = new Date(today.getFullYear(), today.getMonth(), clamped);
    if (candidate < today) {
      const diff = Math.round((today - candidate) / DAY_MS);
      if (diff <= 4) return candidate;
      candidate = new Date(today.getFullYear(), today.getMonth() + 1, clamped);
    }
    return candidate;
  }

  function daysFromToday(dateObj) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((dateObj - today) / DAY_MS);
  }

  function labelForDelta(days) {
    if (days < 0) return `Overdue by ${Math.abs(days)}d`;
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    return `Due in ${days}d`;
  }

  function playChime() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [660, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.36);
      });
    } catch (_err) {
      // ignore audio autoplay restrictions
    }
  }

  async function collectDueAlerts(horizonOverride, includeSnoozed = false) {
    const prefs = getPrefs();
    const horizon = Number(horizonOverride) || prefs.leadDays;
    const month = global.StorageService.currentMonthISO();

    const [bills, loans, cards, reminders, budgets, monthSummary, persons, goals] = await Promise.all([
      global.BillsSubscriptionsRepository.getAll(),
      global.LoanRepository.getAll(),
      global.CreditCardRepository.getAll(),
      global.ReminderRepository.getAll(),
      global.PlanningRepository.getBudgets(),
      global.TransactionRepository.getSummary(month),
      global.PersonLedgerRepository.getAll(),
      global.PlanningRepository.getGoals()
    ]);

    const alerts = [];

    // 1. Recurring Bills & Subscriptions (Bijli, Rent, Water, Wi-Fi, Subscriptions)
    bills.filter((b) => b.status === 'active' && b.next_due_date).forEach((b) => {
      const days = daysFromToday(toMidnight(b.next_due_date));
      if (days <= horizon) {
        alerts.push({
          uid: `bill-${b.id}`,
          kind: 'bill',
          group: 'bills',
          id: b.id,
          title: b.name,
          category: b.kind === 'subscription' ? 'Subscription' : 'Bill Payment',
          amount: Number(b.amount || 0),
          dueDate: b.next_due_date,
          days,
          severity: days < 0 ? 'overdue' : days === 0 ? 'today' : 'soon',
          dueLabel: labelForDelta(days),
          actionLabel: 'Mark Paid'
        });
      }
    });

    // 2. Active Loan EMIs
    loans.filter((l) => l.status === 'active' && Number(l.remaining_balance) > 0).forEach((l) => {
      const dObj = nextDateForDayOfMonth(l.due_day);
      const days = daysFromToday(dObj);
      if (days <= horizon) {
        const iso = `${dObj.getFullYear()}-${String(dObj.getMonth() + 1).padStart(2, '0')}-${String(dObj.getDate()).padStart(2, '0')}`;
        alerts.push({
          uid: `loan-${l.id}`,
          kind: 'loan',
          group: 'bills',
          id: l.id,
          title: `${l.name} EMI`,
          category: l.lender || 'Loan EMI',
          amount: Number(l.emi || 0),
          dueDate: iso,
          days,
          severity: days < 0 ? 'overdue' : days === 0 ? 'today' : 'soon',
          dueLabel: labelForDelta(days),
          actionLabel: 'Log EMI'
        });
      }
    });

    // 3. Credit Card Payment Dues & High Utilization Alerts
    if (prefs.cardAlerts) {
      cards.filter((c) => Number(c.current_balance || 0) > 0).forEach((c) => {
        const dObj = nextDateForDayOfMonth(c.due_day);
        const days = daysFromToday(dObj);
        if (days <= horizon) {
          const iso = `${dObj.getFullYear()}-${String(dObj.getMonth() + 1).padStart(2, '0')}-${String(dObj.getDate()).padStart(2, '0')}`;
          alerts.push({
            uid: `card-${c.id}`,
            kind: 'card',
            group: 'bills',
            id: c.id,
            title: `${c.name} Bill`,
            category: 'Credit Card Due',
            amount: Number(c.current_balance || 0),
            dueDate: iso,
            days,
            severity: days < 0 ? 'overdue' : days === 0 ? 'today' : 'soon',
            dueLabel: labelForDelta(days),
            actionLabel: 'Pay Card'
          });
        }
        const util = c.credit_limit > 0 ? Math.round((c.current_balance / c.credit_limit) * 100) : 0;
        if (util >= 70) {
          alerts.push({
            uid: `card-util-${c.id}`,
            kind: 'card-util',
            group: 'budgets',
            id: c.id,
            title: `${c.name} utilization at ${util}%`,
            category: 'Credit Health',
            amount: Number(c.current_balance || 0),
            dueDate: global.StorageService.todayISO(),
            days: 0,
            severity: util >= 90 ? 'overdue' : 'today',
            dueLabel: util >= 90 ? 'Limit critical' : 'Keep below 30%',
            actionLabel: 'View Card'
          });
        }
      });
    }

    // 4. Custom Reminders
    reminders.filter((r) => !r.completed && r.due_date).forEach((r) => {
      const days = daysFromToday(toMidnight(r.due_date));
      if (days <= horizon) {
        alerts.push({
          uid: `rem-${r.id}`,
          kind: 'reminder',
          group: 'bills',
          id: r.id,
          title: r.title,
          category: 'Reminder',
          amount: Number(r.amount || 0),
          dueDate: r.due_date,
          days,
          severity: days < 0 ? 'overdue' : days === 0 ? 'today' : 'soon',
          dueLabel: labelForDelta(days),
          actionLabel: 'Mark Done'
        });
      }
    });

    // 5. Category Budget Alerts (>= 80% used or exceeded)
    if (prefs.budgetAlerts) {
      budgets.forEach((b) => {
        const spent = Number(monthSummary.byCategory[b.category] || 0);
        const limit = Number(b.limit || 0);
        if (limit <= 0) return;
        const pct = Math.round((spent / limit) * 100);
        if (pct >= 80) {
          alerts.push({
            uid: `budget-${b.id}-${month}`,
            kind: 'budget',
            group: 'budgets',
            id: b.id,
            title: `${b.category} budget at ${pct}%`,
            category: 'Budget Watch',
            amount: spent,
            dueDate: global.StorageService.todayISO(),
            days: pct >= 100 ? -1 : 1,
            severity: pct >= 100 ? 'overdue' : 'today',
            dueLabel: pct >= 100 ? 'Limit exceeded' : 'Near monthly limit',
            actionLabel: 'View Budgets'
          });
        }
      });
    }

    // 6. Persons Ledger (Lena / Dena) Pending Settlements
    if (prefs.personAlerts) {
      persons.filter((p) => p.status === 'open').forEach((p) => {
        const pending = Math.max(0, Number(p.amount || 0) - Number(p.settled_amount || 0));
        if (pending <= 0) return;
        const dueRef = p.due_date || p.date;
        const ageDays = dueRef ? daysFromToday(toMidnight(dueRef)) : 0;
        const shouldAlert = p.due_date ? ageDays <= horizon : ageDays <= -15;
        if (shouldAlert) {
          alerts.push({
            uid: `person-${p.id}`,
            kind: 'person',
            group: 'bills',
            id: p.id,
            title: `${p.person_name} (${p.type === 'lent' ? 'To Receive' : 'To Pay'})`,
            category: 'Persons Ledger',
            amount: pending,
            dueDate: dueRef,
            days: p.due_date ? ageDays : 2,
            severity: p.due_date && ageDays < 0 ? 'overdue' : 'soon',
            dueLabel: p.due_date ? labelForDelta(ageDays) : `Open ${Math.abs(ageDays)}d`,
            actionLabel: 'Settle'
          });
        }
      });
    }

    // 7. Financial Goal Deadlines (target within 30 days & under 100%)
    if (prefs.goalAlerts) {
      goals.forEach((g) => {
        const target = Number(g.target_amount || 0);
        const saved = Number(g.current_amount || 0);
        if (target <= 0 || saved >= target || !g.target_date) return;
        const days = daysFromToday(toMidnight(g.target_date));
        if (days <= 30) {
          alerts.push({
            uid: `goal-${g.id}`,
            kind: 'goal',
            group: 'budgets',
            id: g.id,
            title: `Goal: ${g.name}`,
            category: 'Savings Goal',
            amount: target - saved,
            dueDate: g.target_date,
            days,
            severity: days < 0 ? 'overdue' : days <= 7 ? 'today' : 'soon',
            dueLabel: days < 0 ? 'Past target date' : `${days}d left`,
            actionLabel: 'Add Savings'
          });
        }
      });
    }

    const filtered = includeSnoozed ? alerts : alerts.filter((a) => !isSnoozed(a.uid));
    filtered.sort((a, b) => a.days - b.days);
    return filtered;
  }

  async function updateBellBadge() {
    const badge = document.getElementById('notifBadgeCount');
    if (!badge) return [];
    const alerts = await collectDueAlerts();
    if (alerts.length > 0) {
      badge.textContent = alerts.length > 9 ? '9+' : String(alerts.length);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
    return alerts;
  }

  function ensureDrawerDOM() {
    let overlay = document.getElementById('notifOverlay');
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.id = 'notifOverlay';
    overlay.className = 'notif-overlay';
    overlay.innerHTML = `
      <div class="notif-panel" role="dialog" aria-modal="true" aria-label="Payment Notifications">
        <div class="sheet-handle"></div>
        <div class="notif-header">
          <div>
            <h3>Smart Alerts &amp; Dues</h3>
            <div class="item-sub" id="notifSummaryText">Scanning all accounts &amp; schedules...</div>
          </div>
          <button type="button" class="icon-btn" id="notifCloseBtn" aria-label="Close notifications">&times;</button>
        </div>
        <div class="notif-tabs" role="tablist">
          <button type="button" class="notif-tab active" data-ntab="all">All</button>
          <button type="button" class="notif-tab" data-ntab="urgent">Urgent</button>
          <button type="button" class="notif-tab" data-ntab="bills">Bills &amp; EMIs</button>
          <button type="button" class="notif-tab" data-ntab="budgets">Budgets &amp; Goals</button>
        </div>
        <div class="notif-body" id="notifBody"></div>
        <div class="notif-footer" style="flex-wrap:wrap">
          <div class="flex gap-2">
            <button type="button" class="btn btn-secondary btn-sm" id="btnEnableBrowserNotif">Enable Alerts</button>
            <button type="button" class="btn btn-ghost btn-sm" id="btnTestAlert">Test</button>
          </div>
          <div class="flex items-center gap-3">
            <button type="button" class="btn btn-ghost btn-sm hidden" id="btnUnsnoozeAll">Show Snoozed</button>
            <a href="./settings.html#alerts" class="link-underline">Alert Rules</a>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeDrawer(); });
    document.getElementById('notifCloseBtn').addEventListener('click', closeDrawer);
    document.getElementById('btnEnableBrowserNotif').addEventListener('click', requestBrowserPermission);
    document.getElementById('btnTestAlert').addEventListener('click', triggerTestAlert);
    document.getElementById('btnUnsnoozeAll').addEventListener('click', async () => {
      clearAllSnoozed();
      await updateBellBadge();
      await renderDrawerContent();
      global.FibblApp.toast('Snoozed alerts restored.', 'info');
    });
    overlay.querySelectorAll('[data-ntab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        activeTab = tab.dataset.ntab;
        overlay.querySelectorAll('[data-ntab]').forEach((t) => t.classList.toggle('active', t === tab));
        renderDrawerContent();
      });
    });
    return overlay;
  }

  async function requestBrowserPermission() {
    if (!('Notification' in window)) {
      global.FibblApp.toast('Browser notifications are not supported on this device.', 'warning');
      return;
    }
    const perm = await Notification.requestPermission();
    updatePermissionButton();
    if (perm === 'granted') {
      global.FibblApp.toast('Device alerts enabled! You will be alerted for due bills & EMIs.', 'success');
      await maybePushBrowserNotifications(true);
    } else {
      global.FibblApp.toast('Browser alerts blocked. In-app alerts remain active.', 'info');
    }
  }

  function updatePermissionButton() {
    const btn = document.getElementById('btnEnableBrowserNotif');
    if (!btn) return;
    if (!('Notification' in window)) {
      btn.textContent = 'Unsupported';
      btn.disabled = true;
    } else if (Notification.permission === 'granted') {
      btn.textContent = 'Device Alerts On';
    } else if (Notification.permission === 'denied') {
      btn.textContent = 'Alerts Blocked';
    } else {
      btn.textContent = 'Enable Device Alerts';
    }
  }

  function triggerTestAlert() {
    const prefs = getPrefs();
    if (prefs.soundEnabled) playChime();
    global.FibblApp.toast('Test Alert: Electricity Bill (Bijli) reminder is active!', 'warning');
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Fibbl Payment Alert (Test)', {
          body: 'You will receive alerts like this before bills, EMIs, and budgets hit their limits.',
          icon: '../assets/images/apple-touch-icon.png',
          tag: 'fibbl-test-alert'
        });
      } catch (_err) {
        // ignore restricted iframe
      }
    }
  }

  async function maybePushBrowserNotifications(force = false) {
    const prefs = getPrefs();
    const today = global.StorageService.todayISO();
    if (!force && global.StorageService.getLocal(LAST_PUSH_KEY, '') === today) return;

    const urgent = (await collectDueAlerts(1)).filter((a) => a.days <= 1);
    if (urgent.length === 0) return;

    if (prefs.soundEnabled && !force) playChime();
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const first = urgent[0];
    const body = urgent.length === 1
      ? `${first.title} (${global.StorageService.formatCurrency(first.amount)}) — ${first.dueLabel}`
      : `${urgent.length} items need attention, starting with ${first.title}.`;

    try {
      new Notification('Fibbl Payment Reminder', {
        body,
        icon: '../assets/images/apple-touch-icon.png',
        tag: `fibbl-due-${today}`
      });
      global.StorageService.setLocal(LAST_PUSH_KEY, today);
    } catch (_err) {
      // ignore iframe restriction
    }
  }

  async function renderDrawerContent() {
    const body = document.getElementById('notifBody');
    const summary = document.getElementById('notifSummaryText');
    const unsnoozeBtn = document.getElementById('btnUnsnoozeAll');
    const [allActive, allIncludingSnoozed] = await Promise.all([
      collectDueAlerts(undefined, false),
      collectDueAlerts(undefined, true)
    ]);
    const snoozedCount = allIncludingSnoozed.length - allActive.length;
    if (unsnoozeBtn) {
      unsnoozeBtn.classList.toggle('hidden', snoozedCount <= 0);
      unsnoozeBtn.textContent = `Show Snoozed (${snoozedCount})`;
    }

    updatePermissionButton();

    const visible = allActive.filter((a) => {
      if (activeTab === 'urgent') return a.severity === 'overdue' || a.severity === 'today';
      if (activeTab === 'bills') return a.group === 'bills';
      if (activeTab === 'budgets') return a.group === 'budgets';
      return true;
    });

    const totalDue = visible.filter((a) => a.group === 'bills').reduce((s, a) => s + a.amount, 0);
    const prefs = getPrefs();
    summary.textContent = allActive.length === 0
      ? `All clear for next ${prefs.leadDays} days`
      : `${allActive.length} active alert(s)${totalDue > 0 ? ' · ' + global.StorageService.formatCurrency(totalDue) + ' due' : ''}`;

    const fmt = (n) => global.StorageService.formatCurrency(n);
    const esc = (s) => global.StorageService.escapeHtml(s);

    if (visible.length === 0) {
      body.innerHTML = `<div class="empty-state">
        <h3>Nothing here right now</h3>
        <p>${allActive.length === 0 ? 'All bills, EMIs, budgets, and goals are on track.' : 'No alerts match this filter.'}</p>
        <a href="./bills-subscriptions.html" class="btn btn-primary btn-sm">Add Bill or EMI</a>
      </div>`;
      return;
    }

    body.innerHTML = visible.map((a) => {
      const cls = a.severity === 'overdue' ? 'text-danger' : a.severity === 'today' ? 'text-warning' : 'text-info';
      const amtText = a.amount > 0 ? fmt(a.amount) : '—';
      return `<div class="list-item" style="flex-direction:column;align-items:stretch;gap:8px;padding:14px 4px">
        <div class="flex items-center justify-between gap-2">
          <div style="min-width:0">
            <div class="item-title">${esc(a.title)}</div>
            <div class="meta-line">
              <span class="${cls}" style="font-weight:700">${esc(a.dueLabel)}</span>
              <span class="meta-sep">·</span>
              <span>${esc(a.category)}</span>
              <span class="meta-sep">·</span>
              <span>${global.StorageService.formatDate(a.dueDate)}</span>
            </div>
          </div>
          <div class="amount-text fw-700">${esc(amtText)}</div>
        </div>
        <div class="flex justify-between items-center gap-2">
          <button type="button" class="btn btn-ghost btn-sm" data-snooze="${esc(a.uid)}">Snooze 1d</button>
          <button type="button" class="btn btn-primary btn-sm" data-notif-action="${esc(a.kind)}" data-notif-id="${esc(a.id)}" data-notif-amt="${a.amount}">${esc(a.actionLabel)}</button>
        </div>
      </div>`;
    }).join('');

    body.querySelectorAll('[data-snooze]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        snoozeAlert(btn.dataset.snooze, 1);
        await updateBellBadge();
        await renderDrawerContent();
        global.FibblApp.toast('Snoozed until tomorrow.', 'info');
      });
    });

    body.querySelectorAll('[data-notif-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const kind = btn.dataset.notifAction;
        const id = btn.dataset.notifId;
        if (kind === 'bill') {
          await global.BillsSubscriptionsRepository.markPaid(id);
          global.FibblApp.toast('Bill paid and logged!', 'success');
        } else if (kind === 'loan') {
          await global.LoanRepository.logPayment(id);
          global.FibblApp.toast('EMI payment recorded!', 'success');
        } else if (kind === 'reminder') {
          await global.ReminderRepository.toggleComplete(id);
          global.FibblApp.toast('Reminder marked done!', 'success');
        } else if (kind === 'person') {
          await global.PersonLedgerRepository.settle(id, Number(btn.dataset.notifAmt || 0));
          global.FibblApp.toast('Settlement recorded!', 'success');
        } else if (kind === 'card' || kind === 'card-util') {
          window.location.href = './credit-cards.html';
          return;
        } else if (kind === 'budget' || kind === 'goal') {
          window.location.href = './planning.html';
          return;
        }
        await updateBellBadge();
        await renderDrawerContent();
        global.dispatchEvent(new CustomEvent('fibbl:dataupdated'));
      });
    });
  }

  async function openDrawer() {
    const overlay = ensureDrawerDOM();
    overlay.classList.add('open');
    await renderDrawerContent();
  }

  function closeDrawer() {
    const overlay = document.getElementById('notifOverlay');
    if (overlay) overlay.classList.remove('open');
  }

  global.FibblNotifications = {
    getPrefs,
    savePrefs,
    playChime,
    triggerTestAlert,
    clearAllSnoozed,
    collectDueAlerts,
    updateBellBadge,
    openDrawer,
    closeDrawer,
    maybePushBrowserNotifications
  };
})(window);
