(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  async function render() {
    const loans = await LoanRepository.getAll();
    const active = loans.filter((l) => l.status === 'active');
    const totalRemaining = active.reduce((s, l) => s + Number(l.remaining_balance || 0), 0);
    const totalEmi = active.reduce((s, l) => s + Number(l.emi || 0), 0);

    document.getElementById('loansRemaining').textContent = fmt(totalRemaining);
    document.getElementById('loansMonthlyEmi').textContent = fmt(totalEmi);
    document.getElementById('loansActiveCount').textContent = String(active.length);

    const grid = document.getElementById('loansGrid');
    if (loans.length === 0) {
      grid.innerHTML = `<div class="card empty-state grid-span-2"><h3>No loans tracked</h3><p>Add home, auto, education, or personal loans to monitor EMIs and payoff progress.</p></div>`;
      return;
    }

    grid.innerHTML = loans.map((l) => {
      const paid = Math.max(0, Number(l.principal || 0) - Number(l.remaining_balance || 0));
      const pct = l.principal > 0 ? Math.min(100, Math.round((paid / l.principal) * 100)) : 0;
      return `<div class="card">
        <div class="flex justify-between items-center mb-2">
          <div>
            <div class="card-title">${esc(l.name)}</div>
            <div class="item-sub">${esc(l.lender || 'Lender')} • ${l.interest_rate}% p.a. • ${l.tenure_months} mo</div>
          </div>
          <span class="badge ${l.status === 'active' ? 'badge-warning' : 'badge-success'}">${esc(l.status)}</span>
        </div>
        <div class="grid grid-2 mb-3">
          <div><div class="item-sub">Remaining</div><div class="fw-700" style="font-size:1.15rem">${fmt(l.remaining_balance)}</div></div>
          <div><div class="item-sub">Monthly EMI</div><div class="fw-700" style="font-size:1.15rem">${fmt(l.emi)}</div></div>
        </div>
        <div class="flex justify-between item-sub mb-2"><span>Paid: ${fmt(paid)} (${pct}%)</span><span>Principal: ${fmt(l.principal)}</span></div>
        <div class="progress mb-3"><div class="progress-bar" style="width:${pct}%;background:var(--success)"></div></div>
        <div class="flex gap-2">
          ${l.status === 'active' ? `<button class="btn btn-success btn-sm" data-pay="${l.id}">Log EMI</button>` : ''}
          <button class="btn btn-ghost btn-sm text-danger" data-del="${l.id}">Delete</button>
        </div>
      </div>`;
    }).join('');

    grid.querySelectorAll('[data-pay]').forEach((btn) =>
      btn.addEventListener('click', () => openPayModal(btn.dataset.pay))
    );
    grid.querySelectorAll('[data-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const ok = await FibblApp.confirmDialog('Delete Loan', 'Remove this loan record?', 'Delete', true);
        if (!ok) return;
        await LoanRepository.delete(btn.dataset.del);
        FibblApp.toast('Loan deleted', 'info');
        render();
      })
    );
  }

  function openLoanModal() {
    FibblApp.openModal(
      'Add Loan / EMI',
      `<form id="loanForm">
        <div class="form-grid">
          <div class="form-group full"><label class="form-label">Loan Name</label><input class="form-control" name="name" required placeholder="e.g. Home Loan, Car EMI"></div>
          <div class="form-group"><label class="form-label">Lender</label><input class="form-control" name="lender" placeholder="Bank / NBFC"></div>
          <div class="form-group"><label class="form-label">Principal Amount</label><input class="form-control" type="number" step="0.01" name="principal" required></div>
          <div class="form-group"><label class="form-label">Interest Rate (% p.a.)</label><input class="form-control" type="number" step="0.01" name="interest_rate" value="9.5" required></div>
          <div class="form-group"><label class="form-label">Tenure (Months)</label><input class="form-control" type="number" min="1" name="tenure_months" value="60" required></div>
          <div class="form-group"><label class="form-label">EMI Override (optional)</label><input class="form-control" type="number" step="0.01" name="emi" placeholder="Auto-calculated"></div>
          <div class="form-group"><label class="form-label">Due Day of Month</label><input class="form-control" type="number" min="1" max="31" name="due_day" value="5"></div>
        </div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="loanForm" class="btn btn-primary">Save Loan</button>`
    );
    document.getElementById('loanForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await LoanRepository.create(Object.fromEntries(fd.entries()));
      FibblApp.closeModal();
      FibblApp.toast('Loan added with monthly EMI reminder!', 'success');
      if (window.FibblNotifications) await FibblNotifications.updateBellBadge();
      render();
    });
  }

  async function openPayModal(loanId) {
    const accounts = await AccountRepository.getAll(false);
    const loans = await LoanRepository.getAll();
    const loan = loans.find((l) => String(l.id) === String(loanId));
    const opts = `<option value="">Manual (don't deduct account)</option>` + accounts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
    FibblApp.openModal(
      `Log EMI Payment — ${loan ? loan.name : ''}`,
      `<form id="loanPayForm">
        <div class="form-group"><label class="form-label">Amount</label><input class="form-control num" type="number" step="0.01" name="amount" required value="${loan ? loan.emi : ''}"></div>
        <div class="form-group"><label class="form-label">Pay From Account</label><select class="form-control" name="account_id">${opts}</select></div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="loanPayForm" class="btn btn-success">Record Payment</button>`
    );
    document.getElementById('loanPayForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await LoanRepository.logPayment(loanId, fd.get('amount'), fd.get('account_id') || null);
      FibblApp.closeModal();
      FibblApp.toast('EMI payment recorded', 'success');
      if (window.FibblNotifications) await FibblNotifications.updateBellBadge();
      render();
    });
  }

  FibblApp.init('loans', 'Loans & EMIs', async () => {
    document.getElementById('btnAddLoan').addEventListener('click', openLoanModal);
    window.addEventListener('fibbl:dataupdated', render);
    await render();
  });
})();
