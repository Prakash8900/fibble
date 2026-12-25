(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);
  const esc = (s) => StorageService.escapeHtml(s);

  async function render() {
    const month = document.getElementById('reportMonth').value;
    const txns = await TransactionRepository.getAll(month ? { month } : {});
    let income = 0, expense = 0;
    const byCat = {};
    txns.forEach((t) => {
      const amt = Number(t.amount || 0);
      if (t.type === 'income') income += amt;
      else if (t.type === 'expense') {
        expense += amt;
        byCat[t.category] = (byCat[t.category] || 0) + amt;
      }
    });

    const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;
    document.getElementById('repIncome').textContent = fmt(income);
    document.getElementById('repExpense').textContent = fmt(expense);
    document.getElementById('repNet').textContent = fmt(income - expense);
    document.getElementById('repRate').textContent = `${savingsRate}%`;

    const entries = Object.entries(byCat)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    FibblCharts.donutChart(document.getElementById('repCategoryChart'), entries);

    // Monthly breakdown bar chart (last 6 months overall)
    const allTxns = await TransactionRepository.getAll();
    const labels = [], incArr = [], expArr = [];
    const now = new Date();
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
      incArr.push(inc);
      expArr.push(exp);
    }
    FibblCharts.barChart(document.getElementById('repTrendChart'), labels, incArr, expArr);

    const tbody = document.getElementById('repCategoryTable');
    if (entries.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" class="text-muted">No expenses for selected period.</td></tr>`;
    } else {
      tbody.innerHTML = entries.map((e) => {
        const pct = expense > 0 ? Math.round((e.value / expense) * 100) : 0;
        return `<tr><td class="fw-700">${esc(e.label)}</td><td>${pct}%</td><td class="text-right fw-700">${fmt(e.value)}</td></tr>`;
      }).join('');
    }
  }

  async function exportReportCsv() {
    const month = document.getElementById('reportMonth').value;
    const txns = await TransactionRepository.getAll(month ? { month } : {});
    const lines = ['Date,Type,Category,Description,Amount'];
    txns.forEach((t) => {
      lines.push([t.date, t.type, t.category, t.description, t.amount].map(StorageService.csvEscape).join(','));
    });
    StorageService.downloadFile(`Fibbl_Report_${month || 'all'}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
    FibblApp.toast('Report CSV downloaded', 'success');
  }

  FibblApp.init('reports', 'Reports & Analytics', async () => {
    document.getElementById('reportMonth').value = StorageService.currentMonthISO();
    document.getElementById('reportMonth').addEventListener('change', render);
    document.getElementById('btnShowAll').addEventListener('click', () => {
      document.getElementById('reportMonth').value = '';
      render();
    });
    document.getElementById('btnExportReportCsv').addEventListener('click', exportReportCsv);
    document.getElementById('btnPrintReport').addEventListener('click', () => window.print());
    window.addEventListener('fibbl:themechange', render);
    window.addEventListener('resize', render);
    await render();
  });
})();
