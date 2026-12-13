// Account screens: the email + code form (welcome screen and Settings), the "which profile to keep" question, and the
// Account part of Settings. No profile key is ever shown here (only Settings -> Backup -> Advanced shows it).

import { html, on, $, setHtml } from './dom.js';
import { go, currentScreen } from '../app/router.js';
import { toast } from './toast.js';
import { routePanel, routePanels } from './route-kit.js';
import { openModal, confirmDialog } from './modal.js';
import { initProfileStore } from '../data/profile.js';
import { initDeckStore } from '../data/deck-store.js';
import { initPlaymats } from '../data/playmats.js';
import { applyPalette } from '../app/theme.js';
import { saveProfileBackupFile } from '../data/profile-backup.js';
import { session, accountEmail, validEmail, validCode, sendCode, verifyCode, connectAccount, resolveConflict, signOut,
  needsConnect, readAuthReturn, acceptAuthReturn, combineCopy, signInProviders, startProviderSignIn } from '../app/account.js';
import { syncStatus, syncNow, undoCombine } from '../app/online-profile.js';

/** Redraw the screen behind a modal when it shows profile data. */
async function redraw() {
  await Promise.allSettled([initProfileStore(), initDeckStore(), initPlaymats()]);
  applyPalette();
  const screen = currentScreen();
  if (screen === 'landing' || screen === 'profile') go(screen);
}

const summary = b => {
  const p = b?.profile || {}, decks = (b?.deckBuilder?.decks || []).filter(d => !d.example).length || (b?.decks || []).length;
  const name = p.account?.displayName ? `${p.account.displayName}: ` : '';
  return `${name}${p.games || 0} games, ${decks} decks`;
};

/** Both the device and the account have a profile: ask once which to keep. The other stays as a backup copy. */
export function chooseProfile({ local, remote }) {
  return new Promise(resolve => {
    openModal({
      title: 'Which profile to keep?', size: 'wide', dismissible: false,
      body: html`
        <p class="modal__message" data-choose-note>This device and your account have different profiles. Choose one to use everywhere. The other is kept as a backup on this device (Settings → Backup → Advanced).</p>
        <div class="option-list">
          <button type="button" class="option" data-keep="account"><span><strong>Keep the account's profile</strong><small>${summary(remote)}</small></span></button>
          <button type="button" class="option" data-keep="device"><span><strong>Keep this device's profile</strong><small>${summary(local)}</small></span></button>
        </div>
        <div class="row row--wrap"><button type="button" class="btn" data-keep-file>Save a backup file first</button><button type="button" class="btn" data-keep="later">Decide later</button></div>`,
      onMount(el, { close }) {
        on(el, 'click', '[data-keep]', (event, b) => { close(); resolve(b.dataset.keep === 'later' ? null : b.dataset.keep); });
        on(el, 'click', '[data-keep-file]', () => saveProfileBackupFile().then(name => toast(`Profile saved: ${name}`), e => { if (e?.name !== 'AbortError') toast(e.message, { bad: true }); }));
      }
    });
  });
}

const MESSAGES = {
  linked: 'Saving across devices is on. Use the same email on your other devices.',
  same: 'Saving across devices is on.',
  loaded: 'Saving across devices is on. Your saved profile and decks are on this device.',
  'kept-device': 'Signed in. This device\'s profile is now your account\'s.',
  combined: 'Saving across devices is on. This device\'s save and your other devices\' are combined.',
  later: 'Signed in. Choose which profile to keep from Settings → Account.'
};

/** Join this device's profile with the account (after sign-in, or a choice put off earlier). */
export async function connectNow() {
  try {
    const result = await connectAccount({ choose: chooseProfile, saveFile: saveProfileBackupFile });
    const copy = result === 'combined' ? combineCopy() : null;
    toast(MESSAGES[result] || 'Saving across devices is on.', { ms: copy ? 9000 : 4500, action: copy ? { label: 'Undo', run: () => undoJoin(copy) } : null });
    if (result === 'loaded' || result === 'kept-device' || result === 'combined') await redraw();
    return result;
  } catch (error) {
    toast(error.message || 'Your profile could not be joined to the account. Try again from Settings → Account.', { bad: true, ms: 6000 });
    return 'error';
  }
}

