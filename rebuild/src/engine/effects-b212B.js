// Card rules batch 102 (agent B, seventh pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves
// are asked by gatherB212B (hooked in ops.js).
//  Yorion, Sky Nomad; Filigree Vector; Blatant Thievery; Gyruda, Doom of Depths; Verity Circle; Agility Bobblehead;
//  Call the Spirit Dragons; Death Kiss; Captain Howler, Sea Scourge; Faramir, Prince of Ithilien; Alania, Divergent Storm.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { canTarget } from '../game/requirements.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '').toLowerCase();
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(String(d?.typeLine || '').split('//')[0].split('\u2014')[0]);
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const COLORS = ['W', 'U', 'B', 'R', 'G'];
const COLOR_WORD = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const evenCreature = (game, c) => { const d = definitionFor(game, c); return isType(d, 'Creature') && Number(d?.manaValue ?? d?.cmc ?? 0) % 2 === 0; };
const isDragon = (game, c) => { const d = definitionFor(game, c); return /\bDragon\b/.test(String(d?.typeLine || '').split('//')[0].split('\u2014').slice(1).join(' ')) || /(?:^|\n)\s*Changeling\b/.test(String(d?.oracleText || '')); };

const BOBBLE = { kind: 'b101-n', who: 'you', zone: 'battlefield', alts: [{ types: [], subs: ['bobblehead'] }], adj: [] };
const ALANIA = "if it's the first instant spell, the first sorcery spell, or the first otter spell other than alania you've cast this turn, ";

/** Whole-text readers. Returns a compile result or null. */
export function wholeB212B(text, compileFn, sourceName = '') {
  const s = norm(text);
  if (!s) return null;
  const me = String(sourceName || '').toLowerCase();
  if (s === 'exile any number of other nonland permanents you own and control. return those cards to the battlefield at the beginning of the next end step')
    return done([{ kind: 'b212B-yorion', bind: 'pickB212B' }]);
  if (s === 'put a +1/+1 counter on each of any number of target creatures and a charge counter on each of any number of target artifacts') {
    const count = (bind, counter) => ({ kind: 'b101-each-bound', bind, effects: [{ kind: 'counter', bind: '__each', counter, amount: 1 }] });
    const many = (bind, what) => ({ kind: 'multi-target', bind, scope: `target ${what}`, min: 0, max: 99, label: `Choose any number of ${what}s` });
    return done([count('multiB212Bc', '+1/+1'), count('multiB212Ba', 'charge')], [many('multiB212Bc', 'creature'), many('multiB212Ba', 'artifact')]);
  }
  if (s === 'for each opponent, gain control of target permanent that player controls')
    return done([{ kind: 'b212B-thievery', bind: 'perOppB212B' }], [{ kind: 'per-opponent-up-to-one', bind: 'perOppB212B', filter: 'permanent', label: 'A permanent for each opponent' }]);
  if (s === 'each player mills four cards. put a creature card with an even mana value from among the milled cards onto the battlefield under your control')
    return done([{ kind: 'b212B-gyruda', bind: 'pickB212B' }]);
  if (/^if it isn't being declared as an attacker, (?:you may )?draw a card$/.test(s) && me === 'verity circle')
    return compileFn('You may draw a card.', { sourceName });
  if (s === 'up to x target creatures you control each gain haste until end of turn and can\'t be blocked this turn except by creatures with haste, where x is the number of bobbleheads you control as you activate this ability')
    return done([{ kind: 'b101-each-bound', bind: 'multiB212B', effects: [{ kind: 'grant-keyword', bind: '__each', keyword: 'haste', enabled: true, expires: 'cleanup' }, { kind: 'combat-restriction', bind: '__each', restriction: 'cant-be-blocked-except-haste', expires: 'cleanup' }] }],
      [{ kind: 'multi-target', bind: 'multiB212B', scope: 'target creature you control', min: 0, max: 'X', xExpr: BOBBLE, label: 'Up to X creatures you control' }]);
  if (s === 'for each color, put a +1/+1 counter on a dragon you control of that color. if you put +1/+1 counters on five dragons this way, you win the game')
    return done([{ kind: 'b212B-spirit-dragons', bind: 'pickB212B' }]);
  if (s === 'goad up to x target creatures your opponents control' && me === 'death kiss')
    return done([{ kind: 'b101-each-bound', bind: 'multiB212B', effects: [{ kind: 'goad', bind: '__each' }] }],
      [{ kind: 'multi-target', bind: 'multiB212B', scope: "target creature you don't control", min: 0, max: 'X', label: 'Up to X creatures your opponents control' }]);
  if (s === 'target creature gets +2/+0 until end of turn for each card discarded this way. whenever that creature deals combat damage to a player this turn, you draw a card')
    return done([{ kind: 'b212B-howler', bind: 'targetB212B' }], [{ kind: 'target', bind: 'targetB212B', scope: 'target creature', label: 'target creature' }]);
  if (s === "choose an opponent. at the beginning of that player's next end step, you draw a card if they didn't attack you that turn. otherwise, create three 1/1 white human soldier creature tokens") {
    const draw = compileFn('Draw a card.', { sourceName }), make = compileFn('Create three 1/1 white Human Soldier creature tokens.', { sourceName });
    if (!draw?.supported || !make?.supported) return null;
    return done([{ kind: 'b212B-faramir', playerBind: 'playerB212B', draw: draw.effects, make: make.effects }], [{ kind: 'player', bind: 'playerB212B', scope: 'opponent', label: 'an opponent', notTargeted: true }]);
  }
  if (s === `${ALANIA}you may have target opponent draw a card. if you do, copy that spell. you may choose new targets for the copy`) {
    const copy = compileFn('Copy that spell. You may choose new targets for the copy.', { sourceName });
    if (!copy?.supported || copy.requirements.length) return null;
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayDoB212B', skip: 1 + copy.effects.length }, { kind: 'b212B-opp-draws', playerBind: 'playerB212B' }, ...copy.effects],
      [{ kind: 'player', bind: 'playerB212B', scope: 'opponent', label: 'target opponent' }, { kind: 'yes-no', bind: 'mayDoB212B', label: 'Have that opponent draw a card and copy the spell?' }]);
  }
  return null;
}

