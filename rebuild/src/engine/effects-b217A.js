// Card rules batch 107 (agent A, seventh pass, last rows). All code here; other files have only hook lines. Every reader is gated
// on the card's name and matches its whole wording, so none can take over another card's line. Choices made as the spell or
// ability resolves are asked by gatherB217A (hooked in ops.js).
//  Corpse Cobble, Swallow Whole, Dream Salvage, Fog Patch, Welcome to the Fold, Reflect Damage, General's Regalia, Kithkin
//  Armor, Aegis of Honor, Plagiarize, Sungold Sentinel, Dead-Iron Sledge, Tajuru Paragon, Hezrou // Demonic Stench, Blaze
//  Commando.
import { definitionFor, locateCardInGame } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const field = game => (game.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
// The spell being resolved has already left game.stack: transactions.js keeps it as game.resolvingSpellId while its effects run.
const spellOnStack = (game, cardId) => (game.__resolvingFull?.card?.instanceId === cardId && (game.resolvingSpellId === cardId || game.__resolvingFull.kind === 'spell-copy') ? game.__resolvingFull : null)
  || (game.stack || []).find(x => (x.kind === 'spell' || x.kind === 'spell-copy') && x.card?.instanceId === cardId) || null;
const BLAZE = 'Whenever an instant or sorcery spell you control deals damage';
const HEZROU = 'Whenever one or more creatures you control become blocked';
const COLOR_NAME = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** Name, whole normalized wording, builder. */
const WHOLE = [
  [/^Corpse Cobble$/, /^Create an X\/X blue and black Zombie creature token with menace, where X is the total power of the sacrificed creatures$/i, c => {
    const t = c('Create a 1/1 blue and black Zombie creature token with menace.');
    return ok(t) && t.effects.length === 1 && t.effects[0].kind === 'create-token' ? done([{ kind: 'b217A-cobble', token: t.effects[0] }]) : null;
  }],
  [/^Swallow Whole$/, /^Exile target tapped creature\. Put a \+1\/\+1 counter on the creature tapped to pay this spell's additional cost$/i, c => {
    const t = c('Exile target tapped creature.');
    return ok(t) && t.requirements.length === 1 ? done([...t.effects, { kind: 'b217A-swallow-counter' }], t.requirements) : null;
  }],
  [/^Dream Salvage$/, /^Draw cards equal to the number of cards target opponent discarded this turn$/i, c => {
    const t = c('Target opponent discards a card.'), q = t?.requirements?.find(r => r.kind === 'player');
    return q ? done([{ kind: 'b217A-salvage', playerBind: q.bind }], [q]) : null;
  }],
  [/^Fog Patch$/, /^(?:Cast this spell only during the declare blockers step\. )?Attacking creatures become blocked$/i, () => done([{ kind: 'b217A-all-blocked' }])],
  [/^Welcome to the Fold$/, /^Gain control of target creature if its toughness is 2 or less\. If this spell's madness cost was paid, instead gain control of that creature if its toughness is X or less$/i, c => {
    const t = c('Gain control of target creature.'), q = t?.requirements?.[0];
    return ok(t) && t.requirements.length === 1 && t.effects.length === 1 && t.effects[0].kind === 'gain-control' ? done([{ kind: 'b217A-fold', bind: q.bind, gain: t.effects[0] }], [q]) : null;
  }],
  [/^Reflect Damage$/, /^The next time a source of your choice would deal damage this turn, that damage is dealt to that source's controller instead$/i, () => done([{ kind: 'b217A-reflect', pickBind: 'source217A' }])],
  [/^General's Regalia$/, /^The next time a source of your choice would deal damage to you this turn, that damage is dealt to target creature you control instead$/i, c => {
    const t = c('Destroy target creature you control.'), q = t?.requirements?.[0];
    return ok(t) && t.requirements.length === 1 ? done([{ kind: 'b217A-regalia', bind: q.bind, pickBind: 'source217A' }], [q]) : null;
  }],
  [/^Kithkin Armor$/, /^The next time a source of your choice would deal damage to enchanted creature this turn, prevent that damage$/i, () => done([{ kind: 'b217A-kithkin', pickBind: 'source217A' }])],
  [/^Aegis of Honor$/, /^The next time an instant or sorcery spell would deal damage to you this turn, that spell deals that damage to its controller instead$/i, () => done([{ kind: 'b217A-aegis' }])],
  [/^Plagiarize$/, /^Until end of turn, if target player would draw a card, instead that player skips that draw and you draw a card$/i, c => {
    const t = c('Target player draws a card.'), q = t?.requirements?.find(r => r.kind === 'player');
    return q ? done([{ kind: 'b217A-plagiarize', playerBind: q.bind }], [q]) : null;
  }],
  [/^Sungold Sentinel$/, /^(?:Coven \u2014 )?Choose a color\. This creature gains hexproof from that color until end of turn and can't be blocked by creatures of that color this turn(?:\. Activate only if you control three or more creatures with different powers)?$/i, () => done(
    [{ kind: 'b217A-coven-color', colorBind: 'color217A' }], [{ kind: 'color', bind: 'color217A', includeColorless: false, label: 'Choose a color' }])],
  [/^Dead-Iron Sledge$/, /^destroy both creatures$/i, () => done([{ kind: 'b217A-destroy-pair' }])],
  [/^Tajuru Paragon$/, /^(?:When this creature enters, )?if it was kicked, reveal the top six cards of your library\. You may put a card that shares a creature type with it from among them into your hand\. Put the rest on the bottom of your library in a random order$/i, c => {
    const k = c('If it was kicked, draw a card.'), t = c('Reveal the top six cards of your library. You may put a creature card from among them into your hand. Put the rest on the bottom of your library in a random order.');
    if (!ok(k) || !ok(t) || k.effects[0].kind !== 'condition' || t.effects.length !== 1 || t.effects[0].kind !== 'dig' || t.effects[0].picks.length !== 1) return null;
    // "shares a creature type with it": Tajuru Paragon is an Elf and also a Cleric, Rogue, Warrior and Wizard.
    const swap = x => ({ ...x, picks: x.picks.map(p => ({ ...p, filter: 'Elf, Cleric, Rogue, Warrior, or Wizard card' })) });
    return done([{ ...k.effects[0], skip: 1 }, swap(t.effects[0])], t.requirements.map(swap));
  }],
  [/^Hezrou(?: \/\/ Demonic Stench)?$|^Demonic Stench$/, /^each blocking creature gets -1\/-1 until end of turn$/i, () => done([{ kind: 'b217A-hezrou', who: 'blocking-mine' }])],
  [/^Hezrou(?: \/\/ Demonic Stench)?$|^Demonic Stench$/, /^Each creature that blocked this turn gets -1\/-1 until end of turn$/i, () => done([{ kind: 'b217A-hezrou', who: 'blocked-turn' }])],
];