/** Undo a combine on sign-in: this device's own profile back, and it becomes the account's (the combined one is kept as a copy). */
async function undoJoin(copy) {
  try { await undoCombine(copy); toast('Undone: this device\'s save is back, and is now the one saved across devices. The combined one is kept as a backup copy.', { ms: 6000 }); await redraw(); }
  catch (error) { toast(error.message || 'That did not work. Your backup copies are in Settings → Backup → Advanced.', { bad: true, ms: 6000 }); }
}

/** One line on the last sync, for Settings → Account. */
export function syncLine(row = syncStatus()) {
  if (!row) return 'Saves online when you open or close the app.';
  const ago = iso => {
    const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
    if (!(s >= 0)) return '';
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return new Date(iso).toLocaleDateString();
  };
  if (row.state === 'offline') return `Offline: saves when you are back online.${row.okAt ? ` Last saved ${ago(row.okAt)}.` : ''}`;
  if (row.state === 'error') return `Could not reach the online save just now; it tries again by itself.${row.okAt ? ` Last saved ${ago(row.okAt)}.` : ''}`;
  if (row.state === 'loaded' || row.state === 'loaded-game') return `Updated from your other device ${ago(row.at)}.`;
  if (row.state === 'merged') return `Combined with your other device ${ago(row.at)}.`;
  return `Last saved online ${ago(row.okAt || row.at)}.`;
}

/** Sync conflict on a signed-in device (both changed): back up this device's profile and ask. */
export async function resolveConflictNow() {
  try {
    const result = await resolveConflict({ choose: chooseProfile, saveFile: saveProfileBackupFile });
    if (result === 'loaded' || result === 'kept-device') { toast('Profile chosen. Both are kept: the other one as a backup.'); await redraw(); }
  } catch (error) { toast(error.message || 'That did not work.', { bad: true }); }
}

/**
 * Email -> code form, drawn into `area`. mode 'signup' | 'signin'. onDone(result) after the profile is joined.
 */
export function signInForm(area, { mode = 'signup', onDone, onCancel } = {}) {
  let email = '';
  const draw = markup => setHtml(area, markup);
  const err = message => { const e = $('[data-auth-error]', area); if (e) e.textContent = message; };
  const title = mode === 'signin' ? 'Sign in' : 'Save across devices';
  const askEmail = () => {
    draw(html`
      <h3 class="section-title">${title}</h3>
      <p class="muted">${mode === 'signin' ? 'We email you a code. No password.' : 'Enter your email and we send a code. No password. Use the same email on your other devices and your profile and decks follow you there. Already did this on another device? Use that email.'}</p>
      <label class="field">Email<input class="input" type="email" data-auth-email autocomplete="email" placeholder="you@example.com" value="${email}"></label>
      <div class="row row--wrap"><button type="button" class="btn btn--confirm" data-auth="send">Send code</button>${onCancel ? html`<button type="button" class="btn" data-auth="cancel">Back</button>` : ''}</div>
      <p class="muted" data-auth-error></p>`);
    $('[data-auth-email]', area)?.focus();
  };
  const askCode = () => {
    draw(html`
      <h3 class="section-title">${title}</h3>
      <p class="muted" data-auth-sent>Enter the code we emailed to <b>${email}</b>. (If the email holds a link instead, tap it.)</p>
      <label class="field">Code<input class="input input--code" data-auth-code inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456"></label>
      <div class="row row--wrap"><button type="button" class="btn btn--confirm" data-auth="verify">Confirm</button><button type="button" class="btn" data-auth="resend">Send a new code</button><button type="button" class="btn" data-auth="other">Use another email</button></div>
      <p class="muted" data-auth-error></p>`);
    $('[data-auth-code]', area)?.focus();
  };
  const busy = async (button, fn) => {
    button.disabled = true;
    try { await fn(); } catch (error) { err(error.message || 'That did not work.'); } finally { if (button.isConnected) button.disabled = false; }
  };
  on(area, 'click', '[data-auth]', (event, b) => {
    const act = b.dataset.auth;
    if (act === 'cancel') return onCancel?.();
    if (act === 'other') return askEmail();
    if (act === 'send' || act === 'resend') return busy(b, async () => {
      if (act === 'send') email = ($('[data-auth-email]', area)?.value || '').trim();
      if (!validEmail(email)) return err('Enter a valid email address.');
      await sendCode(email, { create: mode !== 'signin' });
      if (act === 'resend') { err(''); return toast('New code sent.'); }
      askCode();
    });
    if (act === 'verify') return busy(b, async () => {
      const code = $('[data-auth-code]', area)?.value || '';
      if (!validCode(code)) return err('Enter the code from the email (6 to 8 digits).');
      await verifyCode(email, code);
      draw(html`<p class="muted" data-auth-joining>Done. Setting up your save…</p>`);
      onDone?.(await connectNow());
    });
  });
  on(area, 'keydown', 'input', (event) => {
    if (event.key !== 'Enter') return;
    $('[data-auth="send"], [data-auth="verify"]', area)?.click();
  });
  askEmail();
}

