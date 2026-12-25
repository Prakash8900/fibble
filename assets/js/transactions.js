(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  async function populateFilters() {
    const [accounts, categories] = await Promise.all([
      AccountRepository.getAll(true),
      CategoryRepository.getAll()
    ]);
    const accFilter = document.getElementById('filterAccount');
    accFilter.innerHTML = `<option value="all">All Accounts</option>` + accounts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    const catFilter = document.getElementById('filterCategory');
    catFilter.innerHTML = `<option value="all">All Categories</option>` + categories.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');
  }

  async function render() {
    const filters = {
      type: document.getElementById('filterType').value,
      account_id: document.getElementById('filterAccount').value,
      category: document.getElementById('filterCategory').value,
      month: document.getElementById('filterMonth').value,
      query: document.getElementById('filterQuery').value.trim()
    };
    const [txns, accounts] = await Promise.all([
      TransactionRepository.getAll(filters),
      AccountRepository.getAll(true)
    ]);
    const accMap = new Map(accounts.map((a) => [a.id, a.name]));

    let inc = 0, exp = 0;
    txns.forEach((t) => {
      if (t.type === 'income') inc += Number(t.amount || 0);
      if (t.type === 'expense') exp += Number(t.amount || 0);
    });
    document.getElementById('txnIncomeTotal').textContent = fmt(inc);
    document.getElementById('txnExpenseTotal').textContent = fmt(exp);
    document.getElementById('txnNetTotal').textContent = fmt(inc - exp);

    const container = document.getElementById('transactionsTimeline');
    if (txns.length === 0) {
      container.innerHTML = `<div class="empty-state"><h3>No transactions found</h3><p>Try clearing filters or record a new transaction.</p><button class="btn btn-primary btn-sm" id="emptyTxnBtn">Add Transaction</button></div>`;
      const btn = document.getElementById('emptyTxnBtn');
      if (btn) btn.addEventListener('click', () => openTxnModal());
      return;
    }

    const groups = TransactionRepository.groupByDate(txns);
    container.innerHTML = groups.map(([date, list]) => {
      const rows = list.map((t) => {
        const isInc = t.type === 'income';
        const isTrf = t.type === 'transfer';
        const cls = isInc ? 'text-success' : isTrf ? 'text-primary' : 'text-danger';
        const bg = isInc ? 'var(--success-soft)' : isTrf ? 'var(--primary-soft)' : 'var(--danger-soft)';
        const sign = isInc ? '+' : isTrf ? '⇄ ' : '-';
        const accLabel = isTrf
          ? `${accMap.get(t.account_id) || '?'} → ${accMap.get(t.to_account_id) || '?'}`
          : (accMap.get(t.account_id) || 'No account');
        return `<div class="list-item">
          <div class="list-item-main">
            <div class="item-dot ${cls}" style="background:${bg}">${isInc ? '↓' : isTrf ? '⇄' : '↑'}</div>
            <div style="min-width:0">
              <div class="item-title">${esc(t.description || t.category)}</div>
              <div class="item-sub">${esc(t.category)} • ${esc(accLabel)}${t.payment_method ? ' • ' + esc(t.payment_method) : ''}</div>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="fw-700 ${cls}">${sign}${fmt(t.amount)}</span>
            <button class="btn btn-ghost btn-sm" data-edit="${t.id}">Edit</button>
            <button class="btn btn-ghost btn-sm text-danger" data-del="${t.id}">×</button>
          </div>
        </div>`;
      }).join('');
      return `<div class="timeline-date">${StorageService.formatDate(date)}</div>${rows}`;
    }).join('');

    container.querySelectorAll('[data-edit]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const txn = await TransactionRepository.getById(btn.dataset.edit);
        openTxnModal(txn);
      })
    );
    container.querySelectorAll('[data-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await FibblApp.confirmDialog('Delete Transaction', 'Deleting this transaction will reverse its effect on the linked account balance.', 'Delete', true);
        if (!ok) return;
        await TransactionRepository.delete(btn.dataset.del);
        FibblApp.toast('Transaction deleted', 'info');
        render();
      })
    );
  }

  async function openTxnModal(existing) {
    const [accounts, categories] = await Promise.all([
      AccountRepository.getAll(false),
      CategoryRepository.getAll()
    ]);
    const accOpts = accounts.length
      ? accounts.map((a) => `<option value="${a.id}" ${existing && Number(existing.account_id) === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')
      : `<option value="">No account</option>`;
    const toOpts = accounts.map((a) => `<option value="${a.id}" ${existing && Number(existing.to_account_id) === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
    const catOpts = categories.map((c) => `<option value="${esc(c.name)}" ${existing && existing.category === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

    FibblApp.openModal(
      existing ? 'Edit Transaction' : 'Add Transaction',
      `<form id="txnForm">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Type</label>
            <select class="form-control" name="type" id="txnTypeSelect">
              <option value="expense" ${!existing || existing.type === 'expense' ? 'selected' : ''}>Expense</option>
              <option value="income" ${existing && existing.type === 'income' ? 'selected' : ''}>Income</option>
              <option value="transfer" ${existing && existing.type === 'transfer' ? 'selected' : ''}>Transfer</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Amount</label>
            <input class="form-control" type="number" step="0.01" min="0.01" name="amount" required value="${existing ? existing.amount : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">Account</label>
            <select class="form-control" name="account_id">${accOpts}</select>
          </div>
          <div class="form-group ${existing && existing.type === 'transfer' ? '' : 'hidden'}" id="toAccountGroup">
            <label class="form-label">To Account</label>
            <select class="form-control" name="to_account_id">${toOpts}</select>
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select class="form-control" name="category">${catOpts}<option value="Transfer" ${existing && existing.category === 'Transfer' ? 'selected' : ''}>Transfer</option></select>
          </div>
          <div class="form-group">
            <label class="form-label">Date</label>
            <input class="form-control" type="date" name="date" required value="${existing ? existing.date : StorageService.todayISO()}">
          </div>
          <div class="form-group">
            <label class="form-label">Payment Method</label>
            <input class="form-control" name="payment_method" value="${esc(existing ? existing.payment_method : 'UPI / Bank')}">
          </div>
          <div class="form-group full">
            <label class="form-label">Description</label>
            <input class="form-control" name="description" value="${esc(existing ? existing.description : '')}" placeholder="e.g. Monthly Salary, Grocery Run">
          </div>
          <div class="form-group full">
            <label class="form-label">Notes</label>
            <input class="form-control" name="notes" value="${esc(existing ? existing.notes : '')}" placeholder="Optional details">
          </div>
        </div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="txnForm" class="btn btn-primary">${existing ? 'Update' : 'Save'}</button>`
    );

    const typeSel = document.getElementById('txnTypeSelect');
    const toGrp = document.getElementById('toAccountGroup');
    typeSel.addEventListener('change', () => {
      toGrp.classList.toggle('hidden', typeSel.value !== 'transfer');
    });

    document.getElementById('txnForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        type: fd.get('type'),
        amount: Number(fd.get('amount')),
        account_id: fd.get('account_id') || null,
        to_account_id: fd.get('type') === 'transfer' ? (fd.get('to_account_id') || null) : null,
        category: fd.get('category'),
        date: fd.get('date'),
        payment_method: fd.get('payment_method'),
        description: fd.get('description'),
        notes: fd.get('notes')
      };
      if (existing) {
        await TransactionRepository.update(existing.id, payload);
        FibblApp.toast('Transaction updated', 'success');
      } else {
        await TransactionRepository.create(payload);
        FibblApp.toast('Transaction added', 'success');
      }
      FibblApp.closeModal();
      render();
    });
  }

  async function exportCSV() {
    const txns = await TransactionRepository.getAll();
    const header = ['ID', 'Date', 'Type', 'Amount', 'Category', 'Description', 'Payment Method', 'Notes'];
    const lines = [header.join(',')];
    txns.forEach((t) => {
      lines.push([t.id, t.date, t.type, t.amount, t.category, t.description, t.payment_method, t.notes].map(StorageService.csvEscape).join(','));
    });
    StorageService.downloadFile(`Fibbl_Transactions_${StorageService.todayISO()}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
    FibblApp.toast('CSV exported', 'success');
  }

  FibblApp.init('transactions', 'Transactions', async () => {
    await populateFilters();
    ['filterType', 'filterAccount', 'filterCategory', 'filterMonth'].forEach((id) =>
      document.getElementById(id).addEventListener('change', render)
    );
    document.getElementById('filterQuery').addEventListener('input', render);
    document.getElementById('btnAddTxn').addEventListener('click', () => openTxnModal());
    document.getElementById('btnExportCsv').addEventListener('click', exportCSV);
    await render();
    if (new URLSearchParams(window.location.search).get('action') === 'add') {
      openTxnModal();
    }
  });
})();