export function wholeB217A(text, compileFn, sourceName = '') {
  const name = String(sourceName || '');
  if (!name) return null;
  const s = norm(text);
  for (const [who, re, build] of WHOLE) if (who.test(name) && re.test(s)) return build(compileFn);
  return null;
}

/** "Activate only if …" (activation-b64r.js): coven. */
export function activationRuleB217A(s) {
  if (!/^if you control three or more creatures with different powers$/i.test(s)) return null;
  return (g, pl) => new Set((pl.deck?.battlefield || []).filter(c => /\bCreature\b/.test(head(definitionFor(g, c)))).map(c => effectivePower(c, definitionFor(g, c), g))).size >= 3
    ? null : 'Only if you control three or more creatures with different powers.';
}

// --- Triggers -------------------------------------------------------------------------------------------------------------------
export const triggerKnownB217A = t => [BLAZE, HEZROU].includes(String(t || ''));
export function triggerMatchB217A(game, row, t, event) {
  const me = row.player?.playerId;
  const waiting = pred => (game.pendingTriggers || []).some(r => r.sourceId === row.card.instanceId && !r.onStack && r.event && pred(r.event));
  if (t === BLAZE) {
    if (!/^(?:damage-player|damage-permanent)$/.test(event.type) || event.combat || !(Number(event.amount || 0) > 0) || !event.sourceId) return false;
    const sp = spellOnStack(game, event.sourceId);
    if (!sp || sp.controllerId !== me || !/\b(?:Instant|Sorcery)\b/.test(head(definitionFor(game, sp.card)))) return false;
    return !waiting(e => e.sourceId === event.sourceId);   // one spell dealing damage to several things at once: once
  }
  if (t === HEZROU) {
    if (event.type !== 'blocks' || !event.attackerId) return false;
    const a = onField(game, event.attackerId);
    if (!a || ctrlOf(a) !== me) return false;
    return !waiting(e => e.type === 'blocks' && e.attackerId && (onField(game, e.attackerId) ? ctrlOf(onField(game, e.attackerId)) : null) === me);
  }
  return undefined;
}

