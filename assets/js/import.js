(function () {
  'use strict';

  function parseCsvLine(line) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  async function importCsvText(text, accountId) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) throw new Error('CSV must include a header row and at least one data row.');
    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idxDate = headers.findIndex((h) => h.includes('date'));
    const idxType = headers.findIndex((h) => h.includes('type'));
    const idxAmt = headers.findIndex((h) => h.includes('amount'));
    const idxCat = headers.findIndex((h) => h.includes('category'));
    const idxDesc = headers.findIndex((h) => h.includes('desc') || h.includes('note') || h.includes('narration'));
    if (idxAmt === -1) throw new Error('CSV must contain an "amount" column.');

    let count = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const rawAmt = Number(String(cols[idxAmt] || '').replace(/[^0-9.-]/g, ''));
      if (!rawAmt) continue;
      const typeRaw = idxType >= 0 ? String(cols[idxType] || '').toLowerCase() : '';
      const type = typeRaw.includes('inc') || (!typeRaw && rawAmt > 0 && idxType === -1) ? 'income' : 'expense';
      await TransactionRepository.create({
        type,
        amount: Math.abs(rawAmt),
        account_id: accountId ? Number(accountId) : null,
        category: idxCat >= 0 && cols[idxCat] ? cols[idxCat] : 'General',
        description: idxDesc >= 0 && cols[idxDesc] ? cols[idxDesc] : 'Imported transaction',
        date: idxDate >= 0 && cols[idxDate] ? cols[idxDate].slice(0, 10) : StorageService.todayISO()
      });
      count++;
    }
    return count;
  }

  FibblApp.init('import', 'Import Data', async () => {
    const accounts = await AccountRepository.getAll(false);
    const sel = document.getElementById('csvAccountSelect');
    sel.innerHTML = `<option value="">Do not link an account</option>` + accounts.map((a) => `<option value="${a.id}">${StorageService.escapeHtml(a.name)}</option>`).join('');

    document.getElementById('csvImportForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fileInput = document.getElementById('csvFileInput');
      const file = fileInput.files && fileInput.files[0];
      if (!file) return FibblApp.toast('Select a CSV file first.', 'warning');
      try {
        const text = await file.text();
        const count = await importCsvText(text, sel.value);
        document.getElementById('importStatus').textContent = `Imported ${count} transaction(s) from ${file.name}.`;
        FibblApp.toast(`Imported ${count} transaction(s)`, 'success');
      } catch (err) {
        FibblApp.toast(err.message, 'danger');
      }
    });

    document.getElementById('jsonRestoreForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fileInput = document.getElementById('jsonFileInput');
      const file = fileInput.files && fileInput.files[0];
      if (!file) return FibblApp.toast('Select a Fibbl JSON backup file.', 'warning');
      try {
        const text = await file.text();
        await BackupRepository.importData(text);
        document.getElementById('importStatus').textContent = `Backup restored successfully from ${file.name}.`;
        FibblApp.toast('Backup restored successfully!', 'success');
      } catch (err) {
        FibblApp.toast(err.message, 'danger');
      }
    });
  });
})();
