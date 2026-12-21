// Phase 14 batch 66 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Worldly Counsel: the "Domain — " ability word in front of a plain instruction (it carries no condition, only the count the instruction uses)
//  - Scholar of Combustion: "Exile up to one target instant or sorcery card from your graveyard. You may cast that card until the end of your next turn."
//    (the trailing duration is moved to the front, the form the engine already reads)
//  - Iwamori of the Open Fist: "Each opponent may put a legendary creature card from their hand onto the battlefield." (b167C-each-put with legendary:true)
//  - Anurid Scavenger: "Sacrifice this creature unless you put a card from your graveyard on the bottom of your library."  (b176C-sac-unless-grave)
//  - Goblin Lyre: flip a coin; win: damage to the target; lose: damage to you equal to the creatures the target's controller controls (b176C-lyre)
//  - Retaliate: "Destroy all creatures that dealt damage to you this turn." (reads game.turnTally.damagePairs)
//  - Vizier of Deferment: "You may exile target creature if it attacked or blocked this turn. Return that card … at the beginning of the next end step."
//  - Hixus, Prison Warden: "If Hixus entered this turn, exile that creature until Hixus leaves the battlefield."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const esc = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isCreatureCard = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]);
const selfWords = sourceName => {
  const n = String(sourceName || '').trim(), short = n.split(',')[0].trim();
  return `(?:this creature|this permanent|this artifact|${[n, short].filter(Boolean).map(esc).join('|') || 'this creature'})`;
};

/** Whole-text reader: returns a compiled result or null. */
export function wholeB176C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const SELF = selfWords(sourceName);

  // ---- Domain —: no condition in the ability word, only the count the instruction reads
  if ((m = s.match(/^domain — (.+)$/i)) && !/\bif\b/i.test(m[1])) {
    const r = c(m[1]);
    return ok(r) ? r : null;
  }

  // ---- Scholar of Combustion: "<sentence>. You may cast that card until the end of your next turn."
  if ((m = s.match(/^(exile up to one target instant or sorcery card from your graveyard\.) you may (cast|play) (that card|it) until the end of your next turn\.?$/i))) {
    const r = c(`${m[1]} Until the end of your next turn, you may ${m[2]} that card.`);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'move-zone' || r.effects[0].to !== 'exile' || r.effects[1].kind !== 'permit-recent' || r.effects[1].until !== 'next-turn' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target') return null;
    return r;
  }

  // ---- Iwamori of the Open Fist
  if ((m = s.match(/^each (?:opponent|other player) may put an? legendary (creature|artifact|enchantment|land) card from their hand onto the battlefield\.?$/i))) {
    const r = c(`Each other player may put a ${m[1]} card from their hand onto the battlefield.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b167C-each-put' || !r.effects[0].others || r.requirements.length !== 1) return null;
    return done([{ ...r.effects[0], legendary: true }], [{ ...r.requirements[0], legendary: true }]);
  }

  // ---- Anurid Scavenger
  if ((m = s.match(new RegExp(`^sacrifice ${SELF} unless you put an? (?:(artifact|creature|land|enchantment|instant|sorcery) )?card from your graveyard on (the bottom|top) of your library\\.?$`, 'i')))) {
    const bind = 'sacGraveB176C', filter = (m[1] || '').toLowerCase(), to = /top/i.test(m[2]) ? 'top' : 'bottom';
    return done([{ kind: 'b176C-sac-unless-grave', bind, position: to }],
      [{ kind: 'graveyard-multi', bind, filter, max: 1, min: 0, label: `${filter ? `a ${filter}` : 'a'} card from your graveyard to put on the ${to} of your library (choose none to sacrifice it)` }]);
  }

  // ---- Goblin Lyre
  if ((m = s.match(new RegExp(`^flip a coin\\. if you win the flip, ${SELF} deals damage to target opponent or planeswalker equal to the number of creatures you control\\. if you lose the flip, ${SELF} deals damage to you equal to the number of creatures that opponent or that planeswalker's controller controls\\.?$`, 'i')))) {
    const r = c('This artifact deals 1 damage to target opponent or planeswalker.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.effects[0].bind !== 'target0' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'b176C-lyre', bind: 'target0', sourceName: r.effects[0].sourceName }], r.requirements);
  }

  // ---- Retaliate
  if (/^destroy all creatures that dealt damage to you this turn\.?$/i.test(s)) return done([{ kind: 'b176C-destroy-hurters' }]);

  // ---- Vizier of Deferment
  if (/^you may exile target creature if it attacked or blocked this turn\. return that card to the battlefield under its owner's control at the beginning of the next end step\.?$/i.test(s)) {
    const r = c("You may exile target creature. Return that card to the battlefield under its owner's control at the beginning of the next end step.");
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'condition' || r.effects[0].test !== 'chosen' || r.effects[1].kind !== 'exile' || r.effects[2].kind !== 'delay'
      || r.requirements.length !== 2 || r.requirements[1].kind !== 'target' || r.effects[1].bind !== r.requirements[1].bind) return null;
    const bind = r.effects[1].bind;
    return done([{ ...r.effects[0], skip: 4 }, { kind: 'b176C-if-combatant', bind, skip: 3 }, r.effects[1], { kind: 'b176C-set-moved', bind }, r.effects[2]], r.requirements);
  }

  // ---- Hixus, Prison Warden
  if (new RegExp(`^if ${SELF} entered this turn, exile that creature until ${SELF} leaves the battlefield\\.?$`, 'i').test(s)) {
    const r = c('Exile that creature until this creature leaves the battlefield.');
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'exile' || !r.effects[0].untilLeaves || r.effects[0].bind !== 'thatCard') return null;
    return done([{ kind: 'b176C-if-entered', skip: 1 }, r.effects[0]]);
  }
  return null;
}