// --- Choices made as the spell or ability resolves --------------------------------------------------------------------------------
export function gatherB217A(game, top, you, bindings, ask) {
  for (const e of top?.effects || []) {
    if (!['b217A-reflect', 'b217A-regalia', 'b217A-kithkin'].includes(e.kind)) continue;
    const rows = field(game).map(x => x.c);
    for (const x of game.stack || []) if (x.kind === 'spell' && x.card && x.id !== top.id) rows.push(x.card);
    if (!rows.length) continue;
    const source = definitionFor(game, top.card || { instanceId: bindings.sourceId })?.name || 'Choose a source';
    bindings[e.pickBind] = ask('b217A:source', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: 'Choose a source of damage.',
      options: rows.map(c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; }) }));
  }
}

// --- Damage shields (effects-b111.js shieldFitsB111) ---------------------------------------------------------------------------
/** Aegis of Honor: only an instant or sorcery spell's damage; it goes to that spell's controller. */
export function shieldFitsB217A(game, shield, sourceId) {
  const sp = sourceId ? spellOnStack(game, sourceId) : null;
  if (!sp || !/\b(?:Instant|Sorcery)\b/.test(head(definitionFor(game, sp.card)))) return false;
  shield.b179B = { to: sp.controllerId, controllerId: shield.b217A.controllerId };
  return true;
}

