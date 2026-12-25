(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  async function render() {
    const items = await ReminderRepository.getAll();
    const listEl = document.getElementById('remindersList');
    if (items.length === 0) {
      listEl.innerHTML = `<div class="empty-state"><h3>No reminders set</h3><p>Keep track of due dates, renewals, insurance premiums, and tax deadlines.</p></div>`;
      return;
    }

    const today = StorageService.todayISO();
    listEl.innerHTML = items.map((r) => {
      const overdue = !r.completed && r.due_date && r.due_date < today;
      const badgeCls = r.priority === 'high' ? 'badge-danger' : r.priority === 'low' ? 'badge-muted' : 'badge-warning';
      return `<div class="list-item" style="${r.completed ? 'opacity:0.55' : ''}">
        <div class="list-item-main">
          <input type="checkbox" ${r.completed ? 'checked' : ''} data-toggle="${r.id}" style="width:18px;height:18px;cursor:pointer">
          <div style="min-width:0">
            <div class="item-title" style="${r.completed ? 'text-decoration:line-through' : ''}">${esc(r.title)}</div>
            <div class="item-sub ${overdue ? 'text-danger fw-700' : ''}">Due ${StorageService.formatDate(r.due_date)}${overdue ? ' • Overdue' : ''} • ${esc(r.recurrence)}${r.notes ? ' • ' + esc(r.notes) : ''}</div>
          </div>
        </div>
        <div class="flex items-center gap-2">
          ${r.amount ? `<span class="fw-700">${fmt(r.amount)}</span>` : ''}
          <span class="badge ${badgeCls}">${esc(r.priority)}</span>
          <button class="btn btn-ghost btn-sm text-danger" data-del="${r.id}">×</button>
        </div>
      </div>`;
    }).join('');

    listEl.querySelectorAll('[data-toggle]').forEach((cb) =>
      cb.addEventListener('change', async () => {
        await ReminderRepository.toggleComplete(cb.dataset.toggle);
        render();
      })
    );
    listEl.querySelectorAll('[data-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        await ReminderRepository.delete(btn.dataset.del);
        FibblApp.toast('Reminder deleted', 'info');
        render();
      })
    );
  }

  function openModal() {
    FibblApp.openModal(
      'New Reminder',
      `<form id="reminderForm">
        <div class="form-grid">
          <div class="form-group full"><label class="form-label">Title</label><input class="form-control" name="title" required placeholder="e.g. Health Insurance Renewal"></div>
          <div class="form-group"><label class="form-label">Due Date</label><input class="form-control" type="date" name="due_date" value="${StorageService.todayISO()}" required></div>
          <div class="form-group"><label class="form-label">Amount (optional)</label><input class="form-control" type="number" step="0.01" name="amount" value="0"></div>
          <div class="form-group"><label class="form-label">Recurrence</label><select class="form-control" name="recurrence"><option value="once">Once</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></div>
          <div class="form-group"><label class="form-label">Priority</label><select class="form-control" name="priority"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select></div>
          <div class="form-group full"><label class="form-label">Notes</label><input class="form-control" name="notes" placeholder="Optional details"></div>
        </div>
      </form>`,
      `<button type="button" class="btn btn-secondary" onclick="FibblApp.closeModal()">Cancel</button>
       <button type="submit" form="reminderForm" class="btn btn-primary">Add Reminder</button>`
    );
    document.getElementById('reminderForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await ReminderRepository.create(Object.fromEntries(fd.entries()));
      FibblApp.closeModal();
      FibblApp.toast('Reminder added with due alert!', 'success');
      if (window.FibblNotifications) await FibblNotifications.updateBellBadge();
      render();
    });
  }

  FibblApp.init('reminders', 'Reminders', async () => {
    document.getElementById('btnAddReminder').addEventListener('click', openModal);
    window.addEventListener('fibbl:dataupdated', render);
    await render();
  });
})();
