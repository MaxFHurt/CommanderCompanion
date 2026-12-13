// Settings → Your save (owner, 13 Dec). Every save is backed up online by itself from the first launch; nobody needs an
// account. Shown here: one plain explanation and when it last saved; Save profile (a manual overwrite of the online save
// and a file on this device, after a warning the player confirms); Link another device (a QR code and a 12-letter code, or
// scan / type the other device's); Sign in with Google or an email code (so a lost device's save can be found again);
// and small links: Restore a copy…, Sign out. The old Load/Save Profile, Advanced and Sync now controls are gone.

import { html, raw, on, $ } from './dom.js';
import { go, currentScreen } from '../app/router.js';
import { toast } from './toast.js';
import { openModal, confirmDialog } from './modal.js';
import { initProfileStore } from '../data/profile.js';
import { initDeckStore } from '../data/deck-store.js';
import { initPlaymats } from '../data/playmats.js';
import { applyPalette } from '../app/theme.js';
import { saveProfileBackupFile, restoreProfileBackupFile } from '../data/profile-backup.js';
import { onlineProfileLink, listBackupCopies, restoreBackupCopy, keepBackupCopy, localSnapshot, formatKey, cleanKey,
  ensureOnlineBackup, linkToKey, overwriteOnline, saveProfileOnline } from '../app/online-profile.js';
import { session, accountEmail, signOut } from '../app/account.js';
import { openSignIn, syncLine } from './account-ui.js';
import { qrSvg, joinLink, scanJoinCode } from './share-code.js';

/** Re-read the stores after the profile was replaced, and redraw the screen behind the modal if it shows profile data. */
async function reloadStores() {
  await Promise.allSettled([initProfileStore(), initDeckStore(), initPlaymats()]);
  applyPalette();
  const screen = currentScreen();
  if (screen === 'landing' || screen === 'profile') go(screen);
}

export const backupSectionHtml = () => {
  const email = accountEmail();
  return html`
  <h3 class="section-title">Your save</h3>
  <p class="muted" data-save-explain>Your profile, decks and stats save on this device and are backed up online by themselves.
    ${email ? html`Signed in as <b data-account-email>${email}</b>: sign in the same way on your other devices and they share this save.`
      : 'To use them on another device, link it or sign in. Signing in also gets them back if you lose this device.'}</p>
  <p class="muted" data-sync-status>${syncLine()}</p>
  <div class="row row--wrap">
    <button type="button" class="btn btn--confirm" data-save="profile">Save profile</button>
    <button type="button" class="btn" data-save="link">Link another device</button>
    ${email ? '' : html`<button type="button" class="btn" data-save="signin">Sign in</button>`}
  </div>
  <p class="row row--wrap small">
    <button type="button" class="link-btn" data-save="restore">Restore a copy…</button>
    ${email ? html`<button type="button" class="link-btn" data-save="signout">Sign out</button>` : ''}
  </p>`;
};

export function bindBackupSection(el, { close, reopen } = {}) {
  const live = () => { if (!el.isConnected) return removeEventListener('cc-sync', live); const line = el.querySelector('[data-sync-status]'); if (line) line.textContent = syncLine(); };
  addEventListener('cc-sync', live);
  on(el, 'click', '[data-save]', async (event, b) => {
    const act = b.dataset.save;
    if (act === 'signin') { close?.(); return openSignIn('across'); }
    if (act === 'profile') return saveProfileNow();
    if (act === 'link') { close?.(); return openLinkDevice(); }
    if (act === 'restore') { close?.(); return openRestore(reloadStores); }
    if (act === 'signout') {
      if (!await confirmDialog({ title: 'Sign out', message: 'Sign out on this device? Your save stays on this device and keeps its online backup; signing in again joins it back to your other devices.', confirmLabel: 'Sign out' })) return;
      await signOut();
      ensureOnlineBackup();   // the device keeps an online backup of its own
      close?.(); toast('Signed out.'); reopen?.();
    }
  });
}

