(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  async function render() {
    const cards = await CreditCardRepository.getAll();
    const totalLimit = cards.reduce((s, c) => s + Number(c.credit_limit || 0), 0);
    const totalUsed = cards.reduce((s, c) => s + Number(c.current_balance || 0), 0);
    const util = totalLimit > 0 ? Math.round((totalUsed / totalLimit) * 100) : 0;

    document.getElementById('cardsTotalUsed').textContent = fmt(totalUsed);
    document.getElementById('cardsTotalLimit').textContent = fmt(totalLimit);
    document.getElementById('cardsUtil').textContent = `${util}%`;

    const grid = document.getElementById('cardsGrid');
    if (cards.length === 0) {
      grid.innerHTML = `<div class="card empty-state grid-span-2"><h3>No credit cards tracked</h3><p>Add your cards to monitor statements, limits, and utilization.</p></div>`;
      return;
    }

    grid.innerHTML = cards.map((c) => {
      const pct = c.credit_limit > 0 ? Math.min(100, Math.round((c.current_balance / c.credit_limit) * 100)) : 0;
      const barColor = pct > 75 ? 'var(--danger)' : pct > 40 ? 'var(--warning)' : 'var(--success)';
      return `<div class="card" style="display:flex;flex-direction:column;gap:14px">
        <div class="credit-card-visual" style="background:linear-gradient(135deg, ${esc(c.color || '#1E293B')} 0%, #4F46E5 100%)">
          <div class="flex justify-between items-center">
            <span style="font-weight:700">${esc(c.issuer || 'Credit Card')}</span>
            <span style="opacity:0.85;font-size:0.8rem">Due day ${c.due_day}</span>
          </div>
          <div style="font-size:1.1rem;letter-spacing:0.12em">•••• •••• •••• ${esc(c.last4 || '0000')}</div>
          <div class="flex justify-between items-center">
            <span style="font-weight:600">${esc(c.name)}</span>
            <span style="font-size:0.82rem">Used ${fmt(c.current_balance)}</span>
          </div>
        </div>
        <div>
          <div class="flex justify-between item-sub mb-2"><span>Utilization: ${pct}%</span><span>Limit: ${fmt(c.credit_limit)}</span></div>
          <div class="progress"><div class="progress-bar" style="width:${pct}%;background:${barColor}"></div></div>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-secondary btn-sm" data-charge="${c.id}">Add Purchase</button>
          <button class="btn btn-success btn-sm" data-pay="${c.id}">Record Payment</button>
          <button class="btn btn-ghost btn-sm text-danger" data-del="${c.id}">Delete</button>
        </div>
      </div>`;
    }).join('');

    grid.querySelectorAll('[data-charge]').forEach((btn) =>
      btn.addEventListener('click', () => openChargeModal(btn.dataset.charge))
    );
    grid.querySelectorAll('[data-pay]').forEach((btn) =>
      btn.addEventListener('click', () => openPayModal(btn.dataset.pay))
    );
    grid.querySelectorAll('[data-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await FibblApp.confirmDialog('Delete Card', 'Remove this credit card?', 'Delete', true);
        if (!ok) return;
        await CreditCardRepository.delete(btn.dataset.del);
        FibblApp.toast('Card deleted', 'info');
        render();
      })
    );
  }

  function openCardModal() {
    FibblApp.openModal(
      'Add Credit Card',
      `<form id="cardForm">
        <div class="form-grid">
          <div class="form-group full"><label class="form-label">Card Name</label><input class="form-control" name="name" required placeholder="e.g. HDFC Millennia"></div>
          <div class="form-group"><label class="form-label">Issuer</label><input class="form-control" name="issuer" placeholder="Bank name"></div>
          <div class="form-group"><label class="form-label">Last 4 Digits</label><input class="form-control" name="last4" maxlength="4" placeholder="1234"></div>
          <div class="form-group"><label class="form-label">Credit Limit</label><input class="form-control" type="number" step="0.01" name="credit_limit" required></div>
          <div class="form-group"><label class="form-label">Current Balance</label><input class="form-control" type="number" step="0.01" name="current_balance" value="0"></div>
          <div class="form-group"><label class="form-label">Billing Day</label><input class="form-control" type="number" min="1" max="31" name="billing_day" value="1"></div>
          <div class="form-group"><label class="form-label">Due Day</label><input class="form-control" type="number" min="1" max="31" name="due_day" value="20"></div>
        </div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="cardForm" class="btn btn-primary">Add Card</button>`
    );
    document.getElementById('cardForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await CreditCardRepository.create(Object.fromEntries(fd.entries()));
      FibblApp.closeModal();
      FibblApp.toast('Credit card added', 'success');
      render();
    });
  }

  function openChargeModal(cardId) {
    FibblApp.openModal(
      'Log Card Purchase',
      `<form id="chargeForm">
        <div class="form-group"><label class="form-label">Amount</label><input class="form-control" type="number" step="0.01" min="0.01" name="amount" required></div>
        <div class="form-group"><label class="form-label">Description</label><input class="form-control" name="description" required placeholder="Merchant / purchase"></div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="chargeForm" class="btn btn-primary">Add Purchase</button>`
    );
    document.getElementById('chargeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await CreditCardRepository.addCharge(cardId, fd.get('amount'), fd.get('description'));
      FibblApp.closeModal();
      FibblApp.toast('Purchase recorded', 'success');
      render();
    });
  }

  async function openPayModal(cardId) {
    const accounts = await AccountRepository.getAll(false);
    const opts = `<option value="">Manual (don't deduct account)</option>` + accounts.map((a) => `<option value="${a.id}">${esc(a.name)} (${fmt(a.current_balance)})</option>`).join('');
    FibblApp.openModal(
      'Record Card Payment',
      `<form id="cardPayForm">
        <div class="form-group"><label class="form-label">Amount</label><input class="form-control" type="number" step="0.01" min="0.01" name="amount" required></div>
        <div class="form-group"><label class="form-label">Pay From Account</label><select class="form-control" name="account_id">${opts}</select></div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="cardPayForm" class="btn btn-success">Pay Card</button>`
    );
    document.getElementById('cardPayForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await CreditCardRepository.recordPayment(cardId, fd.get('amount'), fd.get('account_id') || null);
      FibblApp.closeModal();
      FibblApp.toast('Payment recorded', 'success');
      if (window.FibblNotifications) await FibblNotifications.updateBellBadge();
      render();
    });
  }

  FibblApp.init('cards', 'Credit Cards', async () => {
    document.getElementById('btnAddCard').addEventListener('click', openCardModal);
    window.addEventListener('fibbl:dataupdated', render);
    await render();
  });
})();
