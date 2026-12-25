(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  async function renderAll() {
    const month = StorageService.currentMonthISO();
    const [budgets, summary, goals, wishlist, shopping, ef, challenge] = await Promise.all([
      PlanningRepository.getBudgets(),
      TransactionRepository.getSummary(month),
      PlanningRepository.getGoals(),
      PlanningRepository.getWishlist(),
      PlanningRepository.getShoppingList(),
      PlanningRepository.getEmergencyFund(),
      PlanningRepository.getNoSpendChallenge()
    ]);

    // Budgets
    const bEl = document.getElementById('budgetsList');
    if (budgets.length === 0) {
      bEl.innerHTML = `<p class="text-muted">No monthly category budgets yet.</p>`;
    } else {
      bEl.innerHTML = budgets.map((b) => {
        const spent = Number(summary.byCategory[b.category] || 0);
        const pct = b.limit > 0 ? Math.min(100, Math.round((spent / b.limit) * 100)) : 0;
        const color = pct >= 100 ? 'var(--danger)' : pct >= 75 ? 'var(--warning)' : 'var(--primary)';
        return `<div class="mb-3">
          <div class="flex justify-between items-center mb-2">
            <span class="fw-700">${esc(b.category)}</span>
            <span class="item-sub">${fmt(spent)} / ${fmt(b.limit)} (${pct}%) <button class="btn btn-ghost btn-sm text-danger" data-del-budget="${b.id}">×</button></span>
          </div>
          <div class="progress"><div class="progress-bar" style="width:${pct}%;background:${color}"></div></div>
        </div>`;
      }).join('');
      bEl.querySelectorAll('[data-del-budget]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          await PlanningRepository.deleteBudget(btn.dataset.delBudget);
          renderAll();
        })
      );
    }

    // Goals
    const gEl = document.getElementById('goalsList');
    if (goals.length === 0) {
      gEl.innerHTML = `<p class="text-muted">No financial goals added yet.</p>`;
    } else {
      gEl.innerHTML = goals.map((g) => {
        const pct = g.target_amount > 0 ? Math.min(100, Math.round((g.current_amount / g.target_amount) * 100)) : 0;
        return `<div class="mb-3" style="padding-bottom:12px;border-bottom:1px solid var(--border)">
          <div class="flex justify-between items-center mb-2">
            <div><div class="fw-700">${esc(g.name)}</div><div class="item-sub">${g.target_date ? 'Target: ' + StorageService.formatDate(g.target_date) : 'No target date'}</div></div>
            <div class="flex gap-2">
              <button class="btn btn-secondary btn-sm" data-add-goal="${g.id}">+ ₹1,000</button>
              <button class="btn btn-ghost btn-sm text-danger" data-del-goal="${g.id}">×</button>
            </div>
          </div>
          <div class="item-sub mb-2">${fmt(g.current_amount)} / ${fmt(g.target_amount)} (${pct}%)</div>
          <div class="progress"><div class="progress-bar" style="width:${pct}%;background:var(--success)"></div></div>
        </div>`;
      }).join('');
      gEl.querySelectorAll('[data-add-goal]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          await PlanningRepository.updateGoalProgress(btn.dataset.addGoal, 1000);
          FibblApp.toast('Added to goal progress', 'success');
          renderAll();
        })
      );
      gEl.querySelectorAll('[data-del-goal]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          await PlanningRepository.deleteGoal(btn.dataset.delGoal);
          renderAll();
        })
      );
    }

    // Emergency fund
    const target = Number(ef.monthly_expenses || 0) * Number(ef.target_months || 6);
    const efPct = target > 0 ? Math.min(100, Math.round((Number(ef.current_saved || 0) / target) * 100)) : 0;
    document.getElementById('efMonthly').value = ef.monthly_expenses || '';
    document.getElementById('efMonths').value = ef.target_months || 6;
    document.getElementById('efSaved').value = ef.current_saved || '';
    document.getElementById('efTargetLabel').textContent = `Target: ${fmt(target)} (${efPct}% funded)`;
    document.getElementById('efProgressBar').style.width = `${efPct}%`;

    // No-spend streak
    document.getElementById('noSpendStreak').textContent = `${challenge.streak || 0} day streak`;
    document.getElementById('noSpendBest').textContent = `Best: ${challenge.best_streak || 0} days`;

    // Wishlist
    const wEl = document.getElementById('wishlistItems');
    wEl.innerHTML = wishlist.length === 0
      ? `<p class="text-muted">Wishlist is empty.</p>`
      : wishlist.map((w) => `<div class="list-item">
          <div class="list-item-main">
            <input type="checkbox" ${w.purchased ? 'checked' : ''} data-tw="${w.id}">
            <span style="${w.purchased ? 'text-decoration:line-through;opacity:0.6' : ''}">${esc(w.name)}</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="item-sub">${fmt(w.estimated_cost)}</span>
            <button class="btn btn-ghost btn-sm text-danger" data-dw="${w.id}">×</button>
          </div>
        </div>`).join('');
    wEl.querySelectorAll('[data-tw]').forEach((cb) => cb.addEventListener('change', async () => { await PlanningRepository.toggleWishlist(cb.dataset.tw); renderAll(); }));
    wEl.querySelectorAll('[data-dw]').forEach((b) => b.addEventListener('click', async () => { await PlanningRepository.deleteWishlist(b.dataset.dw); renderAll(); }));

    // Shopping list
    const sEl = document.getElementById('shoppingItems');
    sEl.innerHTML = shopping.length === 0
      ? `<p class="text-muted">Shopping list is empty.</p>`
      : shopping.map((s) => `<div class="list-item">
          <div class="list-item-main">
            <input type="checkbox" ${s.checked ? 'checked' : ''} data-ts="${s.id}">
            <span style="${s.checked ? 'text-decoration:line-through;opacity:0.6' : ''}">${esc(s.name)}</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="item-sub">${s.estimated_cost ? fmt(s.estimated_cost) : ''}</span>
            <button class="btn btn-ghost btn-sm text-danger" data-ds="${s.id}">×</button>
          </div>
        </div>`).join('');
    sEl.querySelectorAll('[data-ts]').forEach((cb) => cb.addEventListener('change', async () => { await PlanningRepository.toggleShoppingItem(cb.dataset.ts); renderAll(); }));
    sEl.querySelectorAll('[data-ds]').forEach((b) => b.addEventListener('click', async () => { await PlanningRepository.deleteShoppingItem(b.dataset.ds); renderAll(); }));
  }

  FibblApp.init('planning', 'Planning & Goals', async () => {
    const cats = await CategoryRepository.getAll('expense');
    const sel = document.getElementById('budgetCategorySelect');
    sel.innerHTML = cats.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');

    document.getElementById('budgetForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await PlanningRepository.saveBudget({ category: fd.get('category'), limit: fd.get('limit') });
      e.target.reset();
      FibblApp.toast('Budget saved', 'success');
      renderAll();
    });

    document.getElementById('goalForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await PlanningRepository.addGoal({ name: fd.get('name'), target_amount: fd.get('target_amount'), current_amount: fd.get('current_amount') || 0, target_date: fd.get('target_date') });
      e.target.reset();
      FibblApp.toast('Goal created', 'success');
      renderAll();
    });

    document.getElementById('efForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await PlanningRepository.saveEmergencyFund({
        monthly_expenses: document.getElementById('efMonthly').value,
        target_months: document.getElementById('efMonths').value,
        current_saved: document.getElementById('efSaved').value
      });
      FibblApp.toast('Emergency fund updated', 'success');
      renderAll();
    });

    document.getElementById('btnCheckInNoSpend').addEventListener('click', async () => {
      await PlanningRepository.checkInNoSpend();
      FibblApp.toast('No-spend day logged!', 'success');
      renderAll();
    });

    document.getElementById('wishlistForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await PlanningRepository.addWishlist({ name: fd.get('name'), estimated_cost: fd.get('estimated_cost') });
      e.target.reset();
      renderAll();
    });

    document.getElementById('shoppingForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await PlanningRepository.addShoppingItem({ name: fd.get('name'), estimated_cost: fd.get('estimated_cost') });
      e.target.reset();
      renderAll();
    });

    await renderAll();
  });
})();
