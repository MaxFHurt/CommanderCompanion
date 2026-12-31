// Phase 14 batch 92 (agent A, sixth pass). All code here; other files have only hook lines.
//  - Fire Nation Palace: "Target creature you control gains firebending N until end of turn."
//  - Not Dead After All: the granted death trigger returns the creature tapped and gives it a Wicked Role.
//  - Silkguard / Crackle with Power: up to X targets.
//  - Emeria Shepherd: the returned card may go to the battlefield instead if the entering land is a Plains.
//  - Combustible Gearhulk / Palantír of Orthanc / Charismatic Conqueror: an opponent decides.
//  - Skrelv / The Black Gate: a creature can't be blocked by creatures of a colour / of a player this turn.
//  - Karlach / Scourge of the Throne: extra combat after "untap all attacking creatures".
//  - Will of the Abzan: each chosen opponent sacrifices a creature with their greatest power and loses 3 life.
//  - Earthbender Ascension: the fourth quest counter's reflexive trigger.
//  - Hit the Mother Lode: Treasures for the difference after discovering.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { candidatesFor } from '../game/requirements.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const def = (game, c) => definitionFor(game, c);
const nameOf = (game, c) => def(game, c)?.name || 'a card';
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const headOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const isCreature = d => /\bCreature\b/.test(headOf(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const controllerOf = h => h.card.controllerId || h.player?.playerId;
const fieldOf = (game, pid) => (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut && (c.controllerId || p.playerId) === pid));
const living = game => (game.players || []).filter(p => !p.eliminated);
const WICKED = 'Return it to the battlefield tapped under its owner\'s control, then create a Wicked Role token attached to it';
const COLOR_WORD = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** Whole-text reader: returns a compiled result or null. Every pattern is one card's whole wording. */
export function wholeB202A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || ''), short = full.split(',')[0].trim();
  const l = s.toLowerCase();
  const multi = (bind, scope, min, max, label) => ({ kind: 'multi-target', bind, scope, min, max, label });
  /** The single target requirement of "Destroy <what>." with our own bind. */
  const target = (what, bind) => {
    const r = c(`Destroy ${what}.`), q = r?.requirements?.[0];
    return ok(r) && r.requirements.length === 1 && q.kind === 'target' ? { ...q, bind } : null;
  };
  let m;

  if ((m = s.match(/^target creature you control gains firebending (\d+) until end of turn$/i))) {
    const r = c('Target creature you control gains haste until end of turn.'), e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'grant-keyword') return null;
    return done([{ ...e, keyword: `firebending ${m[1]}` }], r.requirements);
  }

  if ((m = s.match(/^until end of turn, target creature you control gains "when this creature dies, return it to the battlefield tapped under its owner's control, then create a wicked role token attached to it\.?"$/i))) {
    const q = target('target creature you control', 'targetB202A');
    return q ? done([{ kind: 'grant-text', bind: q.bind, texts: [`When this creature dies, ${WICKED.charAt(0).toLowerCase()}${WICKED.slice(1)}.`], until: 'turn' }], [q]) : null;
  }
  if (l === WICKED.toLowerCase()) return done([{ kind: 'b202A-return-tapped' }, { kind: 'b116B-role', role: 'wicked', hostBind: 'b202Areturned' }]);

  if (l === 'put a +1/+1 counter on each of up to x target creatures you control. auras, equipment, and modified creatures you control gain hexproof until end of turn')
    return done([{ kind: 'b202A-counters-many', bind: 'multiB202A' }, { kind: 'b202A-hexproof-modified' }], [multi('multiB202A', 'target creature you control', 0, 'X', 'Choose up to X creatures you control')]);

  if ((m = l.match(/^(.+?) deals five times x damage to each of up to x targets$/)) && (m[1] === full.toLowerCase() || m[1] === 'this spell'))
    return done([{ kind: 'b202A-crackle', bind: 'multiB202A', sourceName }], [multi('multiB202A', 'any target', 0, 'X', 'Choose up to X targets')]);

  if (/^(?:you may )?return target nonland permanent card from your graveyard to your hand\. if that land is a plains, you may return that nonland permanent card to the battlefield instead$/i.test(s)) {
    const r = c('Return target nonland permanent card from your graveyard to your hand.'), e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'return-from-graveyard' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target') return null;
    return done([{ kind: 'b202A-emeria', bind: e.bind }], r.requirements);
  }

  if (l === 'target opponent may have you draw three cards. if the player doesn\'t, you mill three cards, then this creature deals damage to that player equal to the total mana value of those cards')
    return done([{ kind: 'b202A-offer-draw', playerBind: 'playerB202A', draw: 3, punish: 'damage', sourceName }], [{ kind: 'player', bind: 'playerB202A', scope: 'opponent', label: 'Target opponent' }]);
  if ((m = s.match(/^put an influence counter on (.+?) and scry 2\. then target opponent may have you draw a card\. if that player doesn't, you mill x cards, where x is the number of influence counters on \1, and that player loses life equal to the total mana value of those cards$/i)) && m[1].toLowerCase() === full.toLowerCase()) {
    const a = c(`Put an influence counter on ${m[1]} and scry 2.`);
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'counter' || a.effects[0].bind !== 'sourceId' || a.effects[1].kind !== 'scry') return null;
    return done([...a.effects, { kind: 'b202A-offer-draw', playerBind: 'playerB202A', draw: 1, punish: 'life', fromCounter: 'influence', sourceName }],
      [...a.requirements, { kind: 'player', bind: 'playerB202A', scope: 'opponent', label: 'Target opponent' }]);
  }
  if ((m = s.match(/^(?:they may )?(?:they )?tap that permanent\. if they don't, you (create a 1\/1 white vampire creature token with lifelink)$/i))) {
    const a = c(`${cap(m[1])}.`);
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'create-token' && !a.requirements.length ? done([{ kind: 'b202A-tap-or', otherwise: a.effects[0] }]) : null;
  }

  if (l === "choose a color. another target creature you control gains toxic 1 and hexproof from that color until end of turn. it can't be blocked by creatures of that color this turn") {
    const r = c('Choose a color. Another target creature you control gains protection from the chosen color until end of turn.');
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'b110-grant-protection-choice' || r.requirements.length !== 2) return null;
    return done([{ kind: 'b202A-skrelv', bind: e.bind, colorBind: e.colorBind }], r.requirements);
  }
  if (l === "choose a player with the most life or tied for most life. target creature can't be blocked by creatures that player controls this turn") {
    const q = target('target creature', 'targetB202A');
    return q ? done([{ kind: 'b202A-black-gate', bind: q.bind }], [q]) : null;
  }

  if (l === "if it's the first combat phase of the turn, untap all attacking creatures. they gain first strike until end of turn. after this phase, there is an additional combat phase") {
    const a = c('Untap all attacking creatures. After this phase, there is an additional combat phase.');
    if (!ok(a) || a.effects.length !== 2 || a.effects[1].kind !== 'extra-combat') return null;
    return done([{ kind: 'condition', test: 'b114-first-combat', iv: true, skip: 3 }, a.effects[0], { kind: 'grant-keyword-each', scope: 'all', filter: 'creature|attacking', expires: 'cleanup', keyword: 'first strike' }, a.effects[1]]);
  }
  if (l === "if it's attacking the player with the most life or tied for most life, untap all attacking creatures. after this phase, there is an additional combat phase") {
    const a = c('Untap all attacking creatures. After this phase, there is an additional combat phase.');
    if (!ok(a) || a.effects.length !== 2 || a.effects[1].kind !== 'extra-combat') return null;
    return done([{ kind: 'condition', test: 'b202A-attacking-most-life', iv: true, skip: 2 }, ...a.effects]);
  }

  if (l === 'any number of target opponents each sacrifice a creature with the greatest power among creatures that player controls and lose 3 life')
    return done([{ kind: 'b202A-abzan', bind: 'multiB202A', life: 3 }], [multi('multiB202A', 'target opponent', 0, 99, 'Choose any number of opponents')]);

  if (l === 'put a quest counter on this enchantment. when you do, if it has four or more quest counters on it, put a +1/+1 counter on target creature you control. it gains trample until end of turn') {
    const a = c('Put a quest counter on this enchantment.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter' || a.effects[0].bind !== 'sourceId' || a.requirements.length) return null;
    return done([a.effects[0], { kind: 'b202A-quest' }]);
  }

  if (l === "discover 10. if the discovered card's mana value is less than 10, create a number of tapped treasure tokens equal to the difference")
    return done([{ kind: 'b202A-mother-lode', amount: 10 }]);

  return null;
}

const row = (game, c) => ({ id: c.instanceId, label: nameOf(game, c), definitionId: c.definitionId });

/** ops.js: the choices these effects need as the spell or ability resolves. */
export function gatherB202A(game, top, player, bindings, ask) {
  const effects = (top.effects || []).filter(e => String(e?.kind || '').startsWith('b202A-'));
  if (!effects.length) return;
  const me = player.playerId, title = top.label || 'Effect';
  const one = (key, who, prompt, options) => ask(`b202A-${key}`, () => ({ playerId: who.playerId, cancellable: false, source: title, title, kind: 'choose-one', prompt, options }));
  const answers = {};
  for (const e of effects) {
    if (e.kind === 'b202A-offer-draw') {
      const opp = playerOf(game, bindings[e.playerBind]);
      if (!opp || opp.eliminated) continue;
      const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId)?.card;
      const n = e.fromCounter ? Number(src?.counters?.[e.fromCounter] || 0) + 1 : 3;   // the counter goes on before this choice is made
      answers.offer = one('offer', opp, `${player.displayName} draws ${e.draw === 1 ? 'a card' : 'three cards'}? If not, they mill ${n} and you ${e.punish === 'life' ? 'lose life' : 'are dealt damage'} equal to the total mana value of those cards.`,
        [{ id: 'draw', label: `Let ${player.displayName} draw` }, { id: 'mill', label: 'Don\u2019t' }]);
    }
    if (e.kind === 'b202A-tap-or') {
      const hit = onField(game, bindings.eventCard);
      if (!hit || hit.card.tapped) { answers.tap = 'no'; continue; }
      const who = playerOf(game, controllerOf(hit));
      answers.tap = one('tap', who, `Tap ${nameOf(game, hit.card)}? If you don\u2019t, ${player.displayName} creates a 1/1 Vampire with lifelink.`, [{ id: 'tap', label: 'Tap it' }, { id: 'no', label: 'Don\u2019t' }]);
    }
    if (e.kind === 'b202A-emeria') {
      const land = bindings.eventCard && locateCardInGame(game, bindings.eventCard)?.card;
      const chosen = bindings[e.bind] && locateCardInGame(game, bindings[e.bind]);
      // Both returns are a "may"; the battlefield is offered only off a Plains.
      if (chosen?.zone === 'graveyard')
        answers.emeria = one('emeria', player, `You may return ${nameOf(game, chosen.card)}.`, [...(land && /\bPlains\b/.test(subOf(def(game, land))) ? [{ id: 'battlefield', label: 'To the battlefield' }] : []), { id: 'hand', label: 'To your hand' }, { id: 'no', label: 'Leave it' }]);
    }
    if (e.kind === 'b202A-black-gate') {
      const most = Math.max(...living(game).map(p => Number(p.life)));
      const rows = living(game).filter(p => Number(p.life) === most);
      answers.gate = rows.length === 1 ? rows[0].playerId : one('gate', player, 'Choose a player with the most life.', rows.map(p => ({ id: p.playerId, label: p.displayName })));
    }
    if (e.kind === 'b202A-abzan') {
      answers.abzan = {};
      const all = game.players || [], at = Math.max(0, all.findIndex(p => p.playerId === (game.activePlayerId || me)));
      for (const who of [...all.slice(at), ...all.slice(0, at)].filter(p => !p.eliminated && [].concat(bindings[e.bind] || []).includes(p.playerId))) {
        const creatures = fieldOf(game, who.playerId).filter(c => isCreature(def(game, c)));
        const top = Math.max(...creatures.map(c => effectivePower(c, def(game, c), game)));
        const rows = creatures.filter(c => effectivePower(c, def(game, c), game) === top);
        if (rows.length) answers.abzan[who.playerId] = rows.length === 1 ? rows[0].instanceId : one(`abzan:${who.playerId}`, who, 'Sacrifice a creature with the greatest power you control.', rows.map(c => row(game, c)));
      }
    }
    if (e.kind === 'b202A-quest') {
      const src = onField(game, bindings.sourceId);
      // Three counters before this one (two if something on the battlefield adds extra counters).
      const extra = fieldOf(game, me).some(c => /twice that many .*counters|that many plus one .*counters/i.test(String(def(game, c)?.oracleText || '')));
      if (!src || Number(src.card.counters?.quest || 0) < (extra ? 2 : 3)) continue;
      const rows = candidatesFor(game, { kind: 'target', scope: 'target creature you control' }, player, src.card);
      if (rows.length) answers.quest = ask('b202A-quest', () => ({ playerId: me, cancellable: false, source: title, title, kind: 'choose-one', prompt: 'Put a +1/+1 counter on target creature you control; it gains trample.', options: rows }));
    }
  }
  bindings.b202Aanswers = answers;
}

