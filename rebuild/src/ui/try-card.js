// "Try a card" (Free Play): pick any cards, say where each one starts, and play them against the practice bot. src/app/try-card.js builds the game.

import { html, setHtml, on, $ } from './dom.js';
import { openModal, confirmDialog } from './modal.js';
import { toast } from './toast.js';
import { routePanel, routePanels } from './route-kit.js';
import { pickOne } from './game/card-modals.js';
import { searchCards } from '../data/card-api.js';
import { loadRecord } from '../data/store.js';
import { GAME_SAVE_KEY } from '../game/save-keys.js';
import { startLocalSession } from '../app/session.js';
import { go } from '../app/router.js';
import { TRY_PLACES, loadTrySetup, saveTrySetup, tryDefinitions, buildTryGame } from '../app/try-card.js';

export function openTryCard() {
  const cards = loadTrySetup();
  let found = [], busy = false;
  const listHtml = () => cards.length
    ? cards.map((c, i) => html`<button type="button" class="option" data-place="${i}"><span><strong>${c.name}</strong><small>${TRY_PLACES[c.place][0]}</small></span><span class="option__end">Change</span></button>`)
    : html`<p class="muted">No cards yet. Search for one to add it.</p>`;
  const places = extra => [...Object.entries(TRY_PLACES).map(([id, [label]]) => [id, label]), ...extra];
  openModal({
    title: 'Try a card', route: { w: 1160, h: 570, ph: 398, cls: 'modal--try' },
    body: routePanels([
      routePanel('Starting cards', html`<div class="option-list" data-cards>${listHtml()}</div><p class="route-note">You play the practice bot. Both sides start with ten basic lands.</p>`, 'route-panel--list'),
      routePanel('Add a card', html`<div class="row"><input class="input" data-q type="search" placeholder="Card name" aria-label="Card name" autocomplete="off"><button type="button" class="btn" data-go>Search</button></div><div class="option-list" data-results><p class="muted">For example, a creature for Deadpool to trade text boxes with.</p></div>`, 'route-panel--form')
    ]),
    actions: [
      { label: 'Back', kind: 'cancel' },
      { label: 'Start', kind: 'confirm', id: 'tryStart', onClick: async ({ close }) => {
        if (busy) return;
        if (!cards.length) return toast('Add at least one card.');
        busy = true;
        try {
          const saved = await loadRecord(GAME_SAVE_KEY).catch(() => null);
          if (saved && saved.status !== 'complete' && !saved.tryCard && !(await confirmDialog({ title: 'Replace saved game?', message: 'You have an unfinished game on this device. Trying a card replaces it.', confirmLabel: 'Replace it', danger: true }))) return;
          toast('Loading cards…');
          const game = buildTryGame({ cards, definitions: await tryDefinitions(cards) });
          saveTrySetup(cards);
          close();
          startLocalSession(game);
          go('game');
        } catch (error) {
          console.warn(error);
          toast(error.message || 'The game could not be started.', { bad: true, ms: 5000 });
        } finally { busy = false; }
      } }
    ],
    onMount(el) {
      const results = $('[data-results]', el), redraw = () => { saveTrySetup(cards); setHtml($('[data-cards]', el), listHtml()); };
      const run = async () => {
        const q = $('[data-q]', el).value.trim();
        if (q.length < 2) return toast('Type at least two letters.');
        setHtml(results, html`<p class="muted">Searching…</p>`);
        try {
          found = (await searchCards(q, { allPrintings: false })).slice(0, 40);
          setHtml(results, found.length ? found.map((d, i) => html`<button type="button" class="option" data-add="${i}"><span><strong>${d.name}</strong><small>${d.typeLine}</small></span></button>`) : html`<p class="muted">No cards found.</p>`);
        } catch { setHtml(results, html`<p class="muted">The card catalog could not be reached. Check the connection and try again.</p>`); }
      };
      on(el, 'click', '[data-go]', run);
      $('[data-q]', el).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
      on(el, 'click', '[data-add]', (e, b) => {
        const name = found[Number(b.dataset.add)].name;
        pickOne(`Where does ${name} start?`, places([]), place => { cards.push({ name, place }); redraw(); });
      });
      on(el, 'click', '[data-place]', (e, b) => {
        const i = Number(b.dataset.place);
        pickOne(cards[i].name, places([['remove', 'Take it out']]), place => { if (place === 'remove') cards.splice(i, 1); else cards[i].place = place; redraw(); });
      });
    }
  });
}
