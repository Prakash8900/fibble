(function () {
  'use strict';

  function renderAvatar(name, avatar) {
    const el = document.getElementById('profileAvatarPreview');
    if (avatar) {
      el.innerHTML = `<img src="${avatar}" alt="Profile" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
    } else {
      el.textContent = (name || 'F').trim().charAt(0).toUpperCase() || 'F';
    }
  }

  FibblApp.init('profile', 'Profile', async (settings) => {
    const [accounts, txns, goals] = await Promise.all([
      AccountRepository.getAll(false),
      TransactionRepository.getAll(),
      PlanningRepository.getGoals()
    ]);

    document.getElementById('profileStatAccounts').textContent = String(accounts.length);
    document.getElementById('profileStatTxns').textContent = String(txns.length);
    document.getElementById('profileStatGoals').textContent = String(goals.length);

    document.getElementById('profileName').value = settings.profile_name || '';
    document.getElementById('profileEmail').value = settings.profile_email || '';
    document.getElementById('profileBio').value = settings.profile_bio || '';
    let currentAvatar = settings.profile_avatar || '';
    renderAvatar(settings.profile_name, currentAvatar);

    document.getElementById('avatarFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        FibblApp.toast('Choose an image under 2 MB.', 'warning');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        currentAvatar = String(reader.result || '');
        renderAvatar(document.getElementById('profileName').value, currentAvatar);
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('btnRemoveAvatar').addEventListener('click', () => {
      currentAvatar = '';
      renderAvatar(document.getElementById('profileName').value, '');
    });

    document.getElementById('profileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('profileName').value.trim() || 'Personal Account';
      await SettingsRepository.set('profile_name', name);
      await SettingsRepository.set('profile_email', document.getElementById('profileEmail').value.trim());
      await SettingsRepository.set('profile_bio', document.getElementById('profileBio').value.trim());
      await SettingsRepository.set('profile_avatar', currentAvatar);
      renderAvatar(name, currentAvatar);
      await FibblApp.refreshProfileChip();
      FibblApp.toast('Profile saved locally', 'success');
    });
  });
})();