// ---- turn tallies (triggers.js tallyTurn) ----
/** Who attacked whom this turn (Faramir), and what each player cast this turn (Alania). */
export function tallyB212B(game, event) {
  const turn = Number(game.turnNumber || 0);
  if (event?.type === 'attacks' && event.defenderId && !event.targetId) {
    if (game.attackedB212B?.turn !== turn) game.attackedB212B = { turn, pairs: {} };
    game.attackedB212B.pairs[`${event.controllerId}>${event.defenderId}`] = true;
  }
  if (event?.type === 'spell-cast' && event.controllerId) {
    if (game.castB212B?.turn !== turn) game.castB212B = { turn, by: {} };
    const d = game.cardDefinitions?.[event.definitionId || locateCardInGame(game, event.sourceId)?.card?.definitionId];
    const typeLine = String(event.typeLine || d?.typeLine || '').split('//')[0];
    const [types, subs = ''] = typeLine.split('\u2014');
    (game.castB212B.by[event.controllerId] ||= []).push({ id: event.sourceId, instant: /\bInstant\b/.test(types), sorcery: /\bSorcery\b/.test(types),
      otter: (/\bOtter\b/.test(subs) || /(?:^|\n)\s*Changeling\b/.test(String(d?.oracleText || ''))) && d?.name !== 'Alania, Divergent Storm' });
  }
}

