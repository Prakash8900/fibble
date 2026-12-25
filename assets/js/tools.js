(function () {
  'use strict';

  const fmt = (n) => StorageService.formatCurrency(n);

  function calcEMI() {
    const P = Number(document.getElementById('emiPrincipal').value) || 0;
    const rate = Number(document.getElementById('emiRate').value) || 0;
    const months = Math.max(1, Number(document.getElementById('emiMonths').value) || 1);
    const emi = LoanRepository.calculateEMI(P, rate, months);
    const total = emi * months;
    const interest = Math.max(0, total - P);
    document.getElementById('emiOut').textContent = fmt(emi);
    document.getElementById('emiInterestOut').textContent = fmt(interest);
    document.getElementById('emiTotalOut').textContent = fmt(total);
  }

  function calcSIP() {
    const monthly = Number(document.getElementById('sipMonthly').value) || 0;
    const rate = (Number(document.getElementById('sipRate').value) || 0) / 12 / 100;
    const years = Math.max(1, Number(document.getElementById('sipYears').value) || 1);
    const n = years * 12;
    const future = rate === 0 ? monthly * n : monthly * ((Math.pow(1 + rate, n) - 1) / rate) * (1 + rate);
    const invested = monthly * n;
    document.getElementById('sipInvestedOut').textContent = fmt(invested);
    document.getElementById('sipGainOut').textContent = fmt(Math.max(0, future - invested));
    document.getElementById('sipTotalOut').textContent = fmt(future);
  }

  function calcSplit() {
    const inc = Number(document.getElementById('splitIncome').value) || 0;
    document.getElementById('splitNeeds').textContent = fmt(inc * 0.5);
    document.getElementById('splitWants').textContent = fmt(inc * 0.3);
    document.getElementById('splitSavings').textContent = fmt(inc * 0.2);
  }

  function calcCompound() {
    const P = Number(document.getElementById('ciPrincipal').value) || 0;
    const r = (Number(document.getElementById('ciRate').value) || 0) / 100;
    const t = Number(document.getElementById('ciYears').value) || 0;
    const total = P * Math.pow(1 + r, t);
    document.getElementById('ciTotalOut').textContent = fmt(total);
    document.getElementById('ciGainOut').textContent = fmt(Math.max(0, total - P));
  }

  FibblApp.init('tools', 'Financial Calculators', async () => {
    ['emiPrincipal', 'emiRate', 'emiMonths'].forEach((id) => document.getElementById(id).addEventListener('input', calcEMI));
    ['sipMonthly', 'sipRate', 'sipYears'].forEach((id) => document.getElementById(id).addEventListener('input', calcSIP));
    document.getElementById('splitIncome').addEventListener('input', calcSplit);
    ['ciPrincipal', 'ciRate', 'ciYears'].forEach((id) => document.getElementById(id).addEventListener('input', calcCompound));
    calcEMI();
    calcSIP();
    calcSplit();
    calcCompound();
  });
})();
