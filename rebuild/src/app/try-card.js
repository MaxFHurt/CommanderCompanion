// Try a card (owner, 28 Dec 2026: "an easy way for you to set up Deadpool with a creature you choose"): a two-player Free Play
// game on this device with exactly the cards picked, against the practice bot. Each side starts with two of every basic land;
// the libraries hold only basic lands, so nothing else gets in the way. No commanders, and nothing is recorded in the profile.
//
// buildTryGame({ cards: [{ name, place }], definitions }) → game, already past the opening hands.

import { createGame, keepHand } from '../game/setup.js';
import { applyEdit } from '../game/edits.js';
import { settle } from '../game/flow.js';
import { definitionsFor } from '../data/card-cache.js';

export const TRY_START = Object.freeze([{ name: 'Deadpool, Trading Card', place: 'my-hand' }]);
/** place → [label, seat, zone] */
export const TRY_PLACES = Object.freeze({
  'my-hand': ['Your hand', 0, 'hand'], 'my-battlefield': ['Your battlefield', 0, 'battlefield'], 'my-graveyard': ['Your graveyard', 0, 'graveyard'],
  'their-battlefield': ['Opponent\'s battlefield', 1, 'battlefield'], 'their-hand': ['Opponent\'s hand', 1, 'hand'], 'their-graveyard': ['Opponent\'s graveyard', 1, 'graveyard']
});
const BASICS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
const KEY = 'cc_try_card_v1';
const same = (d, name) => [d.name, d.combinedName].some(n => String(n || '').toLowerCase() === name.toLowerCase());

/** The last setup used on this device (Deadpool in hand the first time). */
export function loadTrySetup(storage = globalThis.localStorage) {
  try {
    const rows = JSON.parse(storage.getItem(KEY));
    if (Array.isArray(rows)) return rows.filter(r => r?.name && TRY_PLACES[r.place]).map(r => ({ name: String(r.name), place: r.place }));
  } catch { /* first time, or unreadable */ }
  return TRY_START.map(r => ({ ...r }));
}
export function saveTrySetup(cards, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify(cards.map(({ name, place }) => ({ name, place })))); } catch { /* only a convenience */ }
}

/** Loads the card data for a setup; throws with the names that were not found. */
export async function tryDefinitions(cards) {
  const names = [...new Set([...BASICS, ...cards.map(c => c.name)])];
  const { definitions, missing } = await definitionsFor(names);
  if (missing.length) throw new Error(`These cards could not be loaded: ${missing.join(', ')}. Check the connection and try again.`);
  return definitions;
}

export function buildTryGame({ cards, definitions }) {
  const defs = {};
  for (const d of definitions) { const { legalities, printing, language, ...slim } = d; defs[d.definitionId] = slim; }
  const find = name => Object.values(defs).find(d => same(d, name));
  const manifest = BASICS.map(n => ({ definitionId: find(n).definitionId, quantity: 12 }));
  const game = createGame({
    mode: 'freeplay', firstPlayer: 0, definitions: defs,
    players: [{ name: 'You', manifest, deckName: 'Try a card' }, { name: 'Practice bot', manifest, deckName: 'Try a card', bot: true }]
  });
  game.tryCard = true;
  for (const p of game.players) {
    const hand = p.deck.hand.splice(0);
    for (const c of hand) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
    keepHand(game, p.playerId, []);
  }
  const add = (seat, name, zone) => {
    const p = game.players[seat], before = new Set(p.deck.battlefield.map(c => c.instanceId));
    applyEdit(game, { kind: 'add-card', playerId: p.playerId, definition: find(name), zone }, 'Setup');
    for (const c of p.deck.battlefield) if (!before.has(c.instanceId)) { c.enteredTurn = 0; c.controlSinceTurn = 0; }   // it was already there: no summoning sickness
  };
  for (const seat of [0, 1]) for (const n of BASICS) { add(seat, n, 'battlefield'); add(seat, n, 'battlefield'); }
  // The battlefield last, one at a time: a card that asks something as it enters (Deadpool) sees the ones already there.
  const order = c => ({ graveyard: 0, hand: 1, battlefield: 2 })[TRY_PLACES[c.place][2]];
  for (const c of [...cards].sort((a, b) => order(a) - order(b))) { const [, seat, zone] = TRY_PLACES[c.place]; add(seat, c.name, zone); }
  settle(game);
  return game;
}
