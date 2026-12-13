// Settings: Account (sign up / sign in / sign out) and Backup (Load / Save Profile files; Advanced: the online profile key,
// shown only there, for support, and the backup copies kept on this device). Works from any screen.

import { html, on, $, setHtml } from './dom.js';
import { go, currentScreen } from '../app/router.js';
import { toast } from './toast.js';
import { openModal, confirmDialog } from './modal.js';
import { loadProfile, initProfileStore } from '../data/profile.js';
import { initDeckStore } from '../data/deck-store.js';
import { initPlaymats } from '../data/playmats.js';
import { applyPalette } from '../app/theme.js';
import { saveProfileBackupFile, restoreProfileBackupFile } from '../data/profile-backup.js';
import { onlineProfileLink, syncNow, saveProfileOnline, loadProfileOnline, unlinkOnlineProfile, formatKey, cleanKey, listBackupCopies, restoreBackupCopy, keepBackupCopy, localSnapshot } from '../app/online-profile.js';
import { accountSectionHtml, bindAccountSection } from './account-ui.js';

/** Re-read the stores after the profile was replaced, and redraw the screen behind the modal if it shows profile data. */
async function reloadStores() {
  await Promise.allSettled([initProfileStore(), initDeckStore(), initPlaymats()]);
  applyPalette();
  const screen = currentScreen();
  if (screen === 'landing' || screen === 'profile') go(screen);
}

export const backupSectionHtml = () => html`
  ${accountSectionHtml()}
  <h3 class="section-title">Backup</h3>
  <div class="row row--wrap">
    <label class="btn">Load Profile<input id="profileFile" type="file" accept=".ccsave,application/json" hidden></label>
    <button type="button" class="btn" data-backup="save">Save Profile</button>
    <button type="button" class="btn" data-backup="advanced" title="Profile key and backup copies, for support">Advanced</button>
  </div>`;

export function bindBackupSection(el, { close, reopen } = {}) {
  bindAccountSection(el, { close, reopen });
  on(el, 'click', '[data-backup="save"]', async () => {
    try {
      const name = await saveProfileBackupFile();
      toast(`Profile saved: ${name}`);
    } catch (error) {
      if (error?.name !== 'AbortError') toast(error.message || 'Profile could not be saved.', { bad: true });
    }
  });
  on(el, 'click', '[data-backup="advanced"]', () => { close?.(); openOnlineProfile(reloadStores); });
  on(el, 'change', '#profileFile', async (event, input) => {
    const file = input.files?.[0];
    if (!file) return;
    const ok = await confirmDialog({ title: 'Load Profile', message: 'Replace the profile, saved decks and playmats on this device with the ones in this backup?', confirmLabel: 'Load Profile', danger: true });
    if (!ok) { input.value = ''; return; }
    try {
      await keepBackupCopy(await localSnapshot(), 'This device, before loading a file');
      await restoreProfileBackupFile(file);
      close?.();
      await reloadStores();
      toast('Profile loaded.');
    } catch (error) {
      toast(error.message, { bad: true });
    }
  });
}

/** Online Profile: keep this profile online under a private key and load it on another device. */
export function openOnlineProfile(onLoaded) {
  const link = onlineProfileLink();
  const when = iso => iso ? new Date(iso).toLocaleString() : '';
  openModal({
    title: 'Advanced', size: 'wide',
    body: html`${link ? html`
      <p class="modal__message">For support. This profile is saved online under this key:</p>
      <p class="lobby__code"><b class="chrome-text" data-profile-key style="font-size:3.2rem;letter-spacing:.12em;white-space:nowrap">${formatKey(link.key)}</b></p>
      <p class="muted">Keep this key private — anyone with it can load your profile. Signed in, you never need it. Last saved ${when(link.savedAt)}.</p>
      <div class="row row--wrap">
        <button type="button" class="btn btn--confirm" data-online="save">Save now</button>
        <button type="button" class="btn" data-online="load">Load the online copy</button>
        <button type="button" class="btn" data-online="copy">Copy key</button>
        <button type="button" class="btn" data-online="unlink">Stop saving online</button>
      </div>` : html`
      <p class="modal__message">Save your profile, decks, playmats and stats online, then load them on another iPad or phone.</p>
      <div class="row row--wrap"><button type="button" class="btn btn--confirm" data-online="save">Save my profile online</button></div>
      <h4 class="section-title">Have a profile key?</h4>
      <label class="field">Profile key<input class="input input--code" data-key maxlength="14" placeholder="ABCD-EFGH-JKLM" autocomplete="off" autocapitalize="characters"></label>
      <div class="row row--wrap"><button type="button" class="btn" data-online="load-key">Load profile</button></div>`}
      ${copiesHtml()}`,
    actions: [{ label: 'Close', kind: 'cancel' }],
    onMount(el, { close }) {
      on(el, 'click', '[data-online]', async (event, b) => {
        const act = b.dataset.online;
        try {
          if (act === 'save') {
            // linked: the same sync as opening the app (another device's changes are combined in, never overwritten)
            if (!link) await saveProfileOnline();
            else {
              const state = await syncNow();
              if (state === 'offline' || state === 'error') throw new Error('Could not reach the online copy. It saves by itself when you are back online.');
              if (state === 'merged' || state === 'loaded' || state === 'loaded-game') { close(); await onLoaded(); return toast('Combined with your other device and saved online.'); }
            }
            close(); toast('Profile saved online.'); return openOnlineProfile(onLoaded);
          }
          if (act === 'load' || act === 'load-key') {
            const key = act === 'load' ? link.key : cleanKey($('[data-key]', el)?.value);
            if (!/^[A-Z]{12}$/.test(key)) return toast('Enter the 12-letter profile key.');
            const ok = await confirmDialog({ title: 'Load Profile', message: 'Replace the profile, saved decks and playmats on this device with the online copy?', confirmLabel: 'Load Profile', danger: true });
            if (!ok) return;
            await loadProfileOnline(key);
            close(); await onLoaded(); return toast('Profile loaded.');
          }
          if (act === 'restore') {
            const ok = await confirmDialog({ title: 'Restore this copy', message: 'Put this backup copy back on this device? The profile on this device now is kept as another copy first.', confirmLabel: 'Restore', danger: true });
            if (!ok) return;
            await restoreBackupCopy(b.dataset.id);
            close(); await onLoaded(); return toast('Backup copy restored.');
          }
          if (act === 'copy') return navigator.clipboard?.writeText(formatKey(link.key)).then(() => toast('Key copied.'), () => toast(formatKey(link.key)));
          if (act === 'unlink') {
            const ok = await confirmDialog({ title: 'Stop saving online', message: 'This device stops saving to the online copy. The online copy stays; you can load it again with the key.', confirmLabel: 'Stop' });
            if (ok) { unlinkOnlineProfile(); close(); toast('This device no longer saves online.'); }
          }
        } catch (error) {
          toast(error.message || 'That did not work.', { bad: true, ms: 4500 });
        }
      });
    }
  });
}

/** Backup copies kept on this device before a sign-in or a choice replaced a profile. */
function copiesHtml() {
  const rows = listBackupCopies();
  if (!rows.length) return '';
  return html`
    <h4 class="section-title">Backup copies on this device</h4>
    <div class="option-list" data-copies>
      ${rows.map(r => html`<button type="button" class="option" data-online="restore" data-id="${r.id}"><span><strong>${r.label}${r.name ? ` (${r.name})` : ''}</strong><small>${new Date(r.at).toLocaleString()} · tap to restore</small></span></button>`)}
    </div>`;
}
