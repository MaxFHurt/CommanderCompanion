// Phase 14 batch 98, agent B: single-card and small-family wordings (whole-text readers).
//  - Skilled Animator, Unctus's Retrofitter: an artifact becomes a creature while the source stays on the battlefield.
//    (The Blackstaff's "while tapped" stays by hand: "You may choose not to untap" is never offered.)
//  - Haunted Plate Mail: the Equipment becomes a Spirit artifact creature and is no longer an Equipment.
//  - Quicksmith Spy: a quoted ability for as long as you control the source (b178A-grant-while).
//  - Shatter the Oath: destroy, then a Wicked Role on up to one creature you control.
//  - Sacred Excavation: up to two cards with cycling from your graveyard.
//  - Due Respect: permanents enter tapped this turn.
//  - Trick Shot: 6 damage to a creature, 2 to up to one other creature token.
//  - Gossamer Chains: prevent the combat damage an unblocked creature would deal.
//  - Boros Battleshaper: one creature attacks or blocks if able, one can't.
//  - Thrull Wizard: counter a black spell unless its controller pays {B} or {3}.
//  - Phantasmagorian, Mana Vortex: cast triggers that counter the spell unless (or if) someone pays with cards or a land.
//  - Devouring Sugarmaw: sacrifice an artifact, enchantment or token, or tap it.
//  - Porphyry Nodes: destroy the creature with the least power (you choose among ties).
//  - Bullseye: sacrifice an artifact or discard a nonland card; when you do, damage any target.
//  - Strax: a player at random, then Strax fights another creature they control.
//  - Flame Discharge: X, or X plus 2 with a modified creature as it was cast.
//  - Time Reaper: a face-up exiled card of the damaged player goes to the bottom of their library; then 3 life.
//  - Goblin Maskmaker: face-down spells cost {1} less this turn.
//  - Tezzeret, Cruel Machinist: cards from your hand onto the battlefield face down as 5/5 artifact creatures.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { manifestInto } from './effects-b142A.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

const living = game => (game.players || []).filter(p => !p.eliminated);
const playerOf = (game, id) => living(game).find(p => p.playerId === id) || null;
const inOrder = game => { const all = game.players || [], at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return [...all.slice(at), ...all.slice(0, at)].filter(p => !p.eliminated); };
const head = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0];
const isType = (game, c, t) => new RegExp(`\\b${t}\\b`).test(head(game, c));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down card' : definitionFor(game, c)?.name || 'a card');
const field = game => living(game).flatMap(p => (p.deck.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, pid: c.controllerId || p.playerId })));
const mine = (game, pid) => field(game).filter(x => x.pid === pid).map(x => x.c);
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h?.zone === 'battlefield' ? h : null; };
const spellOf = (game, id) => (game.stack || []).find(x => x.kind === 'spell' && x.card?.instanceId === id) || null;
const leastPower = game => {
  const rows = field(game).filter(x => isType(game, x.c, 'Creature')).map(x => ({ c: x.c, p: Number(effectivePower(x.c, definitionFor(game, x.c), game)) || 0 }));
  const min = Math.min(...rows.map(r => r.p));
  return rows.filter(r => r.p === min).map(r => r.c);
};

