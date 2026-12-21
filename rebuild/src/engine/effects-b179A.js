// Phase 14 batch 69 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Hired Torturer: "Target opponent loses 2 life, then reveals a card at random from their hand."
//  - Planeswalker's Mirth: "Target opponent reveals a card at random from their hand. You gain life equal to that card's mana value."
//  - Planeswalker's Scorn: "... Target creature gets -X/-X until end of turn, where X is the revealed card's mana value." (no card = X 0)
//  - Extortion / Discordant Dirge: "Look at target player's hand and choose up to two cards from it. That player discards those cards." (Dirge: up to X, X = verse counters on this enchantment)
//  - Sadistic Augermage: "each player puts a card from their hand on top of their library" (each player picks privately; "target player/opponent" forms too)
//  - Twinstrike: "SELF deals N damage to each of two target creatures. Hellbent — Destroy those creatures instead if you have no cards in hand."
//  - Canopy Dragon: "This creature gains flying and loses trample until end of turn."
//  - Goblin Sappers: "Target creature you control can't be blocked this turn. Destroy it and this creature at end of combat."
//  - Kookus: "if you don't control a creature named X, this creature deals 3 damage to you and attacks this turn if able."
//  - Broken Visage: destroy target nonartifact attacking creature (can't be regenerated), then a black Spirit token with that creature's power and toughness, sacrificed at the next end step.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|spell|card|permanent|artifact|enchantment)|test card)$/i.test(name) || name === full || name === short); };
const mvOfCard = (game, card) => { const d = definitionFor(game, card); return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)); };
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB179A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '').replace(/\. activate only as a sorcery$/i, '');   // (the timing limit is the ability's own: checked where abilities are activated)
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const oppReq = () => { const r = c("Look at target opponent's hand."); const q = r?.requirements?.[0]; return ok(r) && r.requirements.length === 1 && q.kind === 'player' && q.scope === 'opponent' ? q : null; };

  // ---- Hired Torturer: the life loss first, then the random reveal (information only) ----
  if ((m = s.match(/^target opponent loses (\d+) life, then reveals a card at random from their hand$/i))) {
    const r = c(`Target opponent loses ${m[1]} life.`);
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'life' || e.deltaSign !== -1 || r.requirements.length !== 1 || q.kind !== 'player' || q.scope !== 'opponent' || e.bind !== q.bind) return null;
    return done([e, { kind: 'b179A-reveal-random', playerBind: q.bind }], r.requirements);
  }

  // ---- Planeswalker's Mirth: gain life equal to the revealed card's mana value (an empty hand reveals nothing: 0) ----
  if (/^target opponent reveals a card at random from their hand\. you gain life equal to that card's mana value$/i.test(s)) {
    const q = oppReq(), r = c("You gain life equal to that card's mana value.");
    const e = r?.effects?.[0];
    if (!q || !ok(r) || r.effects.length !== 1 || e.kind !== 'life' || e.deltaSign !== 1 || e.scope !== 'you' || e.amount?.kind !== 'binding' || e.amount.bind !== '__lastManaValue' || r.requirements.length) return null;
    return done([{ kind: 'b179A-reveal-random', playerBind: q.bind }, e], [q]);
  }

  // ---- Planeswalker's Scorn: -X/-X on the target creature, X = the revealed card's mana value ----
  if (/^target opponent reveals a card at random from their hand\. target creature gets -x\/-x until end of turn, where x is the revealed card's mana value$/i.test(s)) {
    const q = oppReq(), r = c('Target creature gets -1/-1 until end of turn.');
    const e = r?.effects?.[0], t = r?.requirements?.[0];
    if (!q || !ok(r) || r.effects.length !== 1 || e.kind !== 'pump' || e.power !== -1 || e.toughness !== -1 || r.requirements.length !== 1 || t.kind !== 'target' || t.bind !== e.bind || t.bind === q.bind) return null;
    return done([{ kind: 'b179A-reveal-random', playerBind: q.bind, shrink: { ...e } }], [q, t]);
  }

  // ---- Extortion: "look at … choose up to N cards … that player discards those cards" is the "reveals their hand" wording that is already read ----
  if ((m = s.match(/^look at target (player|opponent)'s hand and choose up to (one|two|three|four) cards? from it\. that player discards those cards$/i))) {
    const r = c(`Target ${m[1]} reveals their hand. You choose up to ${m[2]} cards from it. That player discards those cards.`);
    const pk = r?.effects?.[0], hq = r?.requirements?.[1];
    if (!ok(r) || r.effects.length !== 1 || pk.kind !== 'hand-pick-move' || pk.to !== 'graveyard' || r.requirements.length !== 2 || r.requirements[0].kind !== 'player' || hq.kind !== 'hand-pick' || hq.filter || hq.min !== 0 || hq.max !== NUM[m[2].toLowerCase()]) return null;
    return r;
  }

  // ---- Discordant Dirge: up to X cards, X = the verse counters on this enchantment ----
  if ((m = s.match(/^look at target opponent's hand and choose up to x cards from it, where x is the number of ([a-z]+) counters on (this [a-z]+|[^.]+?)\. that player discards those cards$/i)) && isSelf(m[2], sourceName)) {
    const r = c('Target opponent reveals their hand. You choose up to two cards from it. That player discards those cards.');
    const pk = r?.effects?.[0], hq = r?.requirements?.[1];
    if (!ok(r) || r.effects.length !== 1 || pk.kind !== 'hand-pick-move' || pk.to !== 'graveyard' || r.requirements.length !== 2 || r.requirements[0].kind !== 'player' || r.requirements[0].scope !== 'opponent' || hq.kind !== 'hand-pick') return null;
    return done(r.effects, [r.requirements[0], { ...hq, kind: 'b179A-hand-pick-counters', counter: m[1].toLowerCase(), label: `up to X cards from their hand (X = ${m[1].toLowerCase()} counters)` }]);
  }

  // ---- Sadistic Augermage (each player) / Chimney Imp style (target player or opponent): the player chooses a card from their hand, privately ----
  if ((m = s.match(/^(each player|target opponent|target player) puts a card from their hand on top of their library$/i))) {
    const who = /^each/i.test(m[1]) ? 'each' : 'target';
    const q = who === 'target' ? (/opponent/i.test(m[1]) ? oppReq() : (() => { const r = c("Look at target player's hand."); const x = r?.requirements?.[0]; return ok(r) && x?.kind === 'player' && x.scope === 'player' ? x : null; })()) : null;
    if (who === 'target' && !q) return null;
    return done([{ kind: 'b179A-put-top', bind: 'putTopB179A', who, playerBind: q?.bind || null }], [...(q ? [q] : []), { kind: 'b179A-put-top', bind: 'putTopB179A', who, playerBind: q?.bind || null }]);
  }

  // ---- Twinstrike: damage to each of two targets; with no cards in hand those creatures are destroyed instead ----
  if ((m = s.match(/^([^.]+?) deals (\d+) damage to each of (two|up to two) target creatures\. hellbent \u2014 destroy those creatures instead if you have no cards in hand$/i)) && isSelf(m[1], sourceName)) {
    const a = c(`${m[1]} deals ${m[2]} damage to each of ${m[3]} target creatures.`), b = c('Destroy up to two target creatures if you have no cards in hand.');
    const ea = a?.effects?.[0], qa = a?.requirements?.[0], cond = b?.effects?.[0], ed = b?.effects?.[1];
    if (!ok(a) || a.effects.length !== 1 || ea.kind !== 'b101-each-bound' || a.requirements.length !== 1 || qa.kind !== 'multi-target' || qa.bind !== ea.bind) return null;
    if (!ok(b) || b.effects.length !== 2 || cond.kind !== 'condition' || cond.test !== 'hand-exact' || cond.n !== 0 || cond.skip !== 1 || ed.kind !== 'destroy-many') return null;
    return done([{ ...cond, negate: true }, ea, { ...cond, failNote: ' ' }, { ...ed, bind: qa.bind }], a.requirements);
  }

  // ---- Canopy Dragon: "This creature gains flying and loses trample until end of turn." (two plain effects on the same creature) ----
  if ((m = s.match(/^(this creature|[^.]+?) gains ([a-z]+) and loses ([a-z]+) until end of turn$/i)) && isSelf(m[1], sourceName)) {
    const a = c(`This creature gains ${m[2]} until end of turn.`), b = c(`This creature loses ${m[3]} until end of turn.`);
    const ea = a?.effects?.[0], eb = b?.effects?.[0];
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length || b.requirements.length) return null;
    if (ea.kind !== 'grant-keyword' || eb.kind !== 'grant-keyword' || ea.bind !== 'sourceId' || eb.bind !== 'sourceId' || ea.enabled === false || eb.enabled !== false || ea.keyword === eb.keyword) return null;
    return done([ea, eb]);
  }

  // ---- Goblin Sappers: the creature can't be blocked; at end of combat both it and this creature are destroyed ----
  if (/^target creature you control can't be blocked this turn\. destroy it and this creature at end of combat$/i.test(s)) {
    const r = c("Target creature you control can't be blocked this turn. Destroy it at end of combat.");
    const e0 = r?.effects?.[0], dl = r?.effects?.[1];
    if (!ok(r) || r.effects.length !== 2 || e0.kind !== 'combat-restriction' || e0.restriction !== 'cant-be-blocked' || dl.kind !== 'delay' || dl.effects?.length !== 1 || dl.effects[0].kind !== 'destroy' || dl.effects[0].bind !== e0.bind || r.requirements.length !== 1) return null;
    return done([e0, { ...dl, effects: [dl.effects[0], { kind: 'destroy', bind: 'sourceId', soft: true }] }], r.requirements);
  }

  // ---- Kookus: the intervening "if" guards both the damage and the forced attack ----
  if ((m = s.match(/^(if you don't control an? [^,]+), (this creature|[^,]+?) deals (\d+) damage to you and attacks this turn if able$/i)) && isSelf(m[2], sourceName)) {
    const r = c(`${m[1]}, this creature deals ${m[3]} damage to you.`);
    const cond = r?.effects?.[0], dmg = r?.effects?.[1];
    if (!ok(r) || r.effects.length !== 2 || cond.kind !== 'condition' || cond.skip !== 1 || dmg.kind !== 'damage' || !dmg.toController || r.requirements.length) return null;
    return done([{ ...cond, skip: 2 }, dmg, { kind: 'combat-restriction', bind: 'sourceId', restriction: 'must-attack', expires: 'cleanup' }]);
  }

  // ---- Broken Visage: the token copies the destroyed creature's power and toughness (as it last was) ----
  if (/^destroy target nonartifact attacking creature\. it can't be regenerated\. create a black spirit creature token\. its power is equal to that creature's power and its toughness is equal to that creature's toughness\. sacrifice the token at the beginning of the next end step$/i.test(s)) {
    const a = c("Destroy target nonartifact attacking creature. It can't be regenerated."), b = c('Create a 1/1 black Spirit creature token. Sacrifice the token at the beginning of the next end step.');
    const ed = a?.effects?.[0], tk = b?.effects?.[0], dl = b?.effects?.[1];
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || ed.kind !== 'destroy' || !ed.noRegen || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].bind !== ed.bind) return null;
    if (b.effects.length !== 2 || tk.kind !== 'create-token' || tk.amount !== 1 || tk.power !== 1 || tk.toughness !== 1 || dl.kind !== 'delay' || dl.effects?.length !== 1 || dl.effects[0].kind !== 'sacrifice-ids') return null;
    return done([{ kind: 'b179A-visage', bind: ed.bind, destroy: ed, token: tk, delay: dl }], a.requirements);
  }
  return null;
}

/** Effects of this module (called from effects.js applyEffectsUnsafe for kinds starting 'b179A-'). */
export function applyB179A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  const nameOf = c => definitionFor(game, c)?.name || 'a card';
  const player = id => (game.players || []).find(q => q.playerId === id);

  if (k === 'b179A-reveal-random') {
    const p = player(bindings[effect.playerBind]);
    const hand = p?.deck?.hand || [];
    bindings.__lastManaValue = 0;
    if (!p || !hand.length) { notes.push(`${p?.displayName || 'The player'} has no cards in hand to reveal.`); }
    else {
      const card = hand[Math.floor(Math.random() * hand.length)], mv = mvOfCard(game, card);
      bindings.__lastManaValue = mv;
      notes.push(`${p.displayName} reveals ${nameOf(card)} at random (mana value ${mv}).`);
    }
    if (effect.shrink) { const mv = bindings.__lastManaValue; notes.push(...run([{ ...effect.shrink, power: -mv, toughness: -mv }])); }
    return true;
  }

  if (k === 'b179A-put-top') {
    const picks = bindings[effect.bind] || {};
    for (const q of game.players || []) {
      const id = picks[q.playerId];
      if (!id) continue;
      const c = (q.deck?.hand || []).find(x => x.instanceId === id);
      if (!c) { notes.push(`${q.displayName} puts nothing on top of their library.`); continue; }
      moveCard(game, id, 'library', { position: 'top', onEvent: emit });
      notes.push(`${q.displayName} puts a card from their hand on top of their library.`);
    }
    return true;
  }

  if (k === 'b179A-visage') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield; nothing happens.'); return true; }
    const d = definitionFor(game, hit.card);
    const power = Math.max(0, Number(effectivePower(hit.card, d, game) || 0)), toughness = Number(effectiveToughness(hit.card, d, game) || 0);
    notes.push(...run([effect.destroy]));
    bindings.lastCreated = [];
    notes.push(...run([{ ...effect.token, power, toughness }, effect.delay]));
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB179A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b179A-put-top') {
    const name = ctx?.sourceName || 'the effect', picks = {};
    const who = req.who === 'each' ? (game.players || []).filter(x => !x.eliminated) : (game.players || []).filter(x => x.playerId === bindings[req.playerBind]);
    for (const q of who) {
      const rows = q.deck?.hand || [];
      if (!rows.length) continue;
      const pick = rows.length === 1 ? rows[0].instanceId : ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', private: true, title: `${name} \u2014 ${q.displayName}`,
        prompt: `${q.displayName}: choose a card from your hand to put on top of your library.`, options: rows.map(c => util.cardOption(game, c, q, 'In your hand')) }));
      if (rows.some(c => c.instanceId === pick)) picks[q.playerId] = pick;
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.kind === 'b179A-hand-pick-counters') {
    // Dirge: X = the counters on the source (the source is sacrificed as a cost: ops.js kept its counters as it was activated; a source that stays still has them)
    const q = util.playerById(game, bindings[req.playerBind]);
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId)?.card : null;
    const x = Math.max(0, Number(bindings.b179ACounters?.[req.counter] ?? src?.counters?.[req.counter] ?? 0));
    const hand = q?.deck?.hand || [];
    const max = Math.min(x, hand.length);
    if (!q || !max) { bindings[req.bind] = []; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', private: true, title: `${ctx?.sourceName || 'The ability'} \u2014 ${q.displayName}'s hand`,
      prompt: `${q.displayName} reveals their hand. Choose up to ${max} card${max === 1 ? '' : 's'}.`,
      options: hand.map(c => util.cardOption(game, c, q, util.defOf(game, c)?.typeLine || '')), min: 0, max }));
    return true;
  }
  return false;
}