// --- Apply ----------------------------------------------------------------------------------------------------------------------
export function applyB217A(game, controllerId, effect, bindings, notes, run, emit) {
  const shields = () => (game.damagePrevention = game.damagePrevention || []);
  const srcCtrl = id => { const sp = spellOnStack(game, id); if (sp) return sp.controllerId; const h = locateCardInGame(game, id); return h ? ctrlOf(h) : null; };
  switch (effect.kind) {
    case 'b217A-cobble': {
      const n = Math.max(0, Number(bindings.sacrificedTotalPowerB187C || 0));
      run([{ ...effect.token, power: n, toughness: n }]);
      return;
    }
    case 'b217A-swallow-counter': {
      const h = onField(game, bindings.tappedCostB217A);
      if (!h) { notes.push('The creature tapped to pay the cost has left, so no counter is put on it.'); return; }
      run([{ kind: 'counter', bind: 'tappedCostB217A', counter: '+1/+1', amount: 1 }]);
      return;
    }
    case 'b217A-salvage': {
      const t = game.turnTally, n = t?.turn === Number(game.turnNumber || 0) ? Number(t.discards?.[bindings[effect.playerBind]] || 0) : 0;
      notes.push(`That player discarded ${n} card${n === 1 ? '' : 's'} this turn.`);
      if (n > 0) run([{ kind: 'draw', scope: 'you', amount: n }]);
      return;
    }
    case 'b217A-all-blocked': {
      for (const a of game.combatState?.attackers || []) {
        const already = a.blocked === true || Object.values(game.combatState?.blocks || {}).some(b => (b?.assignments || []).some(x => x.attackerId === a.instanceId));
        if (already) continue;
        a.blocked = true;
        const h = onField(game, a.instanceId);
        notes.push(`${(h && definitionFor(game, h.card)?.name) || 'A creature'} becomes blocked.`);
        emit({ type: 'blocks', attackerId: a.instanceId, blockerId: null, sourceId: a.instanceId, controllerId: null });
      }
      return;
    }
    case 'b217A-fold': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) { notes.push('The target is no longer on the battlefield.'); return; }
      const sp = spellOnStack(game, bindings.sourceId);
      const madness = (sp?.castMode || bindings.castModeB217A) === 'madness';
      const limit = madness ? Number(bindings.X || 0) : 2;
      const d = definitionFor(game, h.card);
      const tough = effectiveToughness(h.card, d, game);
      if (tough > limit) { notes.push(`Its toughness is ${tough}, more than ${limit}, so control does not change.`); return; }
      run([effect.gain]);
      return;
    }
    case 'b217A-reflect': {
      const id = bindings[effect.pickBind], to = id && srcCtrl(id);
      if (!to) { notes.push('There is no source to choose.'); return; }
      shields().push({ anyTarget: true, sourceId: id, amount: 99999, oneShot: true, expires: 'cleanup', b179B: { to, controllerId } });
      notes.push("The next time that source would deal damage this turn, it is dealt to its controller instead.");
      return;
    }
    case 'b217A-regalia': {
      const id = bindings[effect.pickBind], to = bindings[effect.bind];
      if (!id || !onField(game, to)) { notes.push('There is no source or creature, so nothing is redirected.'); return; }
      shields().push({ targetId: controllerId, sourceId: id, amount: 99999, oneShot: true, expires: 'cleanup', b179B: { to, controllerId } });
      notes.push('The next time that source would deal damage to you this turn, it is dealt to the creature instead.');
      return;
    }
    case 'b217A-kithkin': {
      // The Aura is sacrificed as the cost: the creature is the one it enchanted then.
      const id = bindings[effect.pickBind], host = bindings.__attached || bindings.attachedHostB217A;
      if (!id || !onField(game, host)) { notes.push('There is no source or enchanted creature, so nothing is prevented.'); return; }
      shields().push({ targetId: host, sourceId: id, amount: 99999, oneShot: true, expires: 'cleanup' });
      notes.push('The next time that source would deal damage to that creature this turn, it is prevented.');
      return;
    }
    case 'b217A-aegis': {
      shields().push({ targetId: controllerId, amount: 99999, oneShot: true, expires: 'cleanup', b217A: { controllerId } });
      notes.push("The next instant or sorcery spell that would deal damage to you this turn deals it to its controller instead.");
      return;
    }
    case 'b217A-plagiarize': {
      const who = bindings[effect.playerBind];
      if (!who || who === controllerId) { notes.push('You would skip your own draw and draw a card: nothing changes.'); return; }
      game.drawReplacementsB149A = [...(game.drawReplacementsB149A || []), { playerId: who, turn: game.turnNumber, repeatB217A: true, effects: [{ kind: 'b217A-draw-for', playerId: controllerId }], sourceId: bindings.sourceId || null }];
      notes.push('Until end of turn, that player’s draws are skipped and you draw instead.');
      return;
    }
    case 'b217A-draw-for': {
      const was = game.b217Adrawing;
      game.b217Adrawing = true;   // the replacement draw is not replaced again by another copy
      try { run([{ kind: 'draw', scope: 'you', amount: 1 }], effect.playerId); }
      finally { if (was) game.b217Adrawing = was; else delete game.b217Adrawing; }
      return;
    }
    case 'b217A-coven-color': {
      const color = bindings[effect.colorBind];
      const word = COLOR_NAME[color] || String(color || '').toLowerCase();
      const letter = Object.keys(COLOR_NAME).find(k => COLOR_NAME[k] === word);
      if (!letter) return;
      run([{ kind: 'grant-keyword', bind: 'sourceId', keyword: `hexproof from ${word}`, enabled: true, expires: 'cleanup' },
        { kind: 'combat-restriction', bind: 'sourceId', restriction: `cant-be-blocked-by-color-${letter}`, expires: 'cleanup' }]);
      return;
    }
    case 'b217A-destroy-pair': {
      const ids = [bindings.attackerB217A, bindings.blockerB217A].filter(id => onField(game, id));
      if (!bindings.attackerB217A || !bindings.blockerB217A) { notes.push('There is no blocking pair: nothing is destroyed.'); return; }
      ids.forEach((id, i) => { bindings[`pair217A${i}`] = id; });
      run(ids.map((id, i) => ({ kind: 'destroy', bind: `pair217A${i}` })));
      return;
    }
    case 'b217A-hezrou': {
      let ids;
      if (effect.who === 'blocking-mine') {
        const mine = new Set(field(game).filter(x => ctrlOf({ card: x.c, player: x.p }) === controllerId).map(x => x.c.instanceId));
        ids = Object.values(game.combatState?.blocks || {}).flatMap(b => b?.assignments || []).filter(x => mine.has(x.attackerId)).map(x => x.blockerId);
      } else ids = game.b190Bblocks?.turn === Number(game.turnNumber || 0) ? game.b190Bblocks.pairs.map(p => p[0]) : [];
      const list = [...new Set(ids)].filter(id => onField(game, id));
      list.forEach((id, i) => { bindings[`hez217A${i}`] = id; });
      run(list.map((id, i) => ({ kind: 'pump', bind: `hez217A${i}`, power: -1, toughness: -1, expires: 'cleanup' })));
      notes.push(`${list.length} creature${list.length === 1 ? '' : 's'} get -1/-1.`);
      return;
    }
    default: return;
  }
}

/** rules.js validateBlock: "Enchanted / Equipped creature can't be blocked by creatures with power N or greater / less." (Kithkin Armor). */
export function attachedPowerBlockB217A(game, attacker, blocker, blockerDef) {
  for (const { c } of field(game)) {
    if (c.attachedTo !== attacker.instanceId) continue;
    const m = String(definitionFor(game, c)?.oracleText || '').match(/(?:^|\n)(?:Enchanted|Equipped) creature can['\u2019]t be blocked by creatures with power (\d+) or (greater|less)\./i);
    if (!m) continue;
    const p = effectivePower(blocker, definitionFor(game, blocker) || blockerDef, game), n = Number(m[1]);
    if (m[2].toLowerCase() === 'less' ? p <= n : p >= n) return true;
  }
  return false;
}
