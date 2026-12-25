(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  async function runSearch() {
    const q = document.getElementById('globalSearchInput').value.trim().toLowerCase();
    const resEl = document.getElementById('searchResults');
    if (!q) {
      resEl.innerHTML = `<div class="empty-state"><h3>Search your local records</h3><p>Find transactions, accounts, bills, loans, person ledger entries, or reminders.</p></div>`;
      return;
    }

    const [txns, accounts, bills, loans, persons, reminders] = await Promise.all([
      TransactionRepository.getAll({ query: q }),
      AccountRepository.getAll(true),
      BillsSubscriptionsRepository.getAll(),
      LoanRepository.getAll(),
      PersonLedgerRepository.getAll(),
      ReminderRepository.getAll()
    ]);

    const hits = [];
    txns.forEach((t) => hits.push({ section: 'Transaction', title: t.description || t.category, sub: `${t.category} • ${StorageService.formatDate(t.date)}`, right: fmt(t.amount), href: './transactions.html' }));
    accounts.filter((a) => `${a.name} ${a.institution} ${a.type}`.toLowerCase().includes(q)).forEach((a) => hits.push({ section: 'Account', title: a.name, sub: a.type, right: fmt(a.current_balance), href: './accounts.html' }));
    bills.filter((b) => `${b.name} ${b.category}`.toLowerCase().includes(q)).forEach((b) => hits.push({ section: 'Bill', title: b.name, sub: `Due ${StorageService.formatDate(b.next_due_date)}`, right: fmt(b.amount), href: './bills-subscriptions.html' }));
    loans.filter((l) => `${l.name} ${l.lender}`.toLowerCase().includes(q)).forEach((l) => hits.push({ section: 'Loan', title: l.name, sub: l.lender || 'Loan', right: fmt(l.remaining_balance), href: './loans.html' }));
    persons.filter((p) => `${p.person_name} ${p.notes}`.toLowerCase().includes(q)).forEach((p) => hits.push({ section: 'Person', title: p.person_name, sub: p.type, right: fmt(p.amount), href: './persons.html' }));
    reminders.filter((r) => `${r.title} ${r.notes}`.toLowerCase().includes(q)).forEach((r) => hits.push({ section: 'Reminder', title: r.title, sub: StorageService.formatDate(r.due_date), right: r.priority, href: './reminders.html' }));

    document.getElementById('searchCount').textContent = `${hits.length} result(s)`;
    if (hits.length === 0) {
      resEl.innerHTML = `<div class="empty-state"><h3>No matches found</h3><p>Nothing matched "${esc(q)}" in local storage.</p></div>`;
      return;
    }

    resEl.innerHTML = hits.map((h) => `
      <a class="list-item" href="${h.href}">
        <div>
          <div class="flex items-center gap-2">
            <span class="badge badge-primary">${esc(h.section)}</span>
            <span class="item-title">${esc(h.title)}</span>
          </div>
          <div class="item-sub">${esc(h.sub)}</div>
        </div>
        <span class="fw-700">${esc(h.right)}</span>
      </a>`).join('');
  }

  FibblApp.init('search', 'Global Search', async () => {
    const input = document.getElementById('globalSearchInput');
    input.addEventListener('input', runSearch);
    input.focus();
  });
})();
