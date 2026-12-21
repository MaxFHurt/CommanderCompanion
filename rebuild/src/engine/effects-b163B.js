// Phase 15 batch 53 (agent B): by-hand cards from the popularity list. All code here; shared files have only small hook lines.
//  - Hellfire: "Destroy all nonblack creatures. SELF deals X plus 3 damage to you, where X is the number of creatures that died this way."
//  - Rix Maadi Guildmage: "Target player who lost life this turn loses 1 life." (the target is chosen freely; nothing happens if that player did not lose life)
//  - Swift Silence: "Counter all other spells. Draw a card for each spell countered this way." (a spell that can't be countered stays and is not counted)
//  - Flames of the Blood Hand: "... deals 4 damage to target player or planeswalker. The damage can't be prevented. If that player or that planeswalker's controller would gain life this turn, that player gains no life instead."
//  - Radiance with a plain effect (Surge of Zeal, Wojek Siren, Rally the Righteous): "Target creature and each other creature that shares a color with it gain haste / get +1/+1 / untap".
//  - Sweep (Charge Across the Araba, Plow Through Reito, Barrel Down Sokenzan): "Return any number of Plains you control to their owner's hand. <effect scaled by the number returned>."
//  - Worf, Still Not Merry: "For each attacking non-Faerie creature, create a tapped and attacking 1/1 blue Faerie creature token with flying."
//  - Brooding Saurian: "Each player gains control of all nontoken permanents they own."
//  - Nether Spirit: "If this card is the only creature card in your graveyard, you may return this card to the battlefield."
//  - Academy Researchers: "You may put an Aura card from your hand onto the battlefield attached to this creature." (only Auras that enchant any creature are offered)
//  - Ignorant Bliss: "Exile all cards from your hand face down. At the beginning of the next end step, return those cards to your hand, then draw a card."
//  - Shrewd Negotiation: "Exchange control of target artifact you control and target artifact or creature you don't control."
import { definitionFor, locateCardInGame, moveCard, changeControl } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const front = d => String(d?.typeLine || '').split('\u2014')[0];
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const isToken = (game, c) => !!c?.token || /^Token\b/.test(String(definitionFor(game, c)?.typeLine || ''));
const SWEEP_LANDS = { plains: 'Plains', islands: 'Island', swamps: 'Swamp', mountains: 'Mountain', forests: 'Forest' };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB163B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const selfRx = `(?:this (?:creature|artifact|permanent|spell|card|enchantment)|${escRx(String(sourceName).toLowerCase())}|${escRx(String(sourceName).split(',')[0].toLowerCase())})`;

  // --- Hellfire
  if ((m = s.match(new RegExp(`^destroy all ([a-z ]+ creatures)\\. ${selfRx} deals x plus (\\d+) damage to you, where x is the number of creatures that died this way\\.?$`, 'i')))) {
    const d = compileFn(`Destroy all ${m[1]}.`, { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'zone-each' || !d.effects[0].destroy || d.requirements.length) return null;
    const count = { kind: 'b101-this-way', mine: false, nontoken: false, not: [], types: ['creature'] };
    return done([d.effects[0], { kind: 'damage', amount: { kind: 'b101-math', op: 'plus', a: count, b: Number(m[2]) }, toController: true, sourceName }]);
  }

  // --- Rix Maadi Guildmage
  if ((m = s.match(/^target player who lost life this turn loses (\d+) life\.?$/i))) {
    const r = compileFn(`Target player loses ${m[1]} life.`, { sourceName });
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'life' || e.deltaSign !== -1 || !e.bind || r.requirements.length !== 1 || q.kind !== 'player' || q.bind !== e.bind) return null;
    return done([{ kind: 'condition', test: 'b163B-bound-lost-life', bind: e.bind, skip: 1, failNote: 'That player did not lose life this turn.' }, e], r.requirements);
  }

  // --- Swift Silence
  if (/^counter all other spells\. draw a card for each spell countered this way\.?$/i.test(s)) return done([{ kind: 'b163B-counter-others' }]);

  // --- Flames of the Blood Hand
  if ((m = s.match(new RegExp(`^(${selfRx} deals \\d+ damage to target player or planeswalker\\. the damage can't be prevented)\\. if that player or that planeswalker's controller would gain life this turn, that player gains no life instead\\.?$`, 'i')))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    const dmg = r?.effects?.find(e => e.kind === 'damage');
    if (!ok(r) || !dmg || !dmg.bind || r.requirements.length !== 1 || r.requirements[0].bind !== dmg.bind) return null;
    return done([{ kind: 'b163B-no-gain', bind: dmg.bind }, ...r.effects], r.requirements);
  }

  // --- Radiance with a plain effect
  if ((m = s.match(/^(?:radiance \u2014 )?(?:target creature and each other creature that shares a color with it (gain|get) (.+)|untap target creature and each other creature that shares a color with it\.?)$/i))) {
    const single = m[1] ? `Target creature ${m[1].toLowerCase() === 'gain' ? 'gains' : 'gets'} ${m[2]}` : 'Untap target creature.';
    const r = compileFn(single, { sourceName });
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || !['grant-keyword', 'untap', 'pump'].includes(e.kind) || e.bind !== 'target0' || r.requirements.length !== 1 || q.kind !== 'target' || !/^target creature$/i.test(q.scope)) return null;
    return done([{ kind: 'b163B-radiance', bind: e.bind, fx: e }], r.requirements);
  }

  // --- Sweep
  if ((m = s.match(/^sweep \u2014 return any number of (plains|islands|swamps|mountains|forests) you control to their owner's hand\. (.+?)\.?$/i))) {
    const sub = SWEEP_LANDS[m[1].toLowerCase()], bind = 'b163Bsweep0', rest = m[2].toLowerCase();
    const per = `for each ${sub.toLowerCase()} returned this way`, twice = `equal to twice the number of ${m[1].toLowerCase()} returned this way`;
    let src = null, mul = 1;
    if (rest === `creatures you control get +1/+1 until end of turn ${per}`) src = 'Creatures you control get +1/+1 until end of turn.';
    else if (rest === `target creature gets +1/+1 until end of turn ${per}`) src = 'Target creature gets +1/+1 until end of turn.';
    else if (new RegExp(`^${selfRx} deals damage to target creature ${escRx(twice)}$`, 'i').test(rest)) { src = `${sourceName} deals 1 damage to target creature.`; mul = 2; }
    if (!src) return null;
    const r = compileFn(src, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || !['pump-each', 'pump', 'damage'].includes(e.kind) || r.requirements.some(q => q.kind === 'number')) return null;
    return done([{ kind: 'b163B-sweep', sub, bind, mul, fx: e }], [{ kind: 'b163B-bf-pick', bind, sub, label: `any number of ${m[1].toLowerCase()} you control to return to your hand` }, ...r.requirements]);
  }

  // --- Worf, Still Not Merry
  if ((m = s.match(/^for each attacking non-([a-z]+) creature, (create .+)$/i))) {
    const r = compileFn(`${m[2]}`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'create-token' || e.amount !== 1 || !e.attacking || r.requirements.length) return null;
    return done([{ kind: 'b163B-per-attacker', nonSub: m[1], token: e }]);
  }

  // --- Brooding Saurian
  if (/^each player gains control of all nontoken permanents they own\.?$/i.test(s)) return done([{ kind: 'b163B-return-control' }]);

  // --- Nether Spirit
  if (new RegExp(`^if this card is the only creature card in your graveyard, you may return ${selfRx} to the battlefield\\.?$`, 'i').test(s)) {
    const r = compileFn('You may return this card from your graveyard to the battlefield.', { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.requirements.length !== 1 || r.requirements[0].kind !== 'yes-no') return null;
    const gate = { test: 'b163B-only-creature-gy' };
    return done([{ kind: 'condition', ...gate, skip: 2 }, ...r.effects], r.requirements.map(q => ({ ...q, onlyIf: gate })));
  }

  // --- Academy Researchers
  if (new RegExp(`^you may put an aura card from your hand onto the battlefield attached to ${selfRx}\\.?$`, 'i').test(s))
    return done([{ kind: 'b163B-aura-from-hand', bind: 'b163Baura0' }], [{ kind: 'b163B-hand-aura', bind: 'b163Baura0', label: 'an Aura card from your hand' }]);

  // --- Ignorant Bliss
  if (/^exile all cards from your hand face down\. at the beginning of the next end step, return those cards to your hand, then draw a card\.?$/i.test(s)) return done([{ kind: 'b163B-hand-away' }]);

  // --- Shrewd Negotiation
  if (/^exchange control of target artifact you control and target artifact or creature you don't control\.?$/i.test(s))
    return done([{ kind: 'b134B-exchange-control', a: 'target0', b: 'target1' }],
      [{ kind: 'target', bind: 'target0', scope: 'target artifact you control', label: 'target artifact you control' }, { kind: 'target', bind: 'target1', scope: "target artifact or creature you don't control", label: "target artifact or creature you don't control" }]);

  return null;
}

/** Conditions (effects.js conditionHolds hook): undefined when the test is not ours. */
export function conditionHoldsB163B(game, controllerId, effect, bindings) {
  if (effect.test === 'b163B-bound-lost-life') {
    const id = bindings[effect.bind];
    return !!id && game.lostLifeTurn?.[id] === game.turnNumber;
  }
  if (effect.test === 'b163B-only-creature-gy') {
    const me = playerOf(game, controllerId), src = bindings.sourceId;
    const creatures = (me?.deck?.graveyard || []).filter(c => /\bCreature\b/.test(front(definitionFor(game, c))));
    return creatures.length === 1 && creatures[0].instanceId === src;
  }
  return undefined;
}

/** The creatures a radiance group holds: the target and every other creature that shares a color with it (colorless shares none). */
function colorGroup(game, id) {
  const hit = locateCardInGame(game, id);
  if (!hit || hit.zone !== 'battlefield') return [];
  const cols = definitionFor(game, hit.card)?.colors || [];
  const ids = [id];
  if (cols.length) for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
    if (c.instanceId === id || !/\bCreature\b/.test(front(definitionFor(game, c)))) continue;
    if ((definitionFor(game, c)?.colors || []).some(k => cols.includes(k))) ids.push(c.instanceId);
  }
  return ids;
}

export function applyB163B(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  if (k === 'b163B-counter-others') {
    const mine = bindings.sourceId, ids = (game.stack || []).filter(x => x.kind === 'spell' && x.card?.instanceId !== mine).map(x => x.id);
    let n = 0;
    for (const id of ids) {
      try { run([{ kind: 'counter-spell', stackId: id }]); } catch { continue; }
      if (!(game.stack || []).some(x => x.id === id)) n++;
    }
    notes.push(`${n} spell${n === 1 ? ' is' : 's are'} countered.`);
    if (n) run([{ kind: 'draw', scope: 'you', amount: n }]);
    return true;
  }
  if (k === 'b163B-no-gain') {
    const id = bindings[effect.bind], pl = playerOf(game, id), hit = !pl && id ? locateCardInGame(game, id) : null;
    const pid = pl ? pl.playerId : hit?.zone === 'battlefield' ? (hit.card.controllerId || hit.player?.playerId) : null;
    if (!pid) return true;
    game.noLifeGainB163B = [...(game.noLifeGainB163B || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, playerId: pid }];
    notes.push(`${playerOf(game, pid)?.displayName || 'That player'} gains no life this turn.`);
    return true;
  }
  if (k === 'b163B-radiance') {
    const ids = colorGroup(game, [].concat(bindings[effect.bind] || [])[0]);
    if (!ids.length) { notes.push('The target is no longer on the battlefield.'); return true; }
    for (const id of ids) { bindings.__b163Brad = id; run([{ ...effect.fx, bind: '__b163Brad' }]); }
    return true;
  }
  if (k === 'b163B-sweep') {
    let n = 0;
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== controllerId) continue;
      if (!new RegExp(`\\b${effect.sub}\\b`).test(String(definitionFor(game, hit.card)?.typeLine || '').split('\u2014').slice(1).join(' '))) continue;
      const nm = nameOf(game, hit.card);
      moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`${nm} returns to its owner's hand.`);
      n++;
    }
    const amt = n * (effect.mul || 1), f = effect.fx;
    if (n) run([f.kind === 'damage' ? { ...f, amount: amt } : { ...f, power: amt, toughness: amt }]);
    else notes.push('No land was returned, so nothing more happens.');
    return true;
  }
  if (k === 'b163B-per-attacker') {
    const sub = String(effect.nonSub).toLowerCase();
    let n = 0;
    for (const a of game.combatState?.attackers || []) {
      const hit = locateCardInGame(game, a.instanceId);
      if (!hit || hit.zone !== 'battlefield') continue;
      const d = definitionFor(game, hit.card), types = String(d?.typeLine || '').split('\u2014').slice(1).join(' ').toLowerCase();
      if (new RegExp(`\\b${escRx(sub)}\\b`).test(types) || /\bchangeling\b/i.test(`${(d?.keywords || []).join(' ')} ${d?.oracleText || ''}`)) continue;
      n++;
    }
    if (!n) { notes.push('There are no attacking creatures to count.'); return true; }
    run([{ ...effect.token, amount: n }]);
    return true;
  }
  if (k === 'b163B-return-control') {
    let n = 0;
    for (const p of game.players || []) for (const c of [...(p.deck?.battlefield || [])]) {
      if (isToken(game, c)) continue;
      const owner = c.ownerId && playerOf(game, c.ownerId);
      if (!owner || owner.playerId === (c.controllerId || p.playerId) || owner.eliminated) continue;
      const nm = nameOf(game, c);
      try { changeControl(game, c.instanceId, owner.playerId, { bindings }); notes.push(`${owner.displayName} gains control of ${nm}.`); n++; } catch { /* gone */ }
    }
    if (!n) notes.push('Every nontoken permanent is already with its owner.');
    return true;
  }
  if (k === 'b163B-aura-from-hand') {
    const id = bindings[effect.bind], host = bindings.sourceId, h = id && id !== 'none' && (me?.deck?.hand || []).find(c => c.instanceId === id);
    const hostHit = host && locateCardInGame(game, host);
    if (!h || !hostHit || hostHit.zone !== 'battlefield') { notes.push('No Aura was put onto the battlefield.'); return true; }
    const nm = nameOf(game, h);
    moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
    bindings.__b163Baura = id; bindings.__b163Bhost = host;
    run([{ kind: 'attach', equipmentBind: '__b163Baura', creatureBind: '__b163Bhost' }]);
    notes.push(`${me?.displayName || 'You'} put${me ? 's' : ''} ${nm} onto the battlefield attached to ${nameOf(game, hostHit.card)}.`);
    return true;
  }
  if (k === 'b163B-hand-away') {
    const ids = (me?.deck?.hand || []).map(c => c.instanceId);
    for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
    notes.push(`${ids.length} card${ids.length === 1 ? ' is' : 's are'} exiled face down from your hand.`);
    run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b163B-return-ids', ids, ownerId: controllerId }, { kind: 'draw', scope: 'you', amount: 1 }], requirements: [] }]);
    return true;
  }
  if (k === 'b163B-return-ids') {
    let n = 0;
    for (const id of effect.ids || []) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'exile') continue;
      moveCard(game, id, 'hand', { onEvent: emit });
      n++;
    }
    notes.push(`${n} card${n === 1 ? ' returns' : 's return'} to your hand.`);
    return true;
  }
  return false;
}