/** Alania's intervening "if it's the first …": null when the ability is not that line. */
export function alaniaB212B(game, effect, event) {
  if (!norm(effect).startsWith(ALANIA)) return null;
  if (game.castB212B?.turn !== Number(game.turnNumber || 0)) return false;
  const list = game.castB212B.by[event.controllerId] || [], at = list.findIndex(x => x.id === event.sourceId);
  if (at < 0) return false;
  return ['instant', 'sorcery', 'otter'].some(k => list[at][k] && !list.slice(0, at).some(x => x[k]));
}

/** Verity Circle's "if it isn't being declared as an attacker": true when this tap was the attack declaration. */
export const attackTapB212B = (effect, event) => event?.type === 'tapped' && !!event.attacking && /^if it isn't being declared as an attacker,/i.test(String(effect || '').replace(/\u2019/g, "'"));

// ---- choices made as it resolves (ops.js) ----
const yorionRows = (game, me, sourceId) => (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => {
  const h = onField(game, c.instanceId);
  return h && c.instanceId !== sourceId && ctrlOf(h) === me && (c.ownerId || h.player.playerId) === me && !c.phasedOut && !isType(definitionFor(game, c), 'Land');
});
const dragonsOf = (game, me, color) => (game.players || []).flatMap(p => (p.deck.battlefield || []).filter(c => (c.controllerId || p.playerId) === me && !c.phasedOut && isDragon(game, c) && (definitionFor(game, c)?.colors || []).includes(color)));

export function gatherB212B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b212B-'))) {
    const source = top.name || top.sourceName || 'Card', me = you.playerId;
    const opt = (c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: sub || d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const base = { playerId: me, cancellable: false, source, title: source };
    if (e.kind === 'b212B-yorion') {
      const rows = yorionRows(game, me, bindings.sourceId).map(c => opt(c));
      bindings[e.bind] = rows.length ? ask('b212B:yorion', () => ({ ...base, kind: 'choose-many', prompt: 'Exile any number of other nonland permanents you own and control.', options: rows, min: 0, max: rows.length })) : [];
    } else if (e.kind === 'b212B-gyruda') {
      // The cards about to be milled are the top four of each library.
      const rows = (game.players || []).filter(p => !p.eliminated).flatMap(p => (p.deck.remainingLibrary || []).slice(0, 4).filter(c => evenCreature(game, c)).map(c => opt(c, `${p.displayName} mills this`)));
      bindings[e.bind] = rows.length > 1 ? ask('b212B:gyruda', () => ({ ...base, kind: 'choose-one', private: true, prompt: 'Put a creature card with an even mana value from among the milled cards onto the battlefield.', options: rows })) : rows[0]?.id || null;
    } else if (e.kind === 'b212B-spirit-dragons') {
      const picks = {};
      for (const color of COLORS) {
        const rows = dragonsOf(game, me, color).map(c => opt(c));
        picks[color] = rows.length > 1 ? ask(`b212B:dragon:${color}`, () => ({ ...base, kind: 'choose-one', prompt: `Put a +1/+1 counter on a ${COLOR_WORD[color]} Dragon you control.`, options: rows })) : rows[0]?.id || null;
      }
      bindings[e.bind] = picks;
    }
  }
}

