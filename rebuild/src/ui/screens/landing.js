import { html, setHtml, on } from '../dom.js';
import { go } from '../../app/router.js';
import { openDeckBuilder } from '../../data/deck-builder.js';
import { SHOWN_VERSION } from '../../version.js';
import { loadRecord } from '../../data/store.js';
import { TRACKER_SAVE_KEY } from '../../game/tracker.js';
import { GAME_SAVE_KEY } from '../../game/save-keys.js';
import { openJudge } from '../judge-modal.js';
import { openSettings } from '../settings-modal.js';
import { toast } from '../toast.js';
import { syncProfileOnOpen } from '../../app/online-profile.js';
import { saveReminder } from '../../app/save-safety.js';
import { openSignIn } from '../account-ui.js';
import { showNewRewards } from '../reward-popup.js';
import { loadNotes, openWhatsNew, maybeShowWhatsNew } from '../../../whatsnew/whatsnew.js';

/** Most recent saved session of either kind, or null. */
async function latestSave() {
  const [tracker, game] = await Promise.all([loadRecord(TRACKER_SAVE_KEY), loadRecord(GAME_SAVE_KEY)]);
  const rows = [];
  if (tracker && !tracker.result) rows.push({ screen: 'tracker', at: Date.parse(tracker.savedAt || tracker.startedAt || 0) || 0 });
  if (game && game.status !== 'complete') rows.push({ screen: 'game', at: Date.parse(game.savedAt || 0) || 0 });
  rows.sort((a, b) => b.at - a.at);
  return rows[0] || null;
}

// Open the Deck Builder on one of its pages (it restores its last page from 'dc.ui').
function openBuilderAt(view) {
  try { sessionStorage.setItem('dc.ui', JSON.stringify({ view })); } catch { /* opens on its home page */ }
  openDeckBuilder({ screen: 'landing' });
}
// "Show me" on a What's new line: the same places as the home screen's own buttons.
const SHOW_ME = { build: 'deck', 'my-decks': 'decks', collection: 'library', search: 'search', buy: 'buy' };
function showMe(place) {
  if (place === 'play') return go('mode-select');
  if (SHOW_ME[place]) openBuilderAt(SHOW_ME[place]);
}
// Help is the rules reference (judge-modal.js, frozen); its button row gets a "What's new" button that reopens the notes.
function openHelp() {
  openJudge();
  const foot = [...document.querySelectorAll('#modalLayer .modal--help .modal__foot')].pop();
  if (!foot || foot.querySelector('[data-whatsnew]')) return;
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: "What's new" });
  button.dataset.whatsnew = '';
  button.addEventListener('click', () => loadNotes().then(notes => notes.length ? openWhatsNew(notes, { all: true, onOpen: showMe }) : toast('No update notes yet.')));
  foot.prepend(button);
}
// The home screen's own styles (V4: index.html and the shared styles stay frozen). Requested as soon as this module loads;
// the screen stays hidden until they arrive, so it never shows unstyled (shown anyway after 1.5 s if they fail).
let homeStyles = null;
function loadHomeStyles() {
  if (!homeStyles) homeStyles = new Promise(done => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'styles/home.css' });
    link.onload = link.onerror = done;
    document.head.append(link);
    setTimeout(done, 1500);
  });
  return homeStyles;
}
if (typeof document !== 'undefined') loadHomeStyles();

export const landingScreen = {
  mount(root) {
    setHtml(root, html`
      <main class="landing menu home" aria-label="Commander Companion" style="visibility:hidden">
        <div class="menu__stack landing__stack home__stack">
          <header class="plate plate--landing"><h1 class="plate__title">Commander Companion</h1></header>
          <div class="home__hero">
            <button type="button" class="jewel-key jewel-key--start" data-act="build"><span>Build a Deck</span></button>
            <img class="landing__crest home__crest" src="assets/skin/shared/crest.webp" alt="">
            <button type="button" class="jewel-key jewel-key--continue" data-act="my-decks"><span>My Decks</span></button>
          </div>
          <nav class="landing__tools home__tools" aria-label="Deck tools">
            <button type="button" class="btn" data-act="collection">Collection</button>
            <button type="button" class="btn" data-act="search">Card Search</button>
            <button type="button" class="btn" data-act="buy">Buy List</button>
          </nav>
          <div class="skin-sep" aria-hidden="true"></div>
          <nav class="home__util" aria-label="Play and settings">
            <button type="button" class="home__key home__key--play" data-act="start">Play Game</button>
            <button type="button" class="home__key home__key--play" data-act="continue" disabled>Continue Game</button>
            <span class="home__gap" aria-hidden="true"></span>
            <button type="button" class="home__key" data-act="profile">Profile</button>
            <button type="button" class="home__key" data-act="settings">Settings</button>
            <button type="button" class="home__key" data-act="help">Help</button>
          </nav>
        </div>
        <div class="landing__foot">Commander Companion • ${SHOWN_VERSION}</div>
        <button type="button" class="home__news" data-act="whatsnew" hidden>What's new</button>
      </main>`);

    const rewards = showNewRewards().catch(() => {});
    // After an update: the newest "What's new" notes, once, when the screen shows (a reward pop-up goes first).
    Promise.all([loadHomeStyles(), rewards]).then(() => { if (root.isConnected) maybeShowWhatsNew({ onOpen: showMe }).catch(() => {}); });
    // The latest update's notes stay one tap away (owner, 6 Dec), so players can look again at how to use a new feature.
    loadNotes().then(notes => { const b = root.querySelector('[data-act="whatsnew"]'); if (b && notes.length) b.hidden = false; });
    loadHomeStyles().then(() => root.querySelector('.home')?.style.removeProperty('visibility'));
    let resume = null;
    const findResume = () => latestSave().then(save => {
      resume = save;
      const button = root.querySelector('[data-act="continue"]');
      if (button) button.disabled = !save;
    });
    findResume();

    // Linked to an online profile: pull the other device's changes when the app opens (combined with this device's, if
    // both changed; never asks).
    syncProfileOnOpen().then(state => {
      if (state === 'loaded' || state === 'merged') { toast('Profile and decks updated from your other device.'); }
      if (state === 'loaded-game') { toast('Game carried over: tap Continue.'); findResume(); }
    });
    // A save kept only on this device: a gentle reminder now and then (owner, 13 Dec: no player should lose a save).
    saveReminder().then(r => {
      if (r?.kind === 'home') toast('Tip: add Commander Companion to your Home Screen (Share → Add to Home Screen) so Safari keeps your save.', { ms: 9000 });
      if (r?.kind === 'device') toast('Sign in so you can get your save back if you lose this device.', { ms: 9000, action: { label: 'Sign in', run: () => openSignIn('across') } });
    });

    return on(root, 'click', '[data-act]', (event, el) => {
      switch (el.dataset.act) {
        case 'start': return go('mode-select');
        case 'continue': return resume ? go(resume.screen, { resume: true }) : toast('No saved game yet.');
        case 'profile': return go('profile');
        case 'build': return openBuilderAt('deck');
        case 'my-decks': return openBuilderAt('decks');
        case 'collection': return openBuilderAt('library');
        case 'search': return openBuilderAt('search');
        case 'buy': return openBuilderAt('buy');
        case 'settings': return openSettings();
        case 'help': return openHelp();
        case 'whatsnew': return loadNotes().then(notes => notes.length && openWhatsNew(notes, { onOpen: showMe }));
      }
    });
  }
};
