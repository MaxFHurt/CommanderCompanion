// Phase 15 batch 53 (agent A): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Regenerate: a card whose name is the verb ("Regenerate target creature.") no longer reads its own name as the subject.
//  - River Heralds' Boon: a +1/+1 counter on target creature and one on up to one target Merfolk.
//  - Fendeep Summoner: up to two target Swamps each become 3/5 Treefolk Warrior creatures until end of turn.
//  - Baleful Stare: reveal the hand, draw a card for each Mountain and red card in it.
//  - Aura Barbs: each enchantment deals 2 damage to its controller, then each Aura deals 2 damage to the creature it's attached to.
//  - Liliana's Defeat: "her controller loses 3 life" (the older reading only knew "its controller").
//  - Dominaria's Judgment: protection from a colour for each matching basic land type you control.
//  - Concussive Bolt: damage to a player or planeswalker; Metalcraft: that player's (or planeswalker's controller's) creatures can't block.
//  - Indentured Djinn: each other player may draw up to three cards (each chooses how many).
//  - Ballroom Brawlers: this creature and up to one other target creature both gain your choice of first strike or lifelink.
//  - Daghatar the Adamant: move a +1/+1 counter from target creature onto a second target creature.
//  - Vex: counter target spell; its controller may draw a card.  Lay Bare: counter target spell; look at its controller's hand.
//  - Splinter: exile target artifact; exile every card with that name from its controller's graveyard, hand and library; they shuffle.
import { definitionFor, locateCardInGame, moveCard, resolveAmount } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (w, sourceName) => { const x = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase(); return /^this (?:creature|permanent|card)$/.test(x) || (!!n && (x === n || x === n.split(',')[0].trim())); };
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5 };
const num = w => NUM[String(w).toLowerCase()] ?? Number(w);
const typeOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0];
const fullType = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const ctrlOf = (hit, fallback) => hit?.card?.controllerId || hit?.player?.playerId || fallback || null;
const idsOf = v => [].concat(v == null ? [] : v).filter(Boolean);
const KEYWORDS = new Set(['first strike', 'lifelink', 'deathtouch', 'vigilance', 'haste', 'trample', 'flying', 'reach', 'menace', 'indestructible', 'hexproof']);
const LAND_COLOR = { plains: ['Plains', 'white'], island: ['Island', 'blue'], swamp: ['Swamp', 'black'], mountain: ['Mountain', 'red'], forest: ['Forest', 'green'] };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB163A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // ---- Regenerate (the card): its own name is the verb, so the name must not be taken as "this card" ----
  if (/^regenerate target creature\.?$/i.test(s) && String(sourceName || '').toLowerCase() === 'regenerate') {
    const r = compileFn(s, { sourceName: 'This spell' });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'regenerate' ? r : null;
  }

  // ---- River Heralds' Boon ----
  if ((m = s.match(/^put a \+1\/\+1 counter on target creature and a \+1\/\+1 counter on up to one target (merfolk)\.?$/i))) {
    const a = compileFn('Put a +1/+1 counter on target creature.', { sourceName });
    const b = compileFn(`Put a +1/+1 counter on up to one target ${m[1]} creature.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length !== 1 || b.requirements.length !== 1) return null;
    const ea = a.effects[0], eb = b.effects[0], ra = a.requirements[0], rb = b.requirements[0];
    if (ea.kind !== 'counter' || eb.kind !== 'counter' || ra.kind !== 'target' || rb.kind !== 'target' || !eb.optional || !rb.optional || !/merfolk/i.test(rb.scope || '')) return null;
    const bind = 'merfolkB163A';
    return done([ea, { ...eb, bind }], [ra, { ...rb, bind }]);
  }

  // ---- Fendeep Summoner ----
  if ((m = s.match(/^up to two target (plains|islands|swamps|mountains|forests) each become (\d+)\/(\d+) ([a-z]+(?: [a-z]+)*) creatures? in addition to their other types until end of turn\.?$/i))) {
    const t = compileFn(`Destroy up to two target ${m[1]}.`, { sourceName });
    const a = compileFn(`Target land becomes a ${m[2]}/${m[3]} ${m[4]} creature in addition to its other types until end of turn.`, { sourceName });
    if (!ok(t) || !ok(a) || t.requirements.length !== 1 || t.requirements[0].kind !== 'multi-target' || a.effects.length !== 1 || a.effects[0].kind !== 'animate' || a.effects[0].colors) return null;
    return done([{ kind: 'b163A-animate-many', bind: t.requirements[0].bind, template: a.effects[0] }], t.requirements);
  }

  // ---- Baleful Stare ----
  if (/^target opponent reveals their hand\. you draw a card for each mountain and red card in it\.?$/i.test(s)) {
    const r = compileFn('Target opponent reveals their hand.', { sourceName });
    const rv = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || rv.kind !== 'reveal-hand' || !rv.playerBind || r.requirements.length !== 1) return null;
    return done([...r.effects, { kind: 'b163A-draw-per-hand', playerBind: rv.playerBind, subtype: 'Mountain', color: 'R' }], r.requirements);
  }

  // ---- Aura Barbs ----
  if ((m = s.match(/^each enchantment deals (\d+) damage to its controller,? then each aura attached to a creature deals \1 damage to the creature it's attached to\.?$/i))) {
    return done([{ kind: 'b163A-aura-barbs', amount: Number(m[1]), sourceName }]);
  }

  // ---- Liliana's Defeat: "her controller" is the controller of the destroyed planeswalker (last known), whether or not it was destroyed ----
  if ((m = s.match(/^(destroy target (?:black|white|blue|red|green) creature or (?:black|white|blue|red|green) planeswalker)\. if that permanent was an? ([a-z]+) planeswalker, (?:her|his|its|their) controller loses (\d+) life\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const sub = m[2][0].toUpperCase() + m[2].slice(1).toLowerCase();
    return done([{ kind: 'b163A-destroy-lose', bind: d.bind, subtype: sub, amount: Number(m[3]) }], r.requirements);
  }

  // ---- Dominaria's Judgment ----
  if (/^until end of turn, creatures you control gain protection from white if you control a plains, from blue if you control an island, from black if you control a swamp, from red if you control a mountain, and from green if you control a forest\.?$/i.test(s)) {
    return done([{ kind: 'b163A-basic-protection' }]);
  }

  // ---- Concussive Bolt ----
  if ((m = s.match(/^(.+? deals \d+ damage to target player or planeswalker)\. metalcraft [\u2014-] if you control three or more artifacts, creatures controlled by that player or by that planeswalker's controller can't block this turn\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'damage' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].bind !== d.bind) return null;
    return done([{ kind: 'b163A-bolt-metalcraft', damage: d, bind: d.bind }], r.requirements);
  }

  // ---- Indentured Djinn ----
  if ((m = s.match(/^each other player may draw up to (one|two|three|four|five|\d+) cards?\.?$/i))) {
    const n = num(m[1]);
    if (!(n >= 1)) return null;
    return done([{ kind: 'b163A-each-other-draw', bind: 'drawB163A', max: n }], [{ kind: 'b163A-each-other-draw', bind: 'drawB163A', max: n }]);
  }

  // ---- Ballroom Brawlers ----
  if ((m = s.match(/^(this creature|.+?) and up to one other target creature you control both gain your choice of ([a-z ]+?) or ([a-z ]+?) until end of turn\.?$/i)) && isSelf(m[1], sourceName)) {
    const k1 = m[2].toLowerCase(), k2 = m[3].toLowerCase();
    if (!KEYWORDS.has(k1) || !KEYWORDS.has(k2) || k1 === k2) return null;
    const t = compileFn(`Up to one other target creature you control gains ${k1} until end of turn.`, { sourceName });
    const g = t?.effects?.[0];
    if (!ok(t) || t.effects.length !== 1 || g.kind !== 'grant-keyword' || t.requirements.length !== 1 || t.requirements[0].kind !== 'target' || !t.requirements[0].optional || !t.requirements[0].notSource) return null;
    return done([{ kind: 'b163A-both-gain', targetBind: t.requirements[0].bind, choiceBind: 'kwB163A' }], [t.requirements[0], { kind: 'b163A-choice', bind: 'kwB163A', options: [k1, k2], label: `${k1} or ${k2}` }]);
  }

  // ---- Daghatar the Adamant ----
  if (/^move a \+1\/\+1 counter from target creature onto a second target creature\.?$/i.test(s)) {
    return done([{ kind: 'b163A-move-one', fromBind: 'fromB163A', toBind: 'toB163A', counter: '+1/+1' }],
      [{ kind: 'target', bind: 'fromB163A', scope: 'target creature', label: 'target creature (move a counter from)' }, { kind: 'target', bind: 'toB163A', scope: 'target creature', excludeBind: 'fromB163A', label: 'second target creature (move it onto)' }]);
  }

  // ---- Vex / Lay Bare: the countered spell's controller ----
  if (/^counter target spell\. that spell's controller may draw a card\.?$/i.test(s)) {
    const r = compileFn('Counter target spell.', { sourceName });
    const c = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || c.kind !== 'counter-spell' || r.requirements.length !== 1 || r.requirements[0].kind !== 'stack-target') return null;
    return done([...r.effects, { kind: 'b163A-spell-draw', bind: 'vexB163A' }], [...r.requirements, { kind: 'b163A-spell-controller', bind: 'vexB163A', stackBind: c.bind, mayDraw: true }]);
  }
  if (/^counter target spell\. look at its controller's hand\.?$/i.test(s)) {
    const r = compileFn('Counter target spell.', { sourceName });
    const c = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || c.kind !== 'counter-spell' || r.requirements.length !== 1 || r.requirements[0].kind !== 'stack-target') return null;
    return done([...r.effects, { kind: 'reveal-hand', playerBind: 'lbB163A', scope: null }], [...r.requirements, { kind: 'b163A-spell-controller', bind: 'lbB163A', stackBind: c.bind }]);
  }

  // ---- Firefright Mage: rules.js validateBlock asks blockExceptReasonB163A ----
  if (/^target creature can't be blocked this turn except by artifact creatures and\/or red creatures\.?$/i.test(s)) {
    const r = compileFn('Destroy target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'combat-restriction', bind: r.effects[0].bind, restriction: 'b163A-except-artifact-red', expires: 'cleanup' }], r.requirements);
  }

  // ---- Tolarian Entrancer: the creature that blocked ("that creature") changes control at end of combat ----
  if (/^gain control of that creature at end of combat\.?$/i.test(s)) {
    return done([{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'b163A-take-control', bind: 'thatCard' }], requirements: [] }]);
  }

  // ---- Jett Reno: "If her power is 4 or greater, instead draw a card." ----
  if ((m = s.match(/^surveil (\d+)\. if (?:her|his|its) power is (\d+) or greater, instead draw a card\.?$/i))) {
    const r = compileFn(`Surveil ${m[1]}. If this creature's power is ${m[2]} or greater, draw a card instead.`, { sourceName });
    if (!ok(r) || r.effects.length !== 4 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'surveil' || r.effects[2].kind !== 'condition' || r.effects[3].kind !== 'draw' || r.requirements.length !== 1 || r.requirements[0].bind !== r.effects[1].bind) return null;
    return r;
  }

  // ---- Disciple of Phenax: the player reveals a number of cards equal to your devotion; you choose one of them; it is discarded ----
  if ((m = s.match(/^target player reveals a number of cards from their hand equal to your devotion to (white|blue|black|red|green)\. you choose one of them\. that player discards that card\.?$/i))) {
    const r = compileFn('Target player reveals their hand. You choose a card from it. That player discards that card.', { sourceName });
    const pick = r?.effects?.[0], pq = r?.requirements?.[0], hq = r?.requirements?.[1];
    if (!ok(r) || r.effects.length !== 1 || pick.kind !== 'hand-pick-move' || pick.to !== 'graveyard' || pq?.kind !== 'player' || hq?.kind !== 'hand-pick' || hq.filter) return null;
    return done(r.effects, [pq, { kind: 'b163A-reveal-pick', bind: hq.bind, playerBind: pq.bind, color: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1].toLowerCase()] }]);
  }

  // ---- Akuta, Born of Ash: from the graveyard at your upkeep, with more cards in hand than each opponent, sacrifice a Swamp to return ----
  if ((m = s.match(/^if you have more cards in hand than each opponent, you may sacrifice an? (plains|island|swamp|mountain|forest)\. if you do, return (this creature|this card|.+?) from your graveyard to the battlefield\.?$/i)) && isSelf(m[2], sourceName)) {
    const sub = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    return done([{ kind: 'b163A-sac-return', bind: 'sacB163A', subtype: sub }], [{ kind: 'b163A-sac-return', bind: 'sacB163A', subtype: sub }]);
  }

  // ---- Splinter ----
  if (/^exile target artifact\. search its controller's graveyard, hand, and library for all cards with the same name as that artifact and exile them\. then that player shuffles\.?$/i.test(s)) {
    const r = compileFn('Exile target artifact.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b163A-splinter', bind: r.effects[0].bind }], r.requirements);
  }
  return null;
}

