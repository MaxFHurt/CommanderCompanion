// Phase 14 batch 56 (agent C), third pass over by-hand cards (ranks ~4,000 and down). All code here; other files have only small hook lines.
//  - Soaring Lightbringer: "Whenever you attack a player" (once for each player attacked by creatures; planeswalker-only attacks do not count) and
//    "create a 1/1 … token that's tapped and attacking that player".
//  - Barrowgoyf: "you may mill that many cards. If you do, you may put a creature card from among them into your hand." (that many = the combat damage dealt)
//  - Enter the Infinite: draw your whole library, then put a card from your hand (the drawn cards too) on top of your library; no maximum hand size.
//  - Omnath, Locus of Creation: "SELF deals N damage to each opponent and each planeswalker you don't control."
import { locateCardInGame, moveCard } from './effects.js';
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

export const QUICK_B166C = /^(?:[A-Z][\w',-]*(?: [\w',-]+)*|this creature|it) deals \d+ damage to each opponent and each planeswalker (?:you don't control|your opponents control)\.?$/;

/** Single-clause reader. */
export function compileB166C(c, reqCount = 0, sourceName = 'This card', compileFn = null) {
  const t = norm(c).replace(/\.$/, '');
  let m;
  if (compileFn && (m = t.match(/^(.+?) deals (\d+) damage to each opponent and each planeswalker (?:you don't control|your opponents control)$/))) {
    if (!/^(?:this creature|it)$/i.test(m[1]) && !(sourceName && String(sourceName).split(/,| \/\/ /)[0].trim() === m[1]) && String(sourceName) !== m[1]) return null;
    const r = compileFn(`This creature deals ${m[2]} damage to each opponent.`, { sourceName });
    const dmg = r?.effects?.[0];
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || dmg.kind !== 'damage-each' || dmg.players !== 'opponents' || dmg.creatures) return null;
    return { effects: [dmg, { ...dmg, players: null, creatures: 'opponents', filter: 'planeswalker' }], requirements: [] };
  }
  return null;
}

export const WORDING_B166C = /^Whenever you attack a player$/i;
export const PROBE_EVENTS_B166C = ['attacked-player'];
export const PROBE_VARIANTS_B166C = [{}];
/** triggers.js: true / false when this batch reads the wording, undefined to leave it to the other readers. */
export function b166cTriggerMatch(game, row, t, event) {
  if (!WORDING_B166C.test(String(t || '').trim())) return undefined;
  // once for each player attacked, and only creatures attacking the player itself count (not a planeswalker or battle)
  return event?.type === 'attacked-player' && event.controllerId === row.player?.playerId && !!event.defenderId && event.defenderId !== event.controllerId && (event.directAttackers || []).length > 0;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB166C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Soaring Lightbringer: the token attacks the player the trigger is about (bindings.defendingPlayer = the event's defender) ----
  if ((m = s.match(/^create (a|an) (\d+\/\d+ [a-z ]*?[A-Z][A-Za-z]+ (?:[a-z]+ )*creature token) that's tapped and attacking that player\.?$/))) {
    const r = c(`Create ${m[1]} ${m[2]}.`);
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length || e.kind !== 'create-token' || Number(e.amount) !== 1 || e.tapped) return null;
    return done([{ kind: 'b166C-attack-token', token: e }]);
  }

  // ---- Barrowgoyf: the mill is optional (a yes/no first); "that many" is the combat damage (the trigger's amount) ----
  if (/^you may mill that many cards\. if you do, you may put a creature card from among them into your hand\.?$/i.test(s)) {
    const r = c('Mill three cards. You may put a creature card from among them into your hand.');
    const d = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || d.kind !== 'dig' || q.kind !== 'dig' || d.amount !== 3 || d.playerBind || d.picks?.length !== 1 || d.picks[0].to !== 'hand' || d.picks[0].filter !== 'creature' || d.picks[0].min !== 0 || d.picks[0].max !== 1 || d.rest?.to !== 'graveyard' || !d.rest.mill) return null;
    const amountExpr = { kind: 'binding', bind: 'eventAmount' };
    return done([{ kind: 'condition', test: 'chosen', bind: 'b166Mill', skip: 1 }, { ...d, amount: 'X', amountExpr }],
      [{ kind: 'yes-no', bind: 'b166Mill', label: 'Mill that many cards?' }, { ...q, amount: 'X', amountExpr, label: 'the cards you mill', ifChosen: 'b166Mill' }]);
  }

  // ---- Enter the Infinite ----
  if (/^draw cards equal to the number of cards in your library, then put a card from your hand on top of your library\. you have no maximum hand size until your next turn\.?$/i.test(s)) {
    const d = c('Draw cards equal to the number of cards in your library.'), h = c('You have no maximum hand size until your next turn.');
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.effects[0].scope !== 'you' || d.requirements.length || !ok(h) || h.effects.length !== 1 || h.effects[0].kind !== 'b117B-no-max-hand' || h.requirements.length) return null;
    const amount = d.effects[0].amount;
    return done([d.effects[0], { kind: 'b166C-hand-top', bind: 'b166Top' }, h.effects[0]],
      [{ kind: 'hand-card', bind: 'b166Top', filter: '', plusDrawAmount: amount, label: 'a card to put on top of your library' }]);
  }
  return null;
}

/** Effect applier: true when handled. */
export function applyB166C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (k === 'b166C-hand-top') {
    const p = (game.players || []).find(q => q.playerId === controllerId);
    if (!p) return true;
    const id = bindings[effect.bind];
    if (!id) {
      if (p.deck.hand.length) throw new Error('Choose a card from your hand to put on top of your library.');
      return true;
    }
    if (!p.deck.hand.some(x => x.instanceId === id)) throw new Error('The chosen card is no longer in your hand.');
    moveCard(game, id, 'library', { position: 'top', onEvent: emit });
    notes.push(`${p.displayName} puts a card from their hand on top of their library.`);
    return true;
  }
  if (k === 'b166C-attack-token') {
    const defId = bindings.defendingPlayer, def = (game.players || []).find(q => q.playerId === defId);
    run([{ ...effect.token, tapped: true }]);
    const id = (bindings.lastCreated || []).slice(-1)[0], cs = game.combatState;
    if (id && def && cs && Array.isArray(cs.attackers) && /combat|attackers|blockers/.test(String(game.phase))) {
      cs.attackers.push({ playerId: controllerId, instanceId: id, defenderId: defId, targetId: null, blocksConfirmed: false });
      if (!(cs.defenders || []).includes(defId)) cs.defenders = [...(cs.defenders || []), defId];
      const tok = locateCardInGame(game, id)?.card;
      if (tok) { tok.attacking = defId; tok.attackedTurn = game.turnNumber; }
      notes.push(`The token enters tapped and attacking ${def.displayName}.`);
    }
    return true;
  }
  return false;
}
