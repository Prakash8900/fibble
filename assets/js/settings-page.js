(function () {
  'use strict';

  const CURRENCIES = {
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    AED: 'د.إ',
    SGD: 'S$',
    AUD: 'A$'
  };

  async function refreshStorageEstimate() {
    const est = await StorageService.getEstimate();
    const label = est.quota
      ? `${StorageService.formatBytes(est.usage)} used of ${StorageService.formatBytes(est.quota)} (${est.percent.toFixed(2)}%)`
      : 'Local IndexedDB active';
    document.getElementById('storageUsageText').textContent = label;
  }

  FibblApp.init('settings', 'Settings & Backup', async (settings) => {
    const currencySel = document.getElementById('settingCurrency');
    const dateFmtSel = document.getElementById('settingDateFormat');
    const themeSel = document.getElementById('settingTheme');

    currencySel.value = settings.currency || 'INR';
    dateFmtSel.value = settings.date_format || 'd/m/Y';
    themeSel.value = settings.theme || 'light';

    await refreshStorageEstimate();

    document.getElementById('preferencesForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const currency = currencySel.value;
      const symbol = CURRENCIES[currency] || '₹';
      const dateFmt = dateFmtSel.value;
      const theme = themeSel.value;
      await SettingsRepository.set('currency', currency);
      await SettingsRepository.set('currency_symbol', symbol);
      await SettingsRepository.set('date_format', dateFmt);
      await SettingsRepository.set('theme', theme);
      window.CURRENCY_SYMBOL = symbol;
      window.DATE_FORMAT = dateFmt;
      FibblApp.applyTheme(theme);
      FibblApp.toast('Preferences saved', 'success');
    });

    document.getElementById('btnExportBackup').addEventListener('click', async () => {
      const json = await BackupRepository.exportData();
      StorageService.downloadFile(`Fibbl_Backup_${StorageService.todayISO()}.json`, json, 'application/json');
      FibblApp.toast('Backup JSON downloaded', 'success');
    });

    document.getElementById('btnImportBackup').addEventListener('click', () => {
      document.getElementById('restoreFileInput').click();
    });

    document.getElementById('restoreFileInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        await BackupRepository.importData(text);
        FibblApp.toast('Backup restored! Reloading preferences...', 'success');
        setTimeout(() => window.location.reload(), 650);
      } catch (err) {
        FibblApp.toast(err.message, 'danger');
      }
    });

    document.getElementById('btnPersistStorage').addEventListener('click', async () => {
      const granted = await StorageService.requestPersistence();
      FibblApp.toast(granted ? 'Persistent storage enabled.' : 'Browser keeps standard local storage protection.', granted ? 'success' : 'info');
      refreshStorageEstimate();
    });

    // Optional Google Drive integration (graceful fallback when unconfigured)
    document.getElementById('btnGdriveBackup').addEventListener('click', () => GoogleDriveService.backupNow());
    document.getElementById('btnGdriveRestore').addEventListener('click', () => GoogleDriveService.restoreNow());
    document.getElementById('gdriveStatusText').textContent = GoogleDriveService.isConfigured()
      ? 'Configured via GOOGLE_CLIENT_ID in config.js'
      : 'Not configured (optional — set GOOGLE_CLIENT_ID in config.js)';

    // Smart Notification Rules
    const nPrefs = FibblNotifications.getPrefs();
    document.getElementById('notifLeadDays').value = String(nPrefs.leadDays);
    document.getElementById('notifSoundEnabled').checked = nPrefs.soundEnabled;
    document.getElementById('notifBudgetAlerts').checked = nPrefs.budgetAlerts;
    document.getElementById('notifCardAlerts').checked = nPrefs.cardAlerts;
    document.getElementById('notifGoalAlerts').checked = nPrefs.goalAlerts;
    document.getElementById('notifPersonAlerts').checked = nPrefs.personAlerts;

    document.getElementById('notifRulesForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      FibblNotifications.savePrefs({
        leadDays: Number(document.getElementById('notifLeadDays').value) || 7,
        soundEnabled: document.getElementById('notifSoundEnabled').checked,
        budgetAlerts: document.getElementById('notifBudgetAlerts').checked,
        cardAlerts: document.getElementById('notifCardAlerts').checked,
        goalAlerts: document.getElementById('notifGoalAlerts').checked,
        personAlerts: document.getElementById('notifPersonAlerts').checked
      });
      await FibblNotifications.updateBellBadge();
      FibblApp.toast('Notification rules saved!', 'success');
    });

    document.getElementById('btnTestNotifSettings').addEventListener('click', () => FibblNotifications.triggerTestAlert());
    document.getElementById('btnResetSnoozedSettings').addEventListener('click', async () => {
      FibblNotifications.clearAllSnoozed();
      await FibblNotifications.updateBellBadge();
      FibblApp.toast('All snoozed alerts restored.', 'info');
    });

    document.getElementById('btnDeleteAll').addEventListener('click', async () => {
      const first = await FibblApp.confirmDialog(
        'Delete All Local Data?',
        'This removes all accounts, transactions, bills, loans, goals, and settings stored on this device.',
        'Continue',
        true
      );
      if (!first) return;
      const second = await FibblApp.confirmDialog(
        'Final Confirmation',
        'This action cannot be undone. Make sure you exported a JSON backup first.',
        'Wipe Everything',
        true
      );
      if (!second) return;
      await BackupRepository.deleteAllData();
      FibblApp.toast('All local data cleared.', 'warning');
      setTimeout(() => window.location.reload(), 600);
    });
  });
})();
