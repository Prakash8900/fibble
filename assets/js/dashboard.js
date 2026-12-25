(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  const PRESETS = {
    bijli: { title: 'Electricity Bill (Bijli)', type: 'bill', category: 'Utilities', kind: 'bill', frequency: 'monthly' },
    rent: { title: 'House Rent', type: 'bill', category: 'Housing & Rent', kind: 'bill', frequency: 'monthly' },
    mobile: { title: 'Mobile & Wi-Fi Recharge', type: 'bill', category: 'Utilities', kind: 'bill', frequency: 'monthly' },
    grocery: { title: 'Monthly Groceries', type: 'expense', category: 'Groceries' },
    sip: { title: 'SIP Mutual Fund Saving', type: 'expense', category: 'Investments' },
    emi: { title: 'Loan EMI Payment', type: 'loan' }
  };

  async function renderDashboard() {
    const month = StorageService.currentMonthISO();
    const [accounts, allTxns, monthSummary, cards, loans, goals, alerts] = await Promise.all([
      AccountRepository.getAll(false),
      TransactionRepository.getAll(),
      TransactionRepository.getSummary(month),
      CreditCardRepository.getAll(),
      LoanRepository.getAll(),
      PlanningRepository.getGoals(),
      FibblNotifications.collectDueAlerts(7)
    ]);

    const totalBalance = accounts.reduce((s, a) => s + Number(a.current_balance || 0), 0);
    const totalSavedGoals = goals.reduce((s, g) => s + Number(g.current_amount || 0), 0);
    const totalAssets = totalBalance + totalSavedGoals;
    const totalDebt =
      cards.reduce((s, c) => s + Number(c.current_balance || 0), 0) +
      loans.filter((l) => l.status === 'active').reduce((s, l) => s + Number(l.remaining_balance || 0), 0);
    const netWorth = totalAssets - totalDebt;

    // Animated KPI values
    FibblApp.animateValue(document.getElementById('statTotalBalance'), totalBalance, fmt, 460);
    FibblApp.animateValue(document.getElementById('statIncome'), monthSummary.income, fmt, 400);
    FibblApp.animateValue(document.getElementById('statExpense'), monthSummary.expense, fmt, 420);
    FibblApp.animateValue(document.getElementById('statNet'), monthSummary.net, fmt, 440);

    document.getElementById('nwAssets').textContent = fmt(totalAssets);
    document.getElementById('nwLiabilities').textContent = fmt(totalDebt);
    document.getElementById('nwTotal').textContent = fmt(netWorth);
    document.getElementById('statDebtMeta').textContent =
      `${accounts.length} active account(s) · ${StorageService.currentMonthISO()}`;

    // Smart Savings Rate Ring
    const savingsRate = monthSummary.income > 0
      ? Math.max(0, Math.min(100, Math.round(((monthSummary.income - monthSummary.expense) / monthSummary.income) * 100)))
      : 0;
    const circumference = 2 * Math.PI * 39;
    const offset = circumference - (savingsRate / 100) * circumference;
    const ringEl = document.getElementById('savingsRingFill');
    if (ringEl) {
      ringEl.setAttribute('stroke-dasharray', String(circumference));
      ringEl.setAttribute('stroke-dashoffset', String(offset));
      ringEl.style.stroke = savingsRate >= 20 ? 'var(--success-bright)' : savingsRate > 0 ? 'var(--warning)' : 'var(--border-strong)';
    }
    document.getElementById('savingsRateValue').textContent = `${savingsRate}%`;

    const now = new Date();
    const daysLeft = Math.max(1, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1);
    const targetSave = monthSummary.income * 0.2;
    const remainingBudget = Math.max(0, monthSummary.income - targetSave - monthSummary.expense);
    const safePerDay = monthSummary.income > 0 ? remainingBudget / daysLeft : 0;

    const tipEl = document.getElementById('savingsAdviceText');
    if (monthSummary.income <= 0) {
      tipEl.textContent = 'Add your monthly income to unlock your savings rate and daily safe-to-spend target.';
    } else if (savingsRate >= 20) {
      tipEl.textContent = `Strong habit! Saving ${savingsRate}% this month. Safe to spend ${fmt(safePerDay)}/day for the next ${daysLeft} days.`;
    } else {
      tipEl.textContent = `Aim for 20% savings (${fmt(targetSave)}). Trim ${fmt(Math.max(0, targetSave - monthSummary.net))} or keep spend under ${fmt(safePerDay)}/day.`;
    }

    document.getElementById('savingsGoalSummary').textContent =
      `${goals.length} active goal(s) · ${fmt(totalSavedGoals)} saved`;

    // Due Payment Alert Banner
    const bannerEl = document.getElementById('dueAlertBanner');
    const urgent = alerts.filter((a) => a.days <= 3);
    if (urgent.length > 0) {
      const hasOverdue = urgent.some((a) => a.severity === 'overdue');
      bannerEl.className = hasOverdue ? 'due-banner overdue' : 'due-banner';
      bannerEl.classList.remove('hidden');
      const names = urgent.slice(0, 2).map((a) => `${a.title} (${a.dueLabel})`).join(' · ');
      const totalDue = urgent.reduce((s, a) => s + a.amount, 0);
      document.getElementById('dueAlertTitle').textContent =
        hasOverdue ? `${urgent.length} urgent payment alert(s)` : `${urgent.length} upcoming payment(s) due soon`;
      document.getElementById('dueAlertSub').textContent = `${names} · Total ${fmt(totalDue)}`;
    } else {
      bannerEl.classList.add('hidden');
    }

    // 6-month cashflow chart
    const labels = [];
    const incSeries = [];
    const expSeries = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      labels.push(d.toLocaleString('en', { month: 'short' }));
      let inc = 0, exp = 0;
      allTxns.forEach((t) => {
        if (String(t.date || '').startsWith(iso)) {
          if (t.type === 'income') inc += Number(t.amount || 0);
          if (t.type === 'expense') exp += Number(t.amount || 0);
        }
      });
      incSeries.push(inc);
      expSeries.push(exp);
    }
    FibblCharts.barChart(document.getElementById('cashflowChart'), labels, incSeries, expSeries);

    const catEntries = Object.entries(monthSummary.byCategory)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
    FibblCharts.donutChart(document.getElementById('categoryChart'), catEntries);

    // Recent transactions
    const accMap = new Map(accounts.map((a) => [a.id, a.name]));
    const recentEl = document.getElementById('recentTxnsList');
    const recent = allTxns.slice(0, 6);
    if (recent.length === 0) {
      recentEl.innerHTML = `<div class="empty-state">
        <h3>Start tracking in seconds</h3>
        <p>Add your own income, bills, and expenses — or load sample records to explore alerts, EMIs, and savings charts.</p>
        <div class="flex gap-2" style="justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn btn-primary btn-sm" id="emptyAddTxnBtn">Add Transaction</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btnLoadSampleData">Load Sample Data</button>
        </div>
      </div>`;
      document.getElementById('emptyAddTxnBtn').addEventListener('click', () => openQuickTxnModal('expense'));
      document.getElementById('btnLoadSampleData').addEventListener('click', loadSampleData);
    } else {
      recentEl.innerHTML = recent.map((t) => {
        const isInc = t.type === 'income';
        const isTrf = t.type === 'transfer';
        const cls = isInc ? 'text-success' : isTrf ? 'text-primary' : 'text-danger';
        const bg = isInc ? 'var(--success-soft)' : isTrf ? 'var(--primary-soft)' : 'var(--danger-soft)';
        const sign = isInc ? '+' : isTrf ? '⇄ ' : '−';
        return `<div class="list-item">
          <div class="list-item-main">
            <div class="item-dot ${cls}" style="background:${bg}">${isInc ? '↓' : isTrf ? '⇄' : '↑'}</div>
            <div style="min-width:0">
              <div class="item-title">${esc(t.description || t.category)}</div>
              <div class="meta-line">
                <span>${esc(t.category)}</span>
                <span class="meta-sep">·</span>
                <span>${esc(accMap.get(t.account_id) || 'No account')}</span>
                <span class="meta-sep">·</span>
                <span>${StorageService.formatDate(t.date)}</span>
              </div>
            </div>
          </div>
          <div class="amount-text fw-700 ${cls}">${sign}${fmt(t.amount)}</div>
        </div>`;
      }).join('');
    }

    // Accounts overview
    const accEl = document.getElementById('dashboardAccountsList');
    if (accounts.length === 0) {
      accEl.innerHTML = `<div class="empty-state" style="padding:18px 8px"><p style="margin-bottom:10px">No accounts added yet.</p><a class="btn btn-secondary btn-sm" href="./accounts.html">Create Account</a></div>`;
    } else {
      accEl.innerHTML = accounts.slice(0, 4).map((a) => `
        <div class="list-item">
          <div class="list-item-main">
            <img class="account-icon" src="../assets/images/icons/${esc(a.icon || 'bank_building.png')}" alt="${esc(a.name)}">
            <div style="min-width:0">
              <div class="item-title">${esc(a.name)}</div>
              <div class="meta-line"><span>${esc(a.type)}</span>${a.institution ? `<span class="meta-sep">·</span><span>${esc(a.institution)}</span>` : ''}</div>
            </div>
          </div>
          <div class="amount-text fw-700">${fmt(a.current_balance)}</div>
        </div>`).join('');
    }

    // Upcoming Bills, EMIs & Reminders (unified from FibblNotifications)
    const upEl = document.getElementById('upcomingItemsList');
    if (alerts.length === 0) {
      upEl.innerHTML = `<p class="text-muted" style="margin:6px 0">No bills, EMIs, or reminders due in the next 7 days.</p>`;
    } else {
      upEl.innerHTML = alerts.slice(0, 5).map((u) => {
        const cls = u.severity === 'overdue' ? 'text-danger' : u.severity === 'today' ? 'text-warning' : 'text-info';
        return `<div class="list-item">
          <div style="min-width:0">
            <div class="item-title">${esc(u.title)}</div>
            <div class="meta-line">
              <span class="${cls}" style="font-weight:600">${esc(u.dueLabel)}</span>
              <span class="meta-sep">·</span>
              <span>${esc(u.category)}</span>
            </div>
          </div>
          <span class="amount-text fw-700">${u.amount > 0 ? fmt(u.amount) : '—'}</span>
        </div>`;
      }).join('');
    }

    await FibblNotifications.updateBellBadge();
  }

  async function openQuickTxnModal(defaultType, presetCategory, presetDesc) {
    const [accounts, categories] = await Promise.all([
      AccountRepository.getAll(false),
      CategoryRepository.getAll()
    ]);
    const accOptions = accounts.length
      ? accounts.map((a) => `<option value="${a.id}">${esc(a.name)} (${fmt(a.current_balance)})</option>`).join('')
      : `<option value="">No account</option>`;
    const catOptions = categories
      .map((c) => `<option value="${esc(c.name)}" ${presetCategory === c.name ? 'selected' : ''}>${esc(c.name)}</option>`)
      .join('');

    FibblApp.openModal(
      defaultType === 'income' ? 'Record Income' : 'Record Expense',
      `<form id="quickTxnForm">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Type</label>
            <select class="form-control" name="type">
              <option value="expense" ${defaultType === 'expense' ? 'selected' : ''}>Expense</option>
              <option value="income" ${defaultType === 'income' ? 'selected' : ''}>Income</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Amount</label>
            <input class="form-control num" type="number" step="0.01" min="0.01" name="amount" required placeholder="0.00">
          </div>
          <div class="form-group">
            <label class="form-label">Account</label>
            <select class="form-control" name="account_id">${accOptions}</select>
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select class="form-control" name="category">${catOptions}</select>
          </div>
          <div class="form-group">
            <label class="form-label">Date</label>
            <input class="form-control" type="date" name="date" value="${StorageService.todayISO()}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Description</label>
            <input class="form-control" type="text" name="description" value="${esc(presetDesc || '')}" placeholder="Salary, Groceries, Bijli...">
          </div>
        </div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="quickTxnForm" class="btn btn-primary">Save</button>`
    );

    document.getElementById('quickTxnForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await TransactionRepository.create({
        type: fd.get('type'),
        amount: fd.get('amount'),
        account_id: fd.get('account_id') || null,
        category: fd.get('category'),
        date: fd.get('date'),
        description: fd.get('description')
      });
      FibblApp.closeModal();
      FibblApp.toast('Transaction saved', 'success');
      await renderDashboard();
    });
  }

  async function openQuickBillModal(preset) {
    const accounts = await AccountRepository.getAll(false);
    const accOpts = `<option value="">No linked account</option>` + accounts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    FibblApp.openModal(
      `Schedule ${preset.title}`,
      `<form id="quickBillForm">
        <div class="form-grid">
          <div class="form-group full"><label class="form-label">Bill Name</label><input class="form-control" name="name" required value="${esc(preset.title)}"></div>
          <div class="form-group"><label class="form-label">Amount</label><input class="form-control num" type="number" step="0.01" min="0.01" name="amount" required placeholder="0.00"></div>
          <div class="form-group"><label class="form-label">Due Date</label><input class="form-control" type="date" name="next_due_date" value="${StorageService.todayISO()}" required></div>
          <div class="form-group"><label class="form-label">Repeat</label><select class="form-control" name="frequency"><option value="monthly" selected>Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></select></div>
          <div class="form-group"><label class="form-label">Pay From</label><select class="form-control" name="account_id">${accOpts}</select></div>
        </div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="quickBillForm" class="btn btn-primary">Schedule Reminder</button>`
    );
    document.getElementById('quickBillForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await BillsSubscriptionsRepository.create({
        name: fd.get('name'),
        amount: fd.get('amount'),
        kind: preset.kind || 'bill',
        category: preset.category || 'Bills & Subscriptions',
        frequency: fd.get('frequency'),
        next_due_date: fd.get('next_due_date'),
        account_id: fd.get('account_id') || null,
        auto_renew: true
      });
      FibblApp.closeModal();
      FibblApp.toast('Bill scheduled with due-date alert!', 'success');
      await renderDashboard();
    });
  }

  async function loadSampleData() {
    const today = new Date();
    const isoOffset = (days) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const bank = await AccountRepository.create({ name: 'HDFC Savings', type: 'bank', institution: 'HDFC Bank', opening_balance: 85000, current_balance: 85000, icon: 'bank_building.png' });
    const cash = await AccountRepository.create({ name: 'Cash Wallet', type: 'cash', opening_balance: 12000, current_balance: 12000, icon: 'cash_register.png' });

    await TransactionRepository.create({ type: 'income', amount: 68000, account_id: bank.id, category: 'Salary', description: 'Monthly Salary', date: isoOffset(-10) });
    await TransactionRepository.create({ type: 'expense', amount: 14500, account_id: bank.id, category: 'Housing & Rent', description: 'House Rent', date: isoOffset(-8) });
    await TransactionRepository.create({ type: 'expense', amount: 4200, account_id: cash.id, category: 'Groceries', description: 'Supermarket Groceries', date: isoOffset(-5) });
    await TransactionRepository.create({ type: 'expense', amount: 10000, account_id: bank.id, category: 'Investments', description: 'SIP Mutual Fund Saving', date: isoOffset(-3) });
    await TransactionRepository.create({ type: 'expense', amount: 2450, account_id: cash.id, category: 'Food & Dining', description: 'Family Dinner', date: isoOffset(-1) });

    await BillsSubscriptionsRepository.create({ name: 'Electricity Bill (Bijli)', amount: 2380, kind: 'bill', category: 'Utilities', frequency: 'monthly', next_due_date: isoOffset(0), account_id: bank.id, auto_renew: true });
    await BillsSubscriptionsRepository.create({ name: 'Fiber Wi-Fi & Mobile', amount: 999, kind: 'subscription', category: 'Utilities', frequency: 'monthly', next_due_date: isoOffset(3), account_id: bank.id, auto_renew: true });

    await LoanRepository.create({ name: 'Two-Wheeler Loan', lender: 'ICICI Bank', principal: 110000, remaining_balance: 68500, interest_rate: 10.5, tenure_months: 36, emi: 3575, due_day: Math.min(28, today.getDate() + 2) });
    await PlanningRepository.addGoal({ name: 'Emergency Reserve', target_amount: 150000, current_amount: 64000, target_date: isoOffset(180) });
    await PlanningRepository.addGoal({ name: 'New Laptop Fund', target_amount: 75000, current_amount: 28000, target_date: isoOffset(120) });

    FibblApp.toast('Sample records loaded! Try the notification bell above.', 'success');
    await renderDashboard();
  }

  FibblApp.init('dashboard', 'Dashboard', async () => {
    document.getElementById('btnQuickIncome').addEventListener('click', () => openQuickTxnModal('income'));
    document.getElementById('btnQuickExpense').addEventListener('click', () => openQuickTxnModal('expense'));
    document.getElementById('btnOpenDueAlerts').addEventListener('click', () => FibblNotifications.openDrawer());

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        const p = PRESETS[key];
        if (!p) return;
        if (p.type === 'loan') window.location.href = './loans.html';
        else if (p.type === 'bill') openQuickBillModal(p);
        else openQuickTxnModal('expense', p.category, p.title);
      });
    });

    window.addEventListener('fibbl:themechange', renderDashboard);
    window.addEventListener('fibbl:dataupdated', renderDashboard);
    window.addEventListener('resize', renderDashboard);
    await renderDashboard();
  });
})();
