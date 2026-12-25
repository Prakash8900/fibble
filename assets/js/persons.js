(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  async function render() {
    const entries = await PersonLedgerRepository.getAll();
    let toReceive = 0, toPay = 0;
    entries.forEach((e) => {
      const openAmt = Math.max(0, Number(e.amount || 0) - Number(e.settled_amount || 0));
      if (e.type === 'lent') toReceive += openAmt;
      else toPay += openAmt;
    });

    document.getElementById('ledgerToReceive').textContent = fmt(toReceive);
    document.getElementById('ledgerToPay').textContent = fmt(toPay);
    document.getElementById('ledgerNet').textContent = fmt(toReceive - toPay);

    const tbody = document.getElementById('personsTableBody');
    if (entries.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><h3>No person ledger entries yet</h3><p>Track money lent (Lena) and borrowed (Dena) with friends or family.</p></div></td></tr>`;
      return;
    }

    tbody.innerHTML = entries.map((e) => {
      const remaining = Math.max(0, Number(e.amount || 0) - Number(e.settled_amount || 0));
      const isLent = e.type === 'lent';
      return `<tr>
        <td><div class="fw-700">${esc(e.person_name)}</div><div class="item-sub">${esc(e.notes || e.phone || '')}</div></td>
        <td><span class="badge ${isLent ? 'badge-success' : 'badge-danger'}">${isLent ? 'To Receive (Lena)' : 'To Pay (Dena)'}</span></td>
        <td>${StorageService.formatDate(e.date)}</td>
        <td class="fw-700">${fmt(e.amount)}</td>
        <td class="${remaining > 0 ? 'fw-700' : 'text-muted'}">${fmt(remaining)}</td>
        <td class="text-right">
          ${e.status === 'open' ? `<button class="btn btn-success btn-sm" data-settle="${e.id}" data-rem="${remaining}">Settle</button>` : '<span class="badge badge-muted">Settled</span>'}
          <button class="btn btn-ghost btn-sm text-danger" data-del="${e.id}">Delete</button>
        </td>
      </tr>`;
    }).join('');

    tbody.querySelectorAll('[data-settle]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        await PersonLedgerRepository.settle(btn.dataset.settle, Number(btn.dataset.rem));
        FibblApp.toast('Marked as settled', 'success');
        render();
      })
    );
    tbody.querySelectorAll('[data-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await FibblApp.confirmDialog('Delete Entry', 'Remove this person ledger record?', 'Delete', true);
        if (!ok) return;
        await PersonLedgerRepository.delete(btn.dataset.del);
        FibblApp.toast('Entry deleted', 'info');
        render();
      })
    );
  }

  function openEntryModal() {
    FibblApp.openModal(
      'New Person Ledger Entry',
      `<form id="personForm">
        <div class="form-grid">
          <div class="form-group full"><label class="form-label">Person Name</label><input class="form-control" name="person_name" required placeholder="e.g. Rohan Sharma"></div>
          <div class="form-group"><label class="form-label">Type</label><select class="form-control" name="type"><option value="lent">Money Lent (To Receive / Lena)</option><option value="borrowed">Money Borrowed (To Pay / Dena)</option></select></div>
          <div class="form-group"><label class="form-label">Amount</label><input class="form-control" type="number" step="0.01" min="0.01" name="amount" required></div>
          <div class="form-group"><label class="form-label">Date</label><input class="form-control" type="date" name="date" value="${StorageService.todayISO()}" required></div>
          <div class="form-group"><label class="form-label">Phone (optional)</label><input class="form-control" name="phone" placeholder="+91..."></div>
          <div class="form-group full"><label class="form-label">Notes</label><input class="form-control" name="notes" placeholder="Reason or agreement"></div>
        </div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="personForm" class="btn btn-primary">Save Entry</button>`
    );
    document.getElementById('personForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await PersonLedgerRepository.create(Object.fromEntries(fd.entries()));
      FibblApp.closeModal();
      FibblApp.toast('Ledger entry added', 'success');
      render();
    });
  }

  FibblApp.init('persons', 'Persons Ledger', async () => {
    document.getElementById('btnAddPerson').addEventListener('click', openEntryModal);
    await render();
  });
})();