const hasType = (game, c, w) => new RegExp(`\\b${w}\\b`).test(fullType(game, c));

/** Applies a b163A effect. Returns true if handled. */
export function applyB163A(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b163A-')) return false;
  const me = playerOf(game, controllerId);
  const battlefield = () => (game.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));

  if (k === 'b163A-animate-many') {
    let n = 0;
    for (const id of idsOf(bindings[effect.bind])) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || !hasType(game, hit.card, 'Land')) continue;
      bindings.__b163Ai = id;
      run([{ ...effect.template, bind: '__b163Ai' }]);
      n++;
    }
    if (!n) notes.push('No land is chosen.');
    return true;
  }
  if (k === 'b163A-draw-per-hand') {
    const p = playerOf(game, bindings[effect.playerBind]);
    if (!p) return true;
    let n = 0;
    for (const c of p.deck.hand || []) {
      const d = definitionFor(game, c);
      if (hasType(game, c, effect.subtype) || (d?.colors || []).includes(effect.color)) n++;
    }
    notes.push(`${p.displayName} has ${n} Mountain and red card${n === 1 ? '' : 's'} in hand.`);
    if (n > 0) run([{ kind: 'draw', scope: 'you', amount: n }]);
    return true;
  }
  if (k === 'b163A-aura-barbs') {
    const hits = (id, amount) => {
      const prevSource = bindings.sourceId;
      bindings.sourceId = id.sourceId;
      try { bindings.__b163Ad = id.target; run([{ kind: 'damage', amount, bind: '__b163Ad', sourceName: id.name }]); }
      catch (e) { notes.push(`${id.name}'s damage has no legal target any more.`); }
      finally { bindings.sourceId = prevSource; }
    };
    const enchants = battlefield().filter(({ c }) => hasType(game, c, 'Enchantment'));
    for (const { c, p } of enchants) hits({ sourceId: c.instanceId, target: c.controllerId || p.playerId, name: nameOf(game, c) }, effect.amount);
    const auras = battlefield().filter(({ c }) => hasType(game, c, 'Aura') && c.attachedTo);
    for (const { c } of auras) {
      const host = locateCardInGame(game, c.attachedTo);
      if (!host || host.zone !== 'battlefield' || !hasType(game, host.card, 'Creature')) continue;
      if (!locateCardInGame(game, c.instanceId) || locateCardInGame(game, c.instanceId).zone !== 'battlefield') continue;
      hits({ sourceId: c.instanceId, target: host.card.instanceId, name: nameOf(game, c) }, effect.amount);
    }
    return true;
  }
  if (k === 'b163A-destroy-lose') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
    const was = hasType(game, hit.card, 'Planeswalker') && hasType(game, hit.card, effect.subtype), pid = ctrlOf(hit);   // last known information, before it is destroyed
    run([{ kind: 'destroy', bind: effect.bind }]);
    if (was && pid) run([{ kind: 'life', playerId: pid, amount: effect.amount, deltaSign: -1 }]);
    else notes.push(`It was not a ${effect.subtype} planeswalker: no life is lost.`);
    return true;
  }
  if (k === 'b163A-basic-protection') {
    for (const [word, [sub, color]] of Object.entries(LAND_COLOR)) {
      const has = (me?.deck?.battlefield || []).some(c => hasType(game, c, 'Land') && hasType(game, c, sub));
      if (!has) continue;
      run([{ kind: 'grant-keyword-each', scope: 'you', filter: 'creature', keyword: `protection from ${color}`, expires: 'cleanup' }]);
    }
    return true;
  }
  if (k === 'b163A-bolt-metalcraft') {
    const tid = bindings[effect.bind];
    const tp = playerOf(game, tid);
    const thit = !tp && tid ? locateCardInGame(game, tid) : null;
    const victim = tp ? tp.playerId : thit ? ctrlOf(thit) : null;   // last known controller, before the damage can kill the planeswalker
    run([effect.damage]);
    const artifacts = (me?.deck?.battlefield || []).filter(c => hasType(game, c, 'Artifact')).length;
    if (artifacts >= 3 && victim) {
      bindings.__b163Ap = victim;
      run([{ kind: 'b154C-cant-block-player', playerBind: '__b163Ap' }]);
    } else notes.push('Metalcraft is not active: nothing more happens.');
    return true;
  }
  if (k === 'b163A-each-other-draw') {
    const picks = bindings[effect.bind] || {};
    for (const p of (game.players || []).filter(q => !q.eliminated && q.playerId !== controllerId)) {
      const n = Math.max(0, Math.min(effect.max, Math.floor(Number(picks[p.playerId]) || 0)));
      if (n > 0) run([{ kind: 'draw', scope: 'player', playerId: p.playerId, amount: n }]);
      else notes.push(`${p.displayName} draws no cards.`);
    }
    return true;
  }
  if (k === 'b163A-both-gain') {
    const kw = bindings[effect.choiceBind];
    if (!KEYWORDS.has(kw)) { notes.push('No keyword is chosen.'); return true; }
    const fx = [{ kind: 'grant-keyword', bind: 'sourceId', keyword: kw, enabled: true, expires: 'cleanup' }];
    const tid = bindings[effect.targetBind];
    const hit = tid && locateCardInGame(game, tid);
    if (hit && hit.zone === 'battlefield' && hasType(game, hit.card, 'Creature') && hit.card.instanceId !== bindings.sourceId) fx.push({ kind: 'grant-keyword', bind: effect.targetBind, keyword: kw, enabled: true, expires: 'cleanup' });
    run(fx);
    return true;
  }
  if (k === 'b163A-move-one') {
    bindings.__notDone = true;
    const from = locateCardInGame(game, bindings[effect.fromBind]), to = locateCardInGame(game, bindings[effect.toBind]);
    if (!from || from.zone !== 'battlefield' || !to || to.zone !== 'battlefield' || from.card.instanceId === to.card.instanceId) { notes.push('A target is no longer on the battlefield: no counter moves.'); return true; }
    if (Number(from.card.counters?.[effect.counter] || 0) < 1) { notes.push(`${nameOf(game, from.card)} has no ${effect.counter} counter to move.`); return true; }
    run([{ kind: 'remove-counter', bind: effect.fromBind, counter: effect.counter, amount: 1 }, { kind: 'counter', bind: effect.toBind, counter: effect.counter, amount: 1 }]);
    bindings.__notDone = false;
    notes.push(`A ${effect.counter} counter moves from ${nameOf(game, from.card)} onto ${nameOf(game, to.card)}.`);
    return true;
  }
  if (k === 'b163A-take-control') {
    const id = effect.targetId || bindings[effect.bind];
    const hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield' || !hasType(game, hit.card, 'Creature')) { notes.push('That creature is no longer on the battlefield: nothing happens.'); return true; }
    if (ctrlOf(hit) === controllerId) return true;
    bindings.__b163At = id;
    run([{ kind: 'gain-control', bind: '__b163At' }]);
    return true;
  }
  if (k === 'b163A-sac-return') {
    bindings.__notDone = true;
    const mineCount = (me?.deck?.hand || []).length;
    if (!(game.players || []).filter(q => !q.eliminated && q.playerId !== controllerId).every(q => (q.deck?.hand || []).length < mineCount)) { notes.push('You do not have more cards in hand than each opponent.'); return true; }
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield' || ctrlOf(hit) !== controllerId || !hasType(game, hit.card, 'Land') || !hasType(game, hit.card, effect.subtype)) { notes.push(`No ${effect.subtype} is sacrificed.`); return true; }
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return true; }
    moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx });
    notes.push(`${nameOf(game, hit.card)} is sacrificed.`);
    run([{ kind: 'return-self', from: ['graveyard'] }]);
    bindings.__notDone = false;
    return true;
  }
  if (k === 'b163A-spell-draw') {
    const pid = bindings[effect.bind];
    const p = pid && playerOf(game, pid);
    if (p && !p.eliminated) run([{ kind: 'draw', scope: 'player', playerId: p.playerId, amount: 1 }]);
    else notes.push('Nobody draws a card.');
    return true;
  }
  if (k === 'b163A-splinter') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The artifact is no longer on the battlefield.'); return true; }
    const name = nameOf(game, hit.card), pid = ctrlOf(hit, controllerId), p = playerOf(game, pid);
    run([{ kind: 'exile', bind: effect.bind }]);
    if (!p) return true;
    let n = 0;
    for (const zone of ['graveyard', 'hand', 'remainingLibrary']) {
      for (const c of [...(p.deck[zone] || [])]) {
        if (nameOf(game, c) !== name) continue;
        moveCard(game, c.instanceId, 'exile', { onEvent: emitFx });
        n++;
      }
    }
    notes.push(`${p.displayName}'s graveyard, hand and library are searched: ${n} more card${n === 1 ? '' : 's'} named ${name} ${n === 1 ? 'is' : 'are'} exiled.`);
    bindings.__b163Asp = p.playerId;
    run([{ kind: 'shuffle-their', playerBind: '__b163Asp' }]);
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB163A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (typeof req.kind !== 'string' || !req.kind.startsWith('b163A-')) return false;
  const me = ctx?.player;
  const name = ctx?.sourceName || 'the spell';
  if (req.kind === 'b163A-each-other-draw') {
    const out = {};
    const others = (game.players || []).filter(q => !q.eliminated && q.playerId !== me?.playerId);
    for (const q of others) {
      const options = Array.from({ length: req.max + 1 }, (_, i) => ({ id: String(i), label: i === 0 ? 'Draw no cards' : `Draw ${i} card${i === 1 ? '' : 's'}` }));
      const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `You may draw up to ${req.max} cards.`, options }));
      out[q.playerId] = Math.max(0, Math.min(req.max, Math.floor(Number(pick) || 0)));
    }
    bindings[req.bind] = out;
    return true;
  }
  if (req.kind === 'b163A-reveal-pick') {
    // Disciple of Phenax: the player chooses which N cards from their hand to reveal (all of them when N is at least their hand size); you choose one; it is discarded.
    const q = (game.players || []).find(p => p.playerId === bindings[req.playerBind]);
    bindings[req.bind] = [];
    if (!q || q.eliminated) return true;
    const n = Math.max(0, Math.floor(Number(resolveAmount(game, me?.playerId, { kind: 'devotion', color: req.color }, bindings)) || 0));
    const hand = q.deck.hand || [];
    let shown = hand;
    if (n <= 0 || !hand.length) return true;
    if (n < hand.length) {
      const opt = c => util.cardOption(game, c, q, 'In your hand');
      const ids = [].concat(ask(`${key}:reveal`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: `${name} — ${q.displayName}`, prompt: `Reveal ${n} cards from your hand.`, options: hand.map(opt), min: n, max: n })));
      const chosen = hand.filter(c => ids.includes(c.instanceId));
      shown = chosen.length === n ? chosen : hand.slice(0, n);
    }
    if (shown.length === 1) { bindings[req.bind] = [shown[0].instanceId]; return true; }
    const pick = ask(`${key}:pick`, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${name} — choose a revealed card`, prompt: `${q.displayName} reveals ${shown.length} cards. Choose one: they discard it.`, options: shown.map(c => util.cardOption(game, c, me, 'Revealed')) }));
    bindings[req.bind] = shown.some(c => c.instanceId === pick) ? [pick] : [shown[0].instanceId];
    return true;
  }
  if (req.kind === 'b163A-sac-return') {
    bindings[req.bind] = null;
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    const mineCount = (me?.deck?.hand || []).length;
    if (!src || src.zone !== 'graveyard' || !(game.players || []).filter(q => !q.eliminated && q.playerId !== me?.playerId).every(q => (q.deck?.hand || []).length < mineCount)) return true;
    const pool = (me?.deck?.battlefield || []).filter(c => /\bLand\b/.test(typeOf(game, c)) && new RegExp(`\\b${req.subtype}\\b`).test(fullType(game, c)));
    if (!pool.length) return true;
    const pick = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${name} — sacrifice a ${req.subtype}?`, prompt: `You may sacrifice a ${req.subtype}. If you do, return ${name} from your graveyard to the battlefield.`,
      options: [...pool.map(c => util.cardOption(game, c, me, 'Sacrifice this')), { id: 'none', label: 'Don\u2019t sacrifice' }] }));
    bindings[req.bind] = pool.some(c => c.instanceId === pick) ? pick : null;
    return true;
  }
  if (req.kind === 'b163A-choice') {
    const options = req.options.map(o => ({ id: o, label: o.charAt(0).toUpperCase() + o.slice(1) }));
    const pick = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${name} — your choice`, prompt: `Choose ${req.label}.`, options }));
    bindings[req.bind] = req.options.includes(pick) ? pick : req.options[0];
    return true;
  }
  if (req.kind === 'b163A-spell-controller') {
    const item = (game.stack || []).find(x => x.id === bindings[req.stackBind]);
    const pid = item?.controllerId || null;
    const q = pid && (game.players || []).find(p => p.playerId === pid);
    if (!q || q.eliminated) { bindings[req.bind] = null; return true; }
    if (!req.mayDraw) { bindings[req.bind] = pid; return true; }
    const pick = ask(key, () => ({ ...base, playerId: pid, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Your spell was countered. You may draw a card.', options: [{ id: 'yes', label: 'Draw a card' }, { id: 'no', label: "Don't draw" }] }));
    bindings[req.bind] = pick === 'yes' ? pid : null;
    return true;
  }
  return false;
}

/** rules.js validateBlock: "can't be blocked this turn except by artifact creatures and/or red creatures" (Firefright Mage). Returns a reason, or '' when the block is fine. */
export function blockExceptReasonB163A(attacker, blockerDef) {
  if (!(attacker?.temporaryEffects || []).some(e => e?.kind === 'combat-restriction' && e.restriction === 'b163A-except-artifact-red')) return '';
  const artifact = /\bArtifact\b/.test(String(blockerDef?.typeLine || '').split('\u2014')[0]), red = (blockerDef?.colors || []).includes('R');
  return artifact || red ? '' : 'This attacker can be blocked only by artifact creatures and/or red creatures.';
}
