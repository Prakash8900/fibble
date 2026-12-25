(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);
  const ICONS_LIST = [
    { file: 'bank_building.png', label: 'Bank' },
    { file: 'cash_register.png', label: 'Cash' },
    { file: 'piggy_bank.png', label: 'Savings' },
    { file: 'safe_vault.png', label: 'Vault / FD' },
    { file: 'money_bag.png', label: 'Wallet / UPI' },
    { file: 'gold_pyramid.png', label: 'Gold / Assets' }
  ];

  async function render() {
    const showArchived = document.getElementById('toggleArchived').checked;
    const accounts = await AccountRepository.getAll(showArchived);
    const active = accounts.filter((a) => !a.archived);
    const total = active.reduce((s, a) => s + Number(a.current_balance || 0), 0);

    document.getElementById('accountsTotalBalance').textContent = fmt(total);
    document.getElementById('accountsCount').textContent = `${active.length} active account(s)`;

    const grid = document.getElementById('accountsGrid');
    if (accounts.length === 0) {
      grid.innerHTML = `<div class="card grid-span-2 empty-state"><h3>No accounts yet</h3><p>Add your cash wallet, bank accounts, or savings funds to track balances.</p><button class="btn btn-primary" id="emptyAddBtn">Add First Account</button></div>`;
      const btn = document.getElementById('emptyAddBtn');
      if (btn) btn.addEventListener('click', () => openAccountModal());
      return;
    }

    grid.innerHTML = accounts.map((a) => `
      <div class="card account-card" style="${a.archived ? 'opacity:0.65' : ''}">
        <div class="account-head">
          <img class="account-icon" src="../assets/images/icons/${esc(a.icon || 'bank_building.png')}" alt="">
          <div style="flex:1;min-width:0">
            <div class="item-title">${esc(a.name)}</div>
            <div class="item-sub">${esc(a.type)}${a.institution ? ' • ' + esc(a.institution) : ''}${a.account_number ? ' • •••' + esc(a.account_number.slice(-4)) : ''}</div>
          </div>
          ${a.archived ? '<span class="badge badge-muted">Archived</span>' : '<span class="badge badge-success">Active</span>'}
        </div>
        <div>
          <div class="stat-label">Current Balance</div>
          <div class="stat-value">${fmt(a.current_balance)}</div>
          <div class="stat-meta">Opening: ${fmt(a.opening_balance)}</div>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap">
          <button class="btn btn-secondary btn-sm" data-edit="${a.id}">Edit</button>
          <button class="btn btn-secondary btn-sm" data-archive="${a.id}">${a.archived ? 'Restore' : 'Archive'}</button>
          <button class="btn btn-ghost btn-sm text-danger" data-del="${a.id}">Delete</button>
        </div>
      </div>`).join('');

    grid.querySelectorAll('[data-edit]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const acc = await AccountRepository.getById(btn.dataset.edit);
        openAccountModal(acc);
      })
    );
    grid.querySelectorAll('[data-archive]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        await AccountRepository.toggleArchive(btn.dataset.archive);
        FibblApp.toast('Account status updated', 'success');
        render();
      })
    );
    grid.querySelectorAll('[data-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await FibblApp.confirmDialog('Delete Account', 'Remove this account from local storage? Existing transactions keep their history.', 'Delete', true);
        if (!ok) return;
        await AccountRepository.delete(btn.dataset.del);
        FibblApp.toast('Account deleted', 'info');
        render();
      })
    );
  }

  function openAccountModal(existing) {
    const iconOpts = ICONS_LIST.map((i) => `<option value="${i.file}" ${existing && existing.icon === i.file ? 'selected' : ''}>${i.label}</option>`).join('');
    FibblApp.openModal(
      existing ? 'Edit Account' : 'New Account',
      `<form id="accountForm">
        <div class="form-grid">
          <div class="form-group full">
            <label class="form-label">Account Name</label>
            <input class="form-control" name="name" required value="${esc(existing ? existing.name : '')}" placeholder="e.g. HDFC Savings, Test Cash">
          </div>
          <div class="form-group">
            <label class="form-label">Type</label>
            <select class="form-control" name="type">
              ${['cash', 'bank', 'savings', 'wallet', 'investment', 'gold'].map((t) => `<option value="${t}" ${existing && existing.type === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Icon</label>
            <select class="form-control" name="icon">${iconOpts}</select>
          </div>
          <div class="form-group">
            <label class="form-label">${existing ? 'Current Balance' : 'Opening Balance'}</label>
            <input class="form-control" type="number" step="0.01" name="balance" required value="${existing ? existing.current_balance : '0'}">
          </div>
          <div class="form-group">
            <label class="form-label">Institution (optional)</label>
            <input class="form-control" name="institution" value="${esc(existing ? existing.institution : '')}" placeholder="Bank or Wallet">
          </div>
          <div class="form-group full">
            <label class="form-label">Account Number / Notes</label>
            <input class="form-control" name="notes" value="${esc(existing ? existing.notes : '')}" placeholder="Optional note">
          </div>
        </div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="accountForm" class="btn btn-primary">${existing ? 'Save Changes' : 'Create Account'}</button>`
    );

    document.getElementById('accountForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const bal = Number(fd.get('balance') || 0);
      if (existing) {
        await AccountRepository.update(existing.id, {
          name: fd.get('name'),
          type: fd.get('type'),
          icon: fd.get('icon'),
          current_balance: bal,
          institution: fd.get('institution'),
          notes: fd.get('notes')
        });
        FibblApp.toast('Account updated', 'success');
      } else {
        await AccountRepository.create({
          name: fd.get('name'),
          type: fd.get('type'),
          icon: fd.get('icon'),
          opening_balance: bal,
          current_balance: bal,
          institution: fd.get('institution'),
          notes: fd.get('notes')
        });
        FibblApp.toast('Account created', 'success');
      }
      FibblApp.closeModal();
      render();
    });
  }

  async function openTransferModal() {
    const accounts = await AccountRepository.getAll(false);
    if (accounts.length < 2) {
      FibblApp.toast('Create at least two active accounts to transfer funds.', 'warning');
      return;
    }
    const opts = accounts.map((a) => `<option value="${a.id}">${esc(a.name)} (${fmt(a.current_balance)})</option>`).join('');
    FibblApp.openModal(
      'Transfer Between Accounts',
      `<form id="transferForm">
        <div class="form-group"><label class="form-label">From Account</label><select class="form-control" name="from">${opts}</select></div>
        <div class="form-group"><label class="form-label">To Account</label><select class="form-control" name="to">${opts}</select></div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Amount</label><input class="form-control" type="number" step="0.01" min="0.01" name="amount" required></div>
          <div class="form-group"><label class="form-label">Date</label><input class="form-control" type="date" name="date" value="${StorageService.todayISO()}" required></div>
        </div>
        <div class="form-group"><label class="form-label">Note</label><input class="form-control" name="note" placeholder="Optional description"></div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="transferForm" class="btn btn-primary">Transfer</button>`
    );
    document.getElementById('transferForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await AccountRepository.transfer(fd.get('from'), fd.get('to'), fd.get('amount'), fd.get('note'), fd.get('date'));
        FibblApp.closeModal();
        FibblApp.toast('Transfer completed', 'success');
        render();
      } catch (err) {
        FibblApp.toast(err.message, 'danger');
      }
    });
  }

  FibblApp.init('accounts', 'Accounts', async () => {
    document.getElementById('btnAddAccount').addEventListener('click', () => openAccountModal());
    document.getElementById('btnTransfer').addEventListener('click', openTransferModal);
    document.getElementById('toggleArchived').addEventListener('change', render);
    await render();
  });
})();