/** Questions asked as the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB163B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b163B-bf-pick') {
    const me = ctx?.player;
    const rows = (me?.deck?.battlefield || []).filter(c => (c.controllerId || me.playerId) === me.playerId && new RegExp(`\\b${req.sub}\\b`).test(String(util.defOf(game, c)?.typeLine || '').split('\u2014').slice(1).join(' '))).map(c => util.cardOption(game, c, me, 'Your battlefield'));
    bindings[req.bind] = rows.length ? [].concat(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', title, prompt: `Choose ${req.label} (none is fine).`, options: rows, min: 0, max: rows.length })) || []) : [];
    return true;
  }
  if (req.kind === 'b163B-hand-aura') {
    const me = ctx?.player;
    // Only Auras that can enchant any creature are offered (the game does not check other "Enchant …" limits here).
    const rows = (me?.deck?.hand || []).filter(c => { const d = util.defOf(game, c); return /\bAura\b/.test(String(d?.typeLine || "")) && /^Enchant creature(?: you control)?\s*(?:\(|$)/im.test(String(d?.oracleText || '')); }).map(c => util.cardOption(game, c, me, 'In your hand'));
    if (!rows.length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, private: true, kind: 'choose-one', title, prompt: `You may put ${req.label} onto the battlefield attached to ${ctx?.sourceName || 'this creature'}.`, options: rows, allowNone: true, noneLabel: 'None' })) || null;
    return true;
  }
  return false;
}
