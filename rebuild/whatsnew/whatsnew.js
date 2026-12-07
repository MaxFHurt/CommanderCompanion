// "What's new" sheet (V4, owner 6 Dec 2026): the first home-screen open after an update lists the newest release's notes
// (whatsnew/notes.json, written each release). One tap dismisses it until the next entry ships; Help reopens it.
// Lives outside src/ (gameplay freeze): it only uses the shared modal, read-only.
import { html } from '../src/ui/dom.js';
import { openModal, modalOpen } from '../src/ui/modal.js';
import { WELCOME_KEY } from '../src/app/account.js';

const SEEN_KEY = 'cc.whatsnew.seen';
const NEW_PLAYER_MS = 60 * 60 * 1000;   // welcome finished this recently: a first launch, not an update
const NOTES_URL = new URL('./notes.json', import.meta.url);

let notesP = null;
/** The notes, newest first ([] when the file can't be read). */
export function loadNotes() {
  if (!notesP) notesP = fetch(NOTES_URL, { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : null))
    .then(j => (Array.isArray(j?.notes) ? j.notes.filter(n => n && n.id && Array.isArray(n.items) && n.items.length) : []))
    .catch(() => []);
  return notesP;
}

const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
const set = (key, value) => { try { localStorage.setItem(key, value); } catch { /* optional */ } };

function freshPlayer(now = Date.now()) {
  const raw = get(WELCOME_KEY) || '', done = Date.parse(raw);
  // the app writes the welcome time as a date; any other value (test set-ups write '1') is not an updating player
  if (raw && !/^\d{4}-\d\d-\d\dT/.test(raw)) return true;
  return Number.isFinite(done) && now - done < NEW_PLAYER_MS;
}

const fmtDate = iso => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
};
// "Version 1.0.1" once releases carry versions (after 1.0), else the release date.
const noteName = note => (note.version ? `Version ${note.version}` : fmtDate(note.date) ? `Updated ${fmtDate(note.date)}` : 'Earlier');
// An item is a sentence, or { text, open } where open names a home-screen place ('build', 'my-decks', 'collection',
// 'search', 'buy'): the line then gets a "Show me" button that goes there.
const itemText = item => (typeof item === 'string' ? item : item?.text || '');
const itemOpen = item => (typeof item === 'object' && item?.open) || '';
const itemHtml = (item, canOpen) => html`<li><span>${itemText(item)}</span>${canOpen && itemOpen(item)
  ? html` <button type="button" class="whatsnew__show" data-whatsnew-open="${itemOpen(item)}">Show me</button>` : ''}</li>`;
const noteHtml = (note, head, canOpen) => html`
  <section class="whatsnew__note">
    ${head ? html`<h3 class="whatsnew__date">${noteName(note)}</h3>` : ''}
    <ul class="whatsnew__list">${note.items.filter(itemText).slice(0, 4).map(item => itemHtml(item, canOpen))}</ul>
  </section>`;

/** Open the sheet. `all` (from Help) lists the last few releases; otherwise only the newest. `onOpen(place)` handles
 *  "Show me" (the sheet closes first); without it the buttons are left out. */
export function openWhatsNew(notes, { all = false, onOpen = null } = {}) {
  const shown = all ? notes.slice(0, 5) : notes.slice(0, 1);
  if (!shown.length) return null;
  set(SEEN_KEY, notes[0].id);
  return openModal({
    title: "What's new",
    route: { size: all ? 'x' : 'm', panel: all ? 'Recent updates' : noteName(shown[0]),
      panelCls: 'route-panel--list', back: false, cls: 'modal--whatsnew' },
    body: html`<div class="whatsnew">${shown.map(n => noteHtml(n, all, !!onOpen))}</div>`,
    actions: [{ label: 'Got it', kind: 'confirm' }],
    onMount(el, { close }) {
      el.addEventListener('click', event => {
        const button = event.target instanceof Element && event.target.closest('[data-whatsnew-open]');
        if (button) { close(); onOpen(button.dataset.whatsnewOpen); }
      });
    }
  });
}

/** On the home screen: show the newest notes once, if they haven't been seen. Resolves true when the sheet opened. */
export async function maybeShowWhatsNew({ onOpen = null } = {}) {
  const notes = await loadNotes();
  if (!notes.length || modalOpen()) return false;   // another dialog (rewards, sign-in) first: next visit
  const seen = get(SEEN_KEY);
  if (seen === notes[0].id) return false;
  if (!seen && freshPlayer()) { set(SEEN_KEY, notes[0].id); return false; }   // first launch: the welcome is enough
  return !!openWhatsNew(notes, { onOpen });
}