/**
 * Save profile (owner, 13 Dec): a manual overwrite of the online save and a file on this device, after a warning the player
 * confirms ("Players should get a warning pop up … and have to confirm"). The online save it replaces is kept as a backup
 * copy on this device first, so the notice offers Undo.
 */
export async function saveProfileNow() {
  const ok = await confirmDialog({
    title: 'Save profile',
    message: 'This saves everything on this device — profile, decks, collection and stats — and overwrites your online save and the saved file. Your other devices take this save the next time they open. The online save it replaces is kept as a backup copy on this device.',
    confirmLabel: 'Overwrite and save', danger: true
  });
  if (!ok) return;
  let file = '';
  try { file = await saveProfileBackupFile(); }   // first, while the tap still counts (iPhone's share sheet needs it)
  catch (error) { if (error?.name !== 'AbortError') toast(error.message || 'The file could not be saved.', { bad: true }); }
  try {
    const copy = await overwriteOnline();
    toast(`Saved online${file ? ` and to ${file}` : ''}.`, { ms: copy ? 9000 : 4000, action: copy ? { label: 'Undo', run: () => undoOverwrite(copy) } : null });
  } catch {
    toast(`${file ? `Saved to ${file}. ` : ''}Could not reach the online save; it saves by itself when you are back online.`, { bad: true, ms: 6000 });
  }
}
async function undoOverwrite(copy) {
  try { await restoreBackupCopy(copy); await saveProfileOnline({ force: true }); await reloadStores(); toast('Undone: the earlier online save is back on this device and online.', { ms: 5000 }); }
  catch (error) { toast(error.message || 'That did not work. The copy is in Settings → Your save → Restore a copy.', { bad: true, ms: 6000 }); }
}

/** Link another device: this device's code (QR and letters), or scan / type the other device's code. */
export async function openLinkDevice() {
  if (!onlineProfileLink()) await ensureOnlineBackup();
  const link = onlineProfileLink();
  const url = link ? joinLink('save', link.key) : '';
  openModal({
    title: 'Link another device', size: 'wide',
    body: html`
      <div style="display:flex;flex-wrap:wrap;gap:1.6rem;align-items:flex-start">
        <section style="flex:1 1 20rem;min-width:0">
          <h4 class="section-title">This device's code</h4>
          ${link ? html`
            <div style="display:flex;gap:1rem;align-items:center;flex-wrap:wrap">
              <div data-link-qr style="background:#fff;padding:6px;border-radius:10px;width:min(10rem,26vh);flex:none">${raw(qrSvg(url))}</div>
              <b class="chrome-text" data-link-code style="font-size:1.8rem;letter-spacing:.08em;white-space:nowrap">${formatKey(link.key)}</b>
            </div>
            <p class="muted small">On your other device: Settings → Your save → Link another device, then scan or type this. Keep it private.</p>`
          : html`<p class="muted">Not ready yet: this device has not reached the internet. Try again when online.</p>`}
        </section>
        <section style="flex:1 1 18rem;min-width:0">
          <h4 class="section-title">Or use your other device's code</h4>
          <div class="row row--wrap"><button type="button" class="btn" data-link="scan">Scan its code</button></div>
          <div class="row row--wrap">
            <input class="input input--code" data-link-key maxlength="14" placeholder="ABCD-EFGH-JKLM" autocomplete="off" autocapitalize="characters" style="max-width:15rem">
            <button type="button" class="btn" data-link="type">Link</button>
          </div>
        </section>
      </div>`,
    actions: [{ label: 'Close', kind: 'cancel' }],
    onMount(el, { close }) {
      on(el, 'click', '[data-link]', async (event, b) => {
        let key = '';
        if (b.dataset.link === 'scan') {
          close();
          const found = await scanJoinCode();
          if (!found) return;
          if (found.kind !== 'save') return toast('That code is not a Link another device code.', { bad: true });
          key = found.code;
        } else {
          key = cleanKey($('[data-link-key]', el)?.value);
          if (!/^[A-Z]{12}$/.test(key)) return toast('Type the 12 letters shown on your other device.');
          close();
        }
        await linkThisDevice(key);
      });
    }
  });
}

