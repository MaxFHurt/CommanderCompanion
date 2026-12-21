// Phase 14 batch 68 (agent B, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Wing Puncture: "Target creature you control deals damage equal to its power to target creature with flying." (the second target keeps "with/without flying")
//  - Skeletonize: "~ deals 3 damage to target creature. When a creature dealt damage this way dies this turn, create …" (the one creature damaged is "that creature")
//  - Absolving Lammasu: "All suspected creatures are no longer suspected." and "You gain 3 life and suspect up to one target creature an opponent controls."
//  - Scalpelexis: "that player exiles the top four cards of their library. If two or more of those cards have the same name, repeat this process."
//  - Bazaar of Wonders: "counter it if a card with the same name is in a graveyard or a nontoken permanent with the same name is on the battlefield."
//  - Malignant Growth: "that player draws an additional card for each growth counter on this enchantment, then this enchantment deals damage to the player equal to the number of cards they drew this way."
//  - Dance of the Skywise: "Until end of turn, target creature you control becomes a blue Dragon Illusion with base power and toughness 4/4, loses all abilities, and gains flying." (b143B reading plus the second creature type)
//  - The Wretched: "At end of combat, gain control of all creatures blocking this creature for as long as you control this creature."
//  - Scrying Glass: "Choose a number greater than 0 and a color. Target opponent reveals their hand. If that opponent reveals exactly the chosen number of cards of the chosen color, you draw a card."
//  - Sokenzan Renegade: "if a player has more cards in hand than each other player, the player who has the most cards in hand gains control of this creature."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB178B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Wing Puncture: the plain reading with the second target's scope narrowed by its keyword ----
  if ((m = s.match(/^target creature you control deals damage equal to its power to target creature (with|without) (flying|reach)$/i))) {
    const r = c('Target creature you control deals damage equal to its power to target creature.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage-from-selected-creature' || r.requirements.length !== 2 || r.requirements[1].scope !== 'target creature') return null;
    const scope = `target creature ${m[1].toLowerCase()} ${m[2].toLowerCase()}`;
    return done(r.effects, [r.requirements[0], { ...r.requirements[1], scope, label: scope }]);
  }

  // ---- Skeletonize: with exactly one damaged target, "a creature dealt damage this way" is that creature ----
  if ((m = s.match(/^(.+? deals \d+ damage to target creature)\. when a creature dealt damage this way dies this turn, (.+)$/i))) {
    const r = c(`${m[1]}. When that creature dies this turn, ${m[2]}`);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'damage' || r.effects[1].kind !== 'b128C-watch' || r.effects[1].ev !== 'dies' || r.effects[1].bind !== r.effects[0].bind || r.requirements.length !== 1) return null;
    return done(r.effects, r.requirements);
  }

  // ---- Absolving Lammasu ----
  if (/^all suspected creatures are no longer suspected$/i.test(s)) return done([{ kind: 'b178B-unsuspect-all' }]);
  if ((m = s.match(/^you gain (\d+) life and (suspect up to one target creature an opponent controls)$/i))) {
    const a = c(`You gain ${m[1]} life.`), b = c(`${m[2][0].toUpperCase()}${m[2].slice(1)}.`);
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'life' || b.effects.length !== 1 || b.effects[0].kind !== 'suspect' || b.requirements.length !== 1) return null;
    return done([...a.effects, ...b.effects], b.requirements);
  }

  // ---- Scalpelexis ----
  if ((m = s.match(/^that player exiles the top (\w+) cards of their library\. if two or more of those cards have the same name, repeat this process$/i))) {
    const n = { two: 2, three: 3, four: 4, five: 5 }[m[1].toLowerCase()] || Number(m[1]);
    if (!(n >= 2)) return null;
    return done([{ kind: 'b178B-exile-repeat', playerBind: 'eventPlayer', amount: n }]);
  }

  // ---- Bazaar of Wonders ----
  if (/^counter it if a card with the same name is in a graveyard or a nontoken permanent with the same name is on the battlefield$/i.test(s))
    return done([{ kind: 'b178B-same-name-counter' }]);

  // ---- Malignant Growth ----
  if (/^that player draws an additional card for each growth counter on this (?:enchantment|permanent), then this (?:enchantment|permanent) deals damage to the player equal to the number of cards they drew this way$/i.test(s))
    return done([{ kind: 'b178B-growth-draw', counter: 'growth' }]);

  // ---- Dance of the Skywise: the b143B reading of "a blue Dragon with base power and toughness 4/4 …", with the Illusion type added ----
  if ((m = s.match(/^(until end of turn, target creature you control becomes an? (?:white|blue|black|red|green) )([A-Z][a-z]+) ([A-Z][a-z]+)( with base power and toughness \d+\/\d+, loses all abilities, and gains [a-z ]+)$/i))) {
    const r = c(`${m[1]}${m[2]}${m[4]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b143B-becomes' || r.effects[0].subtype !== m[2] || !r.effects[0].loseAbilities || r.requirements.length !== 1) return null;
    if (!CREATURE_TYPES.includes(m[3])) return null;
    return done([{ ...r.effects[0], extraSubtypes: [m[3]] }], r.requirements);
  }

  // ---- The Wretched ----
  if (/^gain control of all creatures blocking this creature for as long as you control this creature$/i.test(s)) return done([{ kind: 'b178B-steal-blockers' }]);

  // ---- Scrying Glass: a number above 0 and a colour are chosen first; the opponent's hand is checked at once ----
  if (/^choose a number greater than 0 and a colou?r\. target opponent reveals their hand\. if that opponent reveals exactly the chosen number of cards of the chosen colou?r, you draw a card$/i.test(s)) {
    return done([{ kind: 'b178B-scrying-glass', playerBind: 'player0', numBind: 'numB178B', colorBind: 'colB178B' }],
      [{ kind: 'number', bind: 'numB178B', label: 'Choose a number greater than 0', min: 1, max: 99 }, { kind: 'color', bind: 'colB178B', includeColorless: false, label: 'Choose a color' }, { kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);
  }

  // ---- Sokenzan Renegade ----
  if (/^if a player has more cards in hand than each other player, the player who has the most cards in hand gains control of this creature$/i.test(s))
    return done([{ kind: 'b178B-most-hand-control' }]);

  return null;
}

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, card) => String(definitionFor(game, card)?.name || '').trim().toLowerCase();

export function applyB178B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b178B-')) return false;

  if (k === 'b178B-unsuspect-all') {
    let n = 0;
    for (const p of game.players || []) for (const card of p.deck?.battlefield || []) {
      if (!card.suspected) continue;
      card.suspected = false;
      card.temporaryEffects = (card.temporaryEffects || []).filter(e => !e?.suspect);
      n++;
    }
    notes.push(n ? `${n} creature${n === 1 ? ' is' : 's are'} no longer suspected.` : 'No creature was suspected.');
    return true;
  }

  if (k === 'b178B-exile-repeat') {
    const p = playerOf(game, bindings[effect.playerBind]);
    if (!p) { notes.push('No player to exile cards from.'); return true; }
    for (let round = 0; round < 200; round++) {
      const names = [];
      for (let i = 0; i < effect.amount; i++) {
        const top = (p.deck.remainingLibrary || [])[0];
        if (!top) break;
        names.push(nameOf(game, top));
        moveCard(game, top.instanceId, 'exile', { onEvent: emit });
      }
      notes.push(`${p.displayName} exiles the top ${names.length} card${names.length === 1 ? '' : 's'} of their library.`);
      if (new Set(names).size === names.length) break;   // no two of those cards share a name: stop
      notes.push('Two or more of those cards have the same name: repeat.');
    }
    return true;
  }

  if (k === 'b178B-same-name-counter') {
    const so = (game.stack || []).find(x => x.id === bindings.eventStackId);
    const spellName = so?.card ? nameOf(game, so.card) : '';
    if (!so || !spellName) { notes.push('That spell is no longer on the stack.'); return true; }
    let hit = false;
    for (const p of game.players || []) {
      if ((p.deck?.graveyard || []).some(cd => nameOf(game, cd) === spellName)) hit = true;
      if ((p.deck?.battlefield || []).some(cd => !cd.token && nameOf(game, cd) === spellName)) hit = true;
    }
    if (!hit) { notes.push('No card with the same name is in a graveyard or on the battlefield: the spell is not countered.'); return true; }
    notes.push(...run([{ kind: 'counter-event-spell' }]));
    return true;
  }

  if (k === 'b178B-growth-draw') {
    const p = playerOf(game, bindings.eventPlayer);
    const src = locateCardInGame(game, bindings.sourceId);
    if (!p || !src) return true;
    const n = Math.max(0, Number(src.card.counters?.[effect.counter] || 0));
    const before = (p.deck.hand || []).length;
    if (n > 0) notes.push(...run([{ kind: 'draw', scope: 'you', amount: n, forPlayerBind: 'eventPlayer' }]));
    const drew = Math.max(0, (playerOf(game, p.playerId).deck.hand || []).length - before);
    if (drew > 0) notes.push(...run([{ kind: 'damage', amount: drew, bind: 'eventPlayer', sourceName: nameOf(game, src.card) }]));
    return true;
  }

  if (k === 'b178B-steal-blockers') {
    const src = locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield') { notes.push('This creature is no longer on the battlefield.'); return true; }
    const ids = [];
    for (const b of Object.values(game.combatState?.blocks || {})) for (const a of b?.assignments || []) if (a.attackerId === src.card.instanceId && a.blockerId && !ids.includes(a.blockerId)) ids.push(a.blockerId);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      bindings.b178BBlocker = id;
      notes.push(...run([{ kind: 'b110-gain-control-while', bind: 'b178BBlocker', mode: 'control' }]));
      n++;
    }
    if (!n) notes.push('No creature was blocking this creature.');
    return true;
  }

  if (k === 'b178B-scrying-glass') {
    const opp = playerOf(game, bindings[effect.playerBind]);
    const want = Math.floor(Number(bindings[effect.numBind]));
    const col = String(bindings[effect.colorBind] || '');
    if (!opp || !(want >= 1) || !/^[WUBRG]$/.test(col)) { notes.push('No number, colour or opponent was chosen.'); return true; }
    const n = (opp.deck.hand || []).filter(cd => (definitionFor(game, cd)?.colors || []).includes(col)).length;
    notes.push(`${opp.displayName} reveals their hand: ${n} card${n === 1 ? '' : 's'} of the chosen color (chosen number ${want}).`);
    if (n === want) notes.push(...run([{ kind: 'draw', scope: 'you', amount: 1 }]));
    return true;
  }

  if (k === 'b178B-most-hand-control') {
    const src = locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield') return true;
    const live = (game.players || []).filter(p => !p.eliminated);
    const sizes = live.map(p => ({ p, n: (p.deck.hand || []).length })).sort((a, b) => b.n - a.n);
    if (sizes.length < 2 || sizes[0].n <= sizes[1].n) { notes.push('No player has more cards in hand than each other player.'); return true; }
    const who = sizes[0].p;
    if (who.playerId === (src.card.controllerId || src.player?.playerId)) { notes.push(`${who.displayName} already controls it.`); return true; }
    notes.push(...run([{ kind: 'gain-control', bind: 'sourceId', controllerId: who.playerId }]));
    return true;
  }

  return false;
}