// ---- effects ----
/** Applies a b212B-* effect. `run(effects, extraBindings)` applies further effects; `emitFx` emits events. */
export function applyB212B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const me = playerOf(game, controllerId);
  if (effect.kind === 'b212B-yorion') {
    const mine = new Set(yorionRows(game, controllerId, bindings.sourceId).map(c => c.instanceId)), gone = [];
    for (const id of [].concat(bindings[effect.bind] || [])) {
      if (!mine.has(id)) continue;
      const h = onField(game, id), n = nameOf(game, h.card);
      moveCard(game, id, 'exile', { onEvent: emitFx });
      notes.push(`${n} is exiled.`);
      if (locateCardInGame(game, id)?.zone === 'exile') gone.push(id);
    }
    if (gone.length) run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'return-ids', fromBind: '__recent', yours: false, tapped: false }], requirements: [] }], { lastCreated: [], lastMoved: gone });
    return;
  }
  if (effect.kind === 'b212B-thievery') {
    const raw = bindings[effect.bind] || {}, src = bindings.sourceId && ((game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card || locateCardInGame(game, bindings.sourceId)?.card);
    for (const [pid, id] of Object.entries(raw)) {
      const h = onField(game, id);
      if (!h || ctrlOf(h) !== pid) continue;
      if (!canTarget(game, h.card, me, src ? definitionFor(game, src) : null)) { notes.push(`${nameOf(game, h.card)} can't be targeted.`); continue; }
      run([{ kind: 'gain-control', bind: '__stealB212B', untilEndOfTurn: false }], { __stealB212B: id });
    }
    return;
  }
  if (effect.kind === 'b212B-gyruda') {
    run([{ kind: 'mill', scope: 'each-player', amount: 4 }]);
    const id = bindings[effect.bind], h = id && locateCardInGame(game, id);
    if (!h || !['graveyard', 'exile'].includes(h.zone) || !evenCreature(game, h.card)) { notes.push('No creature card with an even mana value is put onto the battlefield.'); return; }
    const n = nameOf(game, h.card);
    moveCard(game, id, 'battlefield', { controllerId, onEvent: emitFx });
    notes.push(`${n} enters the battlefield under ${me.displayName}'s control.`);
    return;
  }
  if (effect.kind === 'b212B-spirit-dragons') {
    const picks = bindings[effect.bind] || {}, got = new Set();
    for (const color of COLORS) {
      const id = picks[color];
      if (!id || !dragonsOf(game, controllerId, color).some(c => c.instanceId === id)) continue;
      run([{ kind: 'counter', bind: '__dragonB212B', counter: '+1/+1', amount: 1 }], { __dragonB212B: id });
      got.add(id);
    }
    if (got.size >= 5) run([{ kind: 'game-result', win: true }]);   // five different Dragons
    return;
  }
  if (effect.kind === 'b212B-howler') {
    const id = bindings[effect.bind], h = onField(game, id);
    if (!h) { notes.push('The target is no longer on the battlefield.'); return; }
    const n = Math.max(1, Number(bindings.eventAmount || 1));
    run([{ kind: 'pump', bind: effect.bind, power: 2 * n, toughness: 0, expires: 'cleanup' }]);
    const draw = [{ kind: 'draw', scope: 'you', amount: 1 }];
    const before = (game.delayedTriggers || []).length;
    run([{ kind: 'b128C-watch', ev: 'combat-damage-player', self: true, repeat: true, anyController: true, effects: draw }]);
    const d = (game.delayedTriggers || [])[before];
    if (d) d.when.b128C.selfId = id;   // "that creature", not the Captain
    return;
  }
  if (effect.kind === 'b212B-faramir') {
    const them = playerOf(game, bindings[effect.playerBind]);
    if (!them) return;
    const src = locateCardInGame(game, bindings.sourceId)?.card || null;
    game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: them.playerId, when: { event: 'end-step', whose: 'owner', afterTurn: Number(game.turnNumber || 0) - (game.activePlayerId === them.playerId && game.phase !== 'end' && game.phase !== 'cleanup' ? 1 : 0) },
      effects: [{ kind: 'b212B-faramir-end', who: them.playerId, draw: effect.draw, make: effect.make }], requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: 'Faramir, Prince of Ithilien' }];
    notes.push(`${me.displayName} chooses ${them.displayName}.`);
    return;
  }
  if (effect.kind === 'b212B-faramir-end') {
    const attacked = game.attackedB212B?.turn === Number(game.turnNumber || 0) && !!game.attackedB212B.pairs[`${effect.who}>${controllerId}`];
    run(attacked ? effect.make : effect.draw);
    return;
  }
  if (effect.kind === 'b212B-opp-draws') {
    const them = playerOf(game, bindings[effect.playerBind]);
    if (them) run([{ kind: 'draw', scope: 'you', amount: 1 }], {}, them.playerId);
  }
}