/** Join this device to another device's save (a code typed or scanned, or a link opened with the camera). */
export async function linkThisDevice(key) {
  if (onlineProfileLink()?.key === key) return toast('This device already shares that save.');
  if (session()) return toast('This device is signed in: sign in the same way on the other device instead.', { ms: 6000 });
  const ok = await confirmDialog({ title: 'Link this device', message: 'Share one save with your other device? Anything already on this device is combined with it (and kept as a backup copy first).', confirmLabel: 'Link' });
  if (!ok) return;
  try {
    const r = await linkToKey(key);
    await reloadStores();
    toast(r.state === 'combined' ? 'Linked. This device\'s save and your other device\'s are combined.' : 'Linked. Your save from your other device is on this device.', {
      ms: r.copy ? 9000 : 4500, action: r.copy ? { label: 'Undo', run: () => undoLink(r.copy) } : null
    });
  } catch (error) {
    toast(error.status === 404 ? 'No save uses that code. Check the letters on your other device.' : (error.message || 'Linking did not work. Try again when online.'), { bad: true, ms: 5000 });
  }
}
async function undoLink(copy) {
  try {
    await restoreBackupCopy(copy);
    localStorage.removeItem('cc-online-profile');
    await ensureOnlineBackup();
    await reloadStores();
    toast('Undone: this device has its own save again.');
  } catch (error) { toast(error.message || 'That did not work.', { bad: true }); }
}

/** Restore a copy: a file saved with Save profile, or a backup copy the app kept on this device. */
export function openRestore(onLoaded = reloadStores) {
  const rows = listBackupCopies();
  openModal({
    title: 'Restore a copy', size: 'wide',
    body: html`
      <p class="modal__message">Put an earlier copy of your profile and decks back on this device (it then saves online too). What is on this device now is kept as a backup copy first.</p>
      <div class="row row--wrap"><label class="btn">Choose a saved file<input id="profileFile" type="file" accept=".ccsave,application/json" hidden></label></div>
      ${rows.length ? html`
        <h4 class="section-title">Copies the app kept on this device</h4>
        <div class="option-list" data-copies>
          ${rows.map(r => html`<button type="button" class="option" data-restore-copy="${r.id}"><span><strong>${r.label}${r.name ? ` (${r.name})` : ''}</strong><small>${new Date(r.at).toLocaleString()} · tap to restore</small></span></button>`)}
        </div>` : ''}`,
    actions: [{ label: 'Close', kind: 'cancel' }],
    onMount(el, { close }) {
      on(el, 'change', '#profileFile', async (event, input) => {
        const file = input.files?.[0];
        if (!file) return;
        if (!await confirmDialog({ title: 'Restore this file', message: 'Replace the profile, decks and playmats on this device with the ones in this file? What is here now is kept as a backup copy.', confirmLabel: 'Restore', danger: true })) { input.value = ''; return; }
        try {
          await keepBackupCopy(await localSnapshot(), 'This device, before restoring a file');
          await restoreProfileBackupFile(file);
          close(); await onLoaded(); toast('Copy restored.');
        } catch (error) { toast(error.message, { bad: true, ms: 4500 }); }
      });
      on(el, 'click', '[data-restore-copy]', async (event, b) => {
        if (!await confirmDialog({ title: 'Restore this copy', message: 'Put this copy back on this device? What is here now is kept as a backup copy first.', confirmLabel: 'Restore', danger: true })) return;
        try { await restoreBackupCopy(b.dataset.restoreCopy); close(); await onLoaded(); toast('Copy restored.'); }
        catch (error) { toast(error.message || 'That did not work.', { bad: true }); }
      });
    }
  });
}