/** Apply a b176C-* effect; returns true when handled. */
export function applyB176C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b176C-')) return false;
  const nm = c => definitionFor(game, c)?.name || 'a card';
  const pushNotes = r => { if (Array.isArray(r)) notes.push(...r); };
  const me = (game.players || []).find(p => p.playerId === controllerId);

  if (k === 'b176C-sac-unless-grave') {
    const id = [].concat(bindings[effect.bind] || []).filter(x => typeof x === 'string')[0];
    const hit = id && locateCardInGame(game, id);
    if (hit && hit.zone === 'graveyard' && hit.player?.playerId === controllerId) {
      moveCard(game, id, 'library', { position: effect.position, onEvent: emit });
      notes.push(`${me?.displayName || 'You'} put ${nm(hit.card)} on the ${effect.position} of their library to keep it.`);
      return true;
    }
    pushNotes(run([{ kind: 'sacrifice', bind: 'sourceId', soft: true }]));
    return true;
  }

  if (k === 'b176C-lyre') {
    const tid = bindings[effect.bind], th = tid && locateCardInGame(game, tid);
    const tp = (game.players || []).find(p => p.playerId === tid);
    if (!tp && (!th || th.zone !== 'battlefield')) throw new Error('The damage target is no longer legal.');
    const holder = tp ? tp.playerId : (th.card.controllerId || th.player?.playerId);   // last-known controller read before any damage
    const count = pid => (game.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p }))).filter(x => (x.c.controllerId || x.p.playerId) === pid && isCreatureCard(game, x.c)).length;
    const mine = count(controllerId), theirs = count(holder);
    pushNotes(run([{ kind: 'flip-coin' }]));
    if (bindings.coinWon) pushNotes(run([{ kind: 'damage', amount: mine, bind: effect.bind, sourceName: effect.sourceName }]));
    else pushNotes(run([{ kind: 'damage', amount: theirs, toController: true, sourceName: effect.sourceName }]));
    return true;
  }

  if (k === 'b176C-destroy-hurters') {
    const TT = game.turnTally?.turn === game.turnNumber ? game.turnTally : {};
    const ids = new Set();
    for (const [key, v] of Object.entries(TT.damagePairs || {})) { const [src, to] = key.split('>'); if (to === controllerId && Number(v) > 0) ids.add(src); }
    const hit = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (ids.has(c.instanceId) && isCreatureCard(game, c)) hit.push(c.instanceId);   // chosen before any is destroyed
    for (const id of hit) { bindings.__hurterB176C = id; pushNotes(run([{ kind: 'destroy', bind: '__hurterB176C' }])); }
    if (!hit.length) notes.push('No creature that dealt damage to you this turn is on the battlefield.');
    return true;
  }

  if (k === 'b176C-if-combatant') {
    const hit = bindings[effect.bind] && locateCardInGame(game, bindings[effect.bind]);
    const t = game.turnNumber;
    if (!hit || hit.zone !== 'battlefield' || !(hit.card.attackedTurn === t || hit.card.blockedTurn === t || hit.card.attacking || hit.card.blocking)) {
      bindings.skipEffects = effect.skip || 0; notes.push('It did not attack or block this turn: nothing happens.');
    }
    return true;
  }

  if (k === 'b176C-set-moved') {
    const hit = bindings[effect.bind] && locateCardInGame(game, bindings[effect.bind]);
    bindings.lastMoved = hit && hit.zone === 'exile' ? [bindings[effect.bind]] : ['__none__'];   // never fall back to the trigger's own card
    return true;
  }

  if (k === 'b176C-if-entered') {
    const hit = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield' || hit.card.enteredTurn !== game.turnNumber) { bindings.skipEffects = effect.skip || 0; notes.push('It did not enter this turn: nothing happens.'); }
    return true;
  }
  return false;
}