export function applyB202A(game, controllerId, effect, bindings, notes, apply, emit) {
  const answers = bindings.b202Aanswers || {};
  const me = playerOf(game, controllerId);
  const ids = () => [].concat(bindings[effect.bind] || []);
  switch (effect.kind) {
    case 'b202A-return-tapped': {
      const h = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
      bindings.b202Areturned = null;
      if (!h || h.zone !== 'graveyard' || h.card.token) { notes.push('Nothing returns.'); return; }
      moveCard(game, h.card.instanceId, 'battlefield', { controllerId: h.card.ownerId || h.player.playerId, tapped: true, onEvent: emit });
      if (onField(game, h.card.instanceId)) { bindings.b202Areturned = h.card.instanceId; notes.push(`${nameOf(game, h.card)} returns tapped.`); }
      return;
    }
    case 'b202A-counters-many':
      for (const id of ids()) { const h = onField(game, id); if (h && controllerOf(h) === controllerId) apply([{ kind: 'counter', bind: 'b202Aone', counter: '+1/+1', amount: 1 }], { b202Aone: id }); }
      return;
    case 'b202A-hexproof-modified': {
      const mine = fieldOf(game, controllerId), all = (game.players || []).flatMap(p => p.deck.battlefield || []);
      const modified = c => Object.values(c.counters || {}).some(n => Number(n) > 0) || all.some(a => a.attachedTo === c.instanceId && (/\bEquipment\b/.test(subOf(def(game, a))) || (/\bAura\b/.test(subOf(def(game, a))) && (a.controllerId || a.ownerId) === controllerId)));
      const got = mine.filter(c => /\b(?:Aura|Equipment)\b/.test(subOf(def(game, c))) || (isCreature(def(game, c)) && modified(c)));
      for (const card of got) apply([{ kind: 'grant-keyword', bind: 'b202Aone', keyword: 'hexproof', enabled: true, expires: 'cleanup' }], { b202Aone: card.instanceId });
      return;
    }
    case 'b202A-crackle': {
      const amount = 5 * Math.max(0, Number(bindings.X || 0));
      if (amount) for (const id of ids()) if (playerOf(game, id) ? !playerOf(game, id).eliminated : onField(game, id)) apply([{ kind: 'damage', bind: 'b202Aone', amount, sourceName: effect.sourceName }], { b202Aone: id });
      return;
    }
    case 'b202A-emeria': {
      const h = bindings[effect.bind] && locateCardInGame(game, bindings[effect.bind]);
      if (!h || h.zone !== 'graveyard' || (h.card.ownerId || h.player.playerId) !== controllerId) { notes.push('The card is no longer in the graveyard.'); return; }
      if (answers.emeria === 'no') return;
      apply([{ kind: 'return-from-graveyard', bind: effect.bind, to: answers.emeria === 'battlefield' ? 'battlefield' : 'hand', tapped: false }]);
      return;
    }
    case 'b202A-offer-draw': {
      const opp = playerOf(game, bindings[effect.playerBind]);
      if (!opp || opp.eliminated) return;
      if (answers.offer === 'draw') { apply([{ kind: 'draw', scope: 'you', amount: effect.draw }]); notes.push(`${opp.displayName} has ${me.displayName} draw.`); return; }
      const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId)?.card;
      const n = effect.fromCounter ? Number(src?.counters?.[effect.fromCounter] || 0) : effect.draw;
      const cards = (me.deck.remainingLibrary || []).slice(0, n);
      const total = cards.reduce((sum, c) => sum + mv(def(game, c)), 0);
      for (const c of cards) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit, moveReason: 'mill' });
      notes.push(`${me.displayName} mills ${cards.map(c => nameOf(game, c)).join(', ') || 'nothing'} (total mana value ${total}).`);
      if (!total) return;
      if (effect.punish === 'life') apply([{ kind: 'life', scope: 'you', amount: total, deltaSign: -1, forPlayerBind: 'b202Aopp' }], { b202Aopp: opp.playerId });
      else apply([{ kind: 'damage', bind: 'b202Aopp', amount: total, sourceName: effect.sourceName }], { b202Aopp: opp.playerId });
      return;
    }
    case 'b202A-tap-or': {
      const h = onField(game, bindings.eventCard);
      if (answers.tap === 'tap' && h) { apply([{ kind: 'tap', bind: 'b202Aone' }], { b202Aone: h.card.instanceId }); return; }
      apply([effect.otherwise]);
      return;
    }
    case 'b202A-skrelv': {
      const color = bindings[effect.colorBind], word = COLOR_WORD[String(color || '').toUpperCase()] || String(color || '').toLowerCase();
      const h = onField(game, bindings[effect.bind]);
      if (!h || !word) { notes.push('Nothing changes.'); return; }
      apply([{ kind: 'grant-keyword', bind: effect.bind, keyword: `hexproof from ${word}`, enabled: true, expires: 'cleanup' }, { kind: 'b197A-toxic', bind: effect.bind }]);
      (h.card.temporaryEffects = h.card.temporaryEffects || []).push({ kind: 'b202A-noblock', color: word, expires: 'cleanup' });
      return;
    }
    case 'b202A-black-gate': {
      const h = onField(game, bindings[effect.bind]);
      if (!h || !answers.gate) return;
      (h.card.temporaryEffects = h.card.temporaryEffects || []).push({ kind: 'b202A-noblock', playerId: answers.gate, expires: 'cleanup' });
      notes.push(`${nameOf(game, h.card)} can\u2019t be blocked by ${playerOf(game, answers.gate)?.displayName}\u2019s creatures this turn.`);
      return;
    }
    case 'b202A-abzan': {
      const chosen = Object.values(answers.abzan || {}).filter(id => onField(game, id));
      if (chosen.length) apply([{ kind: 'sacrifice-ids', ids: chosen }]);
      for (const id of ids()) if (playerOf(game, id) && !playerOf(game, id).eliminated) apply([{ kind: 'life', scope: 'you', amount: effect.life, deltaSign: -1, forPlayerBind: 'b202Aone' }], { b202Aone: id });
      return;
    }
    case 'b202A-quest': {
      const src = onField(game, bindings.sourceId);
      if (!src || Number(src.card.counters?.quest || 0) < 4 || !answers.quest || !onField(game, answers.quest)) return;
      apply([{ kind: 'counter', bind: 'b202Aone', counter: '+1/+1', amount: 1 }, { kind: 'grant-keyword', bind: 'b202Aone', keyword: 'trample', enabled: true, expires: 'cleanup' }], { b202Aone: answers.quest });
      return;
    }
    case 'b202A-mother-lode':
      emit({ type: 'special-request', special: 'discover', amount: effect.amount, b202ATreasures: true, playerId: controllerId, controllerId, sourceId: bindings.sourceId });
      return;
    default: return;
  }
}