const PROVIDER_LABEL = { apple: 'Continue with Apple', google: 'Continue with Google' };
/**
 * The ways to sign in, drawn into `area`: Apple and Google (only those switched on in Supabase) and email with a code.
 * Apple and Google leave the app and come back signed in (handleAuthReturn joins the profile then).
 */
export function signInChoices(area, { onDone, onCancel, cancelLabel = 'Back' } = {}) {
  const draw = list => setHtml(area, html`
    <div class="welcome__actions" data-signin-choices>
      ${list.map(p => html`<button type="button" class="btn btn--confirm" data-signin="${p}">${PROVIDER_LABEL[p]}</button>`)}
      <button type="button" class="btn ${list.length ? '' : 'btn--confirm'}" data-signin="email">Continue with email</button>
      ${onCancel ? html`<button type="button" class="btn" data-signin="cancel">${cancelLabel}</button>` : ''}
    </div>
    <p class="muted small">No new password. We only use your email to find your save.</p>`);
  draw([]);
  signInProviders().then(list => { if (list.length && area.isConnected && $('[data-signin-choices]', area)) draw(list); });
  const off = on(area, 'click', '[data-signin]', (event, b) => {
    const act = b.dataset.signin;
    if (act === 'cancel') return onCancel?.();
    if (act === 'email') {
      off?.();
      const inner = document.createElement('div');
      area.replaceChildren(inner);
      return signInForm(inner, { mode: 'across', onDone, onCancel: () => signInChoices(area, { onDone, onCancel, cancelLabel }) });
    }
    startProviderSignIn(act);
  });
}

export function openSignIn(mode, onDone) {
  openModal({
    title: mode === 'signin' ? 'Sign in' : 'Save across devices', route: { w: 900, h: 475, ph: 276, back: 'Close' },
    body: routePanels(routePanel('Your save', html`<div class="auth-area" data-auth-area></div>`)),
    actions: [{ label: 'Close', kind: 'cancel' }],
    onMount(el, { close }) {
      const area = $('[data-auth-area]', el), done = result => { close(); onDone?.(result); };
      if (mode === 'across') signInChoices(area, { onDone: done });
      else signInForm(area, { mode, onDone: done });
    }
  });
}

/** App start: a sign-in link returned (email held a link instead of a code). Call readAuthReturn first thing. */
export { readAuthReturn };
export async function handleAuthReturn(ret) {
  if (!ret) {
    if (session() && needsConnect()) connectNow();   // a choice put off earlier, or a join that failed offline
    return;
  }
  if (ret.error) return toast('That link has expired or was used. Tap Save across devices in Settings for a new code.', { bad: true, ms: 4500 });
  try { await acceptAuthReturn(ret); }
  catch (error) { return toast(error.message || 'Sign-in did not work.', { bad: true, ms: 4500 }); }
  if (currentScreen() === 'welcome') go('landing');
  await connectNow();
}
