(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  async function render() {
    const bills = await BillsSubscriptionsRepository.getAll();
    const active = bills.filter((b) => b.status === 'active');
    const monthlyTotal = active.reduce((s, b) => {
      const amt = Number(b.amount || 0);
      if (b.frequency === 'yearly') return s + amt / 12;
      if (b.frequency === 'quarterly') return s + amt / 3;
      if (b.frequency === 'weekly') return s + amt * 4.33;
      return s + amt;
    }, 0);

    document.getElementById('billsMonthly').textContent = fmt(monthlyTotal);
    document.getElementById('billsCount').textContent = String(active.length);

    const tbody = document.getElementById('billsTableBody');
    if (bills.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><h3>No recurring bills or subscriptions</h3><p>Track rent, internet, streaming, and utility due dates.</p></div></td></tr>`;
      return;
    }

    const today = StorageService.todayISO();
    tbody.innerHTML = bills.map((b) => {
      const overdue = b.status === 'active' && b.next_due_date && b.next_due_date < today;
      return `<tr>
        <td><div class="fw-700">${esc(b.name)}</div><div class="item-sub">${esc(b.kind)} • ${esc(b.category)}</div></td>
        <td><span class="badge badge-info">${esc(b.frequency)}</span></td>
        <td class="${overdue ? 'text-danger fw-700' : ''}">${StorageService.formatDate(b.next_due_date)}${overdue ? ' (Overdue)' : ''}</td>
        <td class="fw-700">${fmt(b.amount)}</td>
        <td><span class="badge ${b.status === 'active' ? 'badge-success' : 'badge-muted'}">${esc(b.status)}</span></td>
        <td class="text-right">
          ${b.status === 'active' ? `<button class="btn btn-success btn-sm" data-pay="${b.id}">Mark Paid</button>` : ''}
          <button class="btn btn-ghost btn-sm text-danger" data-del="${b.id}">Delete</button>
        </td>
      </tr>`;
    }).join('');

    tbody.querySelectorAll('[data-pay]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        await BillsSubscriptionsRepository.markPaid(btn.dataset.pay);
        FibblApp.toast('Marked as paid and logged to transactions', 'success');
        if (window.FibblNotifications) await FibblNotifications.updateBellBadge();
        render();
      })
    );
    tbody.querySelectorAll('[data-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await FibblApp.confirmDialog('Delete Bill', 'Remove this recurring bill or subscription?', 'Delete', true);
        if (!ok) return;
        await BillsSubscriptionsRepository.delete(btn.dataset.del);
        FibblApp.toast('Removed', 'info');
        if (window.FibblNotifications) await FibblNotifications.updateBellBadge();
        render();
      })
    );
  }

  async function openBillModal(presetName = '', presetCategory = 'Bills & Subscriptions') {
    const accounts = await AccountRepository.getAll(false);
    const accOpts = `<option value="">No linked account</option>` + accounts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    FibblApp.openModal(
      presetName ? `Add ${presetName}` : 'Add Bill or Subscription',
      `<form id="billForm">
        <div class="form-grid">
          <div class="form-group full"><label class="form-label">Name</label><input class="form-control" name="name" required value="${esc(presetName)}" placeholder="e.g. Electricity Bill (Bijli), Netflix"></div>
          <div class="form-group"><label class="form-label">Amount</label><input class="form-control num" type="number" step="0.01" min="0.01" name="amount" required></div>
          <div class="form-group"><label class="form-label">Type</label><select class="form-control" name="kind"><option value="bill">Bill</option><option value="subscription">Subscription</option></select></div>
          <div class="form-group"><label class="form-label">Frequency</label><select class="form-control" name="frequency"><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="quarterly">Quarterly</option><option value="weekly">Weekly</option></select></div>
          <div class="form-group"><label class="form-label">Next Due Date</label><input class="form-control" type="date" name="next_due_date" value="${StorageService.todayISO()}" required></div>
          <div class="form-group full"><label class="form-label">Pay From Account</label><select class="form-control" name="account_id">${accOpts}</select></div>
          <div class="form-group full"><label class="flex items-center gap-2" style="cursor:pointer"><input type="checkbox" name="auto_renew" checked> Auto-advance due date when marked paid</label></div>
        </div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="billForm" class="btn btn-primary">Save</button>`
    );
    document.getElementById('billForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await BillsSubscriptionsRepository.create({
        name: fd.get('name'),
        amount: fd.get('amount'),
        kind: fd.get('kind'),
        category: presetCategory,
        frequency: fd.get('frequency'),
        next_due_date: fd.get('next_due_date'),
        account_id: fd.get('account_id') || null,
        auto_renew: fd.get('auto_renew') === 'on'
      });
      FibblApp.closeModal();
      FibblApp.toast('Bill scheduled with due-date alert!', 'success');
      if (window.FibblNotifications) await FibblNotifications.updateBellBadge();
      render();
    });
  }

  FibblApp.init('bills', 'Bills & Subscriptions', async () => {
    document.getElementById('btnAddBill').addEventListener('click', () => openBillModal());
    document.querySelectorAll('[data-bill-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [name, cat] = btn.dataset.billPreset.split('|');
        openBillModal(name, cat);
      });
    });
    window.addEventListener('fibbl:dataupdated', render);
    await render();
  });
})();