/** effects.js conditionHolds hook. */
export function conditionHoldsB202A(game, controllerId, effect, bindings) {
  if (effect.test !== 'b202A-attacking-most-life') return undefined;
  const a = (game.combatState?.attackers || []).find(x => x.instanceId === bindings.sourceId);
  const defender = a && !a.targetId && playerOf(game, a.defenderId);   // a planeswalker or battle attack is not "attacking the player"
  return !!defender && Number(defender.life) >= Math.max(...living(game).map(p => Number(p.life)));
}

/** rules.js: why this blocker can't block this attacker, or null. */
export function noBlockReasonB202A(game, attacker, blocker) {
  for (const e of attacker?.temporaryEffects || []) {
    if (e?.kind !== 'b202A-noblock' || !blocker) continue;
    if (e.color && (definitionFor(game, blocker)?.colors || []).some(x => (COLOR_WORD[x] || String(x).toLowerCase()) === e.color)) return `This attacker can\u2019t be blocked by ${e.color} creatures this turn.`;
    if (e.playerId && blocker.controllerId === e.playerId) return 'This attacker can\u2019t be blocked by that player\u2019s creatures this turn.';
  }
  return null;
}

/** ops.js: the tapped Treasure tokens of Hit the Mother Lode. */
export const treasuresB202A = amount => [{ kind: 'create-token', amount, name: 'Treasure', typeLine: 'Token Artifact \u2014 Treasure', oracleText: '{T}, Sacrifice this artifact: Add one mana of any color.', tapped: true }];