/** Whole-text reader: returns a compiled result or null. */
export function wholeB208B(text, compileFn, sourceName = 'This card') {
  // timing and "Activate only if …" lines are enforced by the ability rows (rules.js, activation-b64r.js)
  const s = norm(text).replace(/\. Activate only [^.]*(?=\.?$)/i, '').replace(/\.$/, '');
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').split(' // ')[0], me = full.toLowerCase(), short = full.split(',')[0].toLowerCase(), first = full.split(/[ ,]/)[0].toLowerCase();
  const self = w => ['this creature', 'this artifact', 'this permanent', 'this enchantment', 'it', me, short].includes(w);
  const target = (bind, scope, extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
  const asked = (kind, extra = {}, reqs = []) => done([{ kind, pickBind: 'pickB208B', ...extra }], reqs);
  let m;

  if ((m = l.match(/^(up to one )?(another )?target (nontoken )?artifact you control becomes (?:an artifact creature with base power and toughness (\d+)\/(\d+)|a (\d+)\/(\d+) artifact creature) for as long as (.+?) remains on the battlefield$/)) && self(m[8])) {
    const scope = `${m[2] ? 'another ' : ''}target ${m[3] ? 'nontoken ' : ''}artifact you control`;
    return done([{ kind: 'b208B-animate-while', bind: 'target0', power: m[4] || m[6], toughness: m[5] || m[7], ...(m[1] ? { optionalTarget: true } : {}) }],
      [target('target0', scope, { ...(m[1] ? { optional: true } : {}), ...(m[2] ? { notSource: true } : {}) })]);
  }
  if ((m = l.match(/^until end of turn, (.+?) becomes a (\d+)\/(\d+) spirit artifact creature that's no longer an equipment$/)) && self(m[1])) {
    return done([{ kind: 'b208B-plate', power: m[2], toughness: m[3] }]);
  }
  if ((m = s.match(/^target artifact you control gains "(\{T\}: Draw a card)\.?" for as long as you control (.+)$/i)) && self(m[2].toLowerCase())) {
    return done([{ kind: 'b178A-grant-while', bind: 'target0', text: m[1] }], [target('target0', 'target artifact you control')]);
  }
  if (l === 'destroy target creature or enchantment. create a wicked role token attached to up to one target creature you control') {
    const a = c('Destroy target creature or enchantment.'), b = c('Create a Wicked Role token attached to target creature you control.');
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.requirements.length !== 1 || b.effects.length !== 1 || b.effects[0].kind !== 'b116B-role') return null;
    return done([...a.effects, { ...b.effects[0], hostBind: 'target1' }], [...a.requirements, { ...b.requirements[0], bind: 'target1', optional: true }]);
  }
  if (l === 'return up to two target cards with cycling from your graveyard to your hand') {
    return done([{ kind: 'graveyard-to-hand-many', bind: 'graveMulti0' }], [{ kind: 'graveyard-multi', bind: 'graveMulti0', filter: 'card with cycling', max: 2, label: 'up to two cards with cycling in your graveyard' }]);
  }
  if ((m = l.match(/^permanents enter tapped this turn\.( draw a card)?$/))) {
    const d = m[1] ? c('Draw a card.') : null;
    if (m[1] && !ok(d)) return null;
    return done([{ kind: 'b208B-enter-tapped' }, ...(d?.effects || [])]);
  }
  if ((m = l.match(/^(.+?) deals (\d+) damage to target creature and (\d+) damage to up to one other target creature token$/)) && self(m[1])) {
    return done([{ kind: 'damage', amount: Number(m[2]), bind: 'target0', sourceName }, { kind: 'damage', amount: Number(m[3]), bind: 'target1', sourceName, optionalTarget: true }],
      [target('target0', 'target creature'), target('target1', 'target creature token', { optional: true, excludeBind: 'target0' })]);
  }
  if (l === 'prevent all combat damage that would be dealt by target unblocked creature this turn') {
    const a = c('Prevent all combat damage that would be dealt by target creature this turn.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'prevent-combat' || a.requirements.length !== 1) return null;
    return done(a.effects, [{ ...a.requirements[0], scope: 'target unblocked creature', label: 'target unblocked creature' }]);
  }
  if (l === "up to one target creature attacks or blocks this combat if able and up to one target creature can't attack or block this combat") {
    return done([{ kind: 'b208B-battleshape', bind: 'target0', otherBind: 'target1' }], [target('target0', 'target creature', { optional: true, label: 'up to one creature that attacks or blocks' }), target('target1', 'target creature', { optional: true, label: "up to one creature that can't attack or block" })]);
  }
  if (l === "counter target black spell unless that spell's controller pays {b} or {3}" || l === 'counter target black spell unless its controller pays {b} or {3}') {
    return done([{ kind: 'b208B-either-pay', bind: 'stack0', costs: ['{B}', '{3}'], pickBind: 'pickB208B' }], [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', label: 'target black spell', spellFilter: 'black' }]);
  }
  if ((m = l.match(/^any player may discard three cards\. if a player does, counter (.+)$/)) && self(m[1])) return asked('b208B-phantasm');
  if ((m = l.match(/^counter (.+?) unless you sacrifice a land$/)) && self(m[1])) return asked('b208B-vortex');
  if ((m = l.match(/^(?:you may )?sacrifice an artifact, enchantment, or token\. if you don't, tap (.+)$/)) && self(m[1])) return asked('b208B-sugarmaw');
  if (l === "destroy the creature with the least power. it can't be regenerated. if two or more creatures are tied for least power, you choose one of them") return asked('b208B-nodes');
  if ((m = l.match(/^(?:you may )?sacrifice an artifact or discard a nonland card\. (?:when|if) you do, (.+?) deals (\d+) damage to any target$/)) && (self(m[1]) || m[1] === first)) return asked('b208B-bullseye', { amount: Number(m[2]) });
  if ((m = l.match(/^choose a player at random\. (?:when|if) you do, (.+?) fights another target creature that player controls$/)) && self(m[1])) return asked('b208B-strax');
  if (l === "put any number of cards from your hand onto the battlefield face down. they're 5/5 artifact creatures") return asked('b208B-facedown');
  if ((m = l.match(/^(.+?) deals x damage to target creature or planeswalker\. if you controlled a modified creature as you cast this spell, it deals x plus 2 damage instead$/)) && self(m[1])) {
    const a = c(`${s.slice(0, s.indexOf('. '))}.`);
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage' || a.effects[0].amount !== 'X') return null;
    return done([{ kind: 'b208B-discharge', bind: a.effects[0].bind }], a.requirements);
  }
  if (l === 'put target face-up card they own in exile on the bottom of their library. if you do, you gain 3 life') return asked('b208B-reap');
  if (l === 'face-down spells you cast this turn cost {1} less to cast') return done([{ kind: 'b208B-maskmaker' }]);
  return null;
}

const faceUpExile = p => (p?.deck?.exile || []).filter(c => !c.token && !c.faceDown && !c.faceDownExile && !c.faceDownKind && !c.foretold);

/** Choices made as the ability resolves (ops.js, before the effects are applied). */
export function gatherB208B(game, top, you, bindings, ask, util) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b208B-') && x.pickBind)) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = (c, label = '') => { const d = definitionFor(game, c); return { id: c.instanceId, label: label || d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const one = (key, who, prompt, options, extra = {}) => ask(`b208B:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options: typeof options === 'function' ? options() : options, ...extra }));
    const many = (key, who, prompt, options, min, max) => [].concat(ask(`b208B:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt, options, min, max })) || []);
    const none = { allowNone: true };
    if (e.kind === 'b208B-either-pay') {
      const spell = (game.stack || []).find(x => x.id === bindings[e.bind]), who = spell && playerOf(game, spell.controllerId);
      if (!who) continue;
      const pick = one('pay', who, `Pay ${e.costs.join(' or ')}? Otherwise your spell is countered.`,
        [...e.costs.map(cost => ({ id: cost, label: `Pay ${cost}`, disabled: !util.planMana(who, cost).ok })), { id: 'no', label: 'Don\u2019t pay' }], { private: false });
      const plan = e.costs.includes(pick) ? util.planMana(who, pick) : null;
      if (plan?.ok) { util.pay(who, plan, `${who.displayName} pays ${pick}.`); bindings[e.pickBind] = 'paid'; }
    } else if (e.kind === 'b208B-phantasm') {
      for (const p of inOrder(game)) {
        const hand = p.deck.hand || [];
        if (hand.length < 3) continue;
        if (one(`ask:${p.playerId}`, p, `Discard three cards to counter ${source}?`, [{ id: 'yes', label: 'Discard three cards' }, { id: 'no', label: 'No' }]) !== 'yes') continue;
        bindings[e.pickBind] = { playerId: p.playerId, ids: many(`cards:${p.playerId}`, p, 'Discard three cards.', hand.map(c => opt(c)), 3, 3) };
        break;
      }
    } else if (e.kind === 'b208B-vortex') {
      const lands = mine(game, you.playerId).filter(c => isType(game, c, 'Land'));
      if (lands.length) { const id = one('land', you, `Sacrifice a land, or ${source} is countered.`, [...lands.map(c => opt(c)), { id: 'none', label: 'Let it be countered' }]); bindings[e.pickBind] = id === 'none' ? null : id; }
    } else if (e.kind === 'b208B-sugarmaw') {
      const rows = mine(game, you.playerId).filter(c => c.token || isType(game, c, 'Artifact') || isType(game, c, 'Enchantment'));
      if (rows.length) { const id = one('sac', you, `Sacrifice an artifact, enchantment or token, or ${source} is tapped.`, [...rows.map(c => opt(c)), { id: 'none', label: `Tap ${source}` }]); bindings[e.pickBind] = id === 'none' ? null : id; }
    } else if (e.kind === 'b208B-nodes') {
      const tied = leastPower(game);
      if (tied.length > 1) bindings[e.pickBind] = one('least', you, 'Destroy which creature with the least power?', tied.map(c => opt(c)), { private: false });
    } else if (e.kind === 'b208B-bullseye') {
      const rows = [...mine(game, you.playerId).filter(c => isType(game, c, 'Artifact')).map(c => opt(c, `Sacrifice ${nameOf(game, c)}`)),
        ...(you.deck.hand || []).filter(c => !isType(game, c, 'Land')).map(c => opt(c, `Discard ${nameOf(game, c)}`))];
      if (!rows.length) continue;
      const id = one('cost', you, 'You may sacrifice an artifact or discard a nonland card.', [...rows, { id: 'none', label: 'Neither' }]);
      if (!id || id === 'none') continue;
      bindings[e.pickBind] = id;
      if (!util.targets([{ kind: 'target', bind: 'targetB208B', scope: 'any target', label: 'any target' }])) bindings.targetB208B = null;
    } else if (e.kind === 'b208B-strax') {
      const players = living(game);
      const pid = one('random', you, 'A player is chosen at random.', () => { const p = players[Math.floor(Math.random() * players.length)]; return [{ id: p.playerId, label: p.displayName }]; }, { private: false });
      bindings.player0 = pid;
      if (mine(game, pid).some(c => c.instanceId !== bindings.sourceId && isType(game, c, 'Creature'))) {
        if (!util.targets([{ kind: 'target', bind: 'targetB208B', scope: 'target creature that player controls', label: 'another target creature that player controls', notSource: true }])) bindings.targetB208B = null;
      }
    } else if (e.kind === 'b208B-reap') {
      const rows = faceUpExile(playerOf(game, bindings.eventPlayer));
      if (rows.length) bindings[e.pickBind] = one('card', you, 'Put which face-up exiled card on the bottom of their library?', rows.map(c => opt(c)), { private: false });
    } else if (e.kind === 'b208B-facedown') {
      const hand = you.deck.hand || [];
      if (hand.length) bindings[e.pickBind] = many('hand', you, 'Put any number of cards from your hand onto the battlefield face down.', hand.map(c => opt(c)), 0, hand.length);
    }
  }
}

/** Permanents that enter after "Permanents enter tapped this turn" (queueTriggers sees every entry). */
export function noteB208B(game, event) {
  if (event?.type !== 'enters-battlefield' || game.enterTappedB208B !== game.turnNumber) return;
  const h = onField(game, event.sourceId);
  if (h) h.card.tapped = true;
}

export function applyB208B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), pick = bindings[effect.pickBind];
  const counterOwn = () => { const spell = spellOf(game, bindings.sourceId); if (spell) run([{ kind: 'counter-spell', stackId: spell.id }]); else notes.push('The spell is no longer on the stack.'); };
  const addFx = (card, fx) => { card.temporaryEffects = [...(card.temporaryEffects || []), fx]; };
  switch (effect.kind) {
    case 'b208B-animate-while': {
      if (!bindings[effect.bind]) { notes.push('No artifact was chosen.'); return; }
      const tgt = onField(game, bindings[effect.bind]), src = onField(game, bindings.sourceId);
      if (!tgt) { notes.push('The target is no longer on the battlefield.'); return; }
      if (!src) { notes.push('The source has left the battlefield, so nothing happens.'); return; }
      const fx = { kind: 'animate', addTypes: ['Artifact', 'Creature'], subtypes: [], keywords: [], colors: null, power: effect.power, toughness: effect.toughness };
      addFx(tgt.card, { ...fx, expires: 'while-source', whileSource: src.card.instanceId });
      notes.push(`${nameOf(game, tgt.card)} is a ${effect.power}/${effect.toughness} artifact creature while ${nameOf(game, src.card)} stays on the battlefield.`);
      return;
    }
    case 'b208B-plate': {
      const h = onField(game, bindings.sourceId);
      if (!h) { notes.push('It is no longer on the battlefield.'); return; }
      addFx(h.card, { kind: 'animate', addTypes: ['Artifact', 'Creature'], subtypes: ['Spirit'], replaceSubtypes: true, keywords: [], colors: null, power: effect.power, toughness: effect.toughness, expires: 'cleanup' });
      h.card.attachedTo = null;
      notes.push(`${nameOf(game, h.card)} is a ${effect.power}/${effect.toughness} Spirit artifact creature until end of turn.`);
      return;
    }
    case 'b208B-discharge': {
      const n = Math.max(0, Number(bindings.X || 0)) + (Number(bindings.modifiedB188C || 0) > 0 ? 2 : 0);
      run([{ kind: 'damage', amount: n, bind: effect.bind, sourceName: 'Flame Discharge' }]);
      return;
    }
    case 'b208B-reap': {
      const them = playerOf(game, bindings.eventPlayer);
      if (!pick || !faceUpExile(them).some(c => c.instanceId === pick)) { notes.push('No face-up card is put into a library.'); return; }
      moveCard(game, pick, 'library', { position: 'bottom', onEvent: emit });
      run([{ kind: 'life', scope: 'you', amount: 3, deltaSign: 1 }]);
      return;
    }
    case 'b208B-maskmaker':
      if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b208B-facedown-less', amount: 1, expires: 'cleanup' }];
      notes.push('Face-down spells you cast this turn cost {1} less.');
      return;
    case 'b208B-enter-tapped':
      game.enterTappedB208B = game.turnNumber;
      notes.push('Permanents enter tapped this turn.');
      return;
    case 'b208B-battleshape': {
      const a = onField(game, bindings[effect.bind]), b = onField(game, bindings[effect.otherBind]);
      if (a) { addFx(a.card, { kind: 'combat-restriction', restriction: 'must-attack', expires: 'end-combat' }); addFx(a.card, { kind: 'must-block-any', expires: 'end-combat' }); notes.push(`${nameOf(game, a.card)} attacks or blocks this combat if able.`); }
      if (b) { addFx(b.card, { kind: 'combat-restriction', restriction: 'cant-attack-or-block', expires: 'end-combat' }); notes.push(`${nameOf(game, b.card)} can't attack or block this combat.`); }
      return;
    }
    case 'b208B-either-pay': {
      if (pick === 'paid') { notes.push('The cost is paid; the spell is not countered.'); return; }
      if ((game.stack || []).some(x => x.id === bindings[effect.bind])) run([{ kind: 'counter-spell', bind: effect.bind }]);
      else notes.push('The targeted spell is no longer on the stack.');
      return;
    }
    case 'b208B-phantasm': {
      const p = pick && playerOf(game, pick.playerId);
      if (!p || pick.ids.length !== 3 || !pick.ids.every(id => p.deck.hand.some(c => c.instanceId === id))) { notes.push('No player discards three cards.'); return; }
      run([{ kind: 'discard', amount: 3, cardIds: pick.ids }], null, p.playerId);
      counterOwn();
      return;
    }
    case 'b208B-vortex': {
      if (pick && mine(game, controllerId).some(c => c.instanceId === pick)) run([{ kind: 'sacrifice', bind: 'landB208B' }], { landB208B: pick });
      else counterOwn();
      return;
    }
    case 'b208B-sugarmaw': {
      if (pick && mine(game, controllerId).some(c => c.instanceId === pick)) run([{ kind: 'sacrifice', bind: 'sacB208B' }], { sacB208B: pick });
      else { const h = onField(game, bindings.sourceId); if (h) { h.card.tapped = true; notes.push(`${nameOf(game, h.card)} is tapped.`); } }
      return;
    }
    case 'b208B-nodes': {
      const tied = leastPower(game).map(c => c.instanceId), id = tied.length === 1 ? tied[0] : tied.includes(pick) ? pick : null;
      if (!id) { notes.push('There is no creature to destroy.'); return; }
      run([{ kind: 'destroy', bind: 'leastB208B', noRegen: true }], { leastB208B: id });
      return;
    }
    case 'b208B-bullseye': {
      if (!pick) return;
      if (mine(game, controllerId).some(c => c.instanceId === pick)) run([{ kind: 'sacrifice', bind: 'sacB208B' }], { sacB208B: pick });
      else if (me?.deck.hand.some(c => c.instanceId === pick)) run([{ kind: 'discard', amount: 1, cardIds: [pick] }]);
      else return;
      const t = bindings.targetB208B;
      if (t && (playerOf(game, t) || onField(game, t))) run([{ kind: 'damage', amount: effect.amount, bind: 'targetB208B' }]);
      else notes.push('No target is left for the damage.');
      return;
    }
    case 'b208B-strax': {
      const src = onField(game, bindings.sourceId), tgt = onField(game, bindings.targetB208B);
      if (!src || !tgt) { notes.push('No fight happens.'); return; }
      run([{ kind: 'fight', sourceId: src.card.instanceId, targetId: tgt.card.instanceId }]);
      return;
    }
    case 'b208B-facedown': {
      const ids = [].concat(pick || []).filter(id => me?.deck.hand.some(c => c.instanceId === id));
      for (const id of ids) {
        manifestInto(game, me, id, emit, bindings);
        const h = onField(game, id);
        if (!h) continue;
        h.card.faceDownKind = 'b208B'; h.card.castFlags = { turnUpCost: null };   // not manifested: no way to turn them face up
        addFx(h.card, { kind: 'animate', addTypes: ['Artifact', 'Creature'], subtypes: [], keywords: [], colors: null, power: '5', toughness: '5' });
      }
      notes.push(`${me?.displayName} puts ${ids.length} card${ids.length === 1 ? '' : 's'} onto the battlefield face down.`);
      return;
    }
    default:
      notes.push('Nothing happens.');
  }
}
