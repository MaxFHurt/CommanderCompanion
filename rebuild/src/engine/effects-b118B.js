// Phase 14 batch 8, agent B (rules long tail): small new wordings, each read exactly or left by hand.
//  - Heartwood tokens (Aerid Konstrari, Tenured Tethermage, Hungering Puppetbeast)
//  - "Each opponent exiles the top card of their library." (Fathom Feeder)
//  - "For each opponent who can't, you draw a card." / "Each opponent who can't loses 3 life." after "each opponent discards a card"
//    (Refurbished Familiar, Aclazotz, Entropic Battlecruiser, Liliana, Waker of the Dead): who can't = no discard event from that player
//  - "If you don't, put a +1/+1 counter on it." after "mill three cards. You may put a land card from among them into your hand."
//    (Ainok Wayfarer, Ostrich-Horse, Blanchwood Prowler, Fallaji Archaeologist) and "If you can't, create a Treasure token." (Patient Naturalist)
//  - "You may sacrifice a Food. If you do, target creature gets +4/+4. Otherwise, that creature gets +2/+2." (Pippin's Bravery, Insatiable Appetite)
//  - "The damage can't be prevented." after a damage instruction (Combust, Pinpoint Avalanche)
//  - "Shuffle enchanted creature into its owner's library." (Dramatic Accusation, Stay Hidden, Stay Silent)
//  - "this creature gets +X/+0 until end of turn, where X is the amount of mana spent to cast that spell." (Aberrant Manawurm)
import { numberFromText, locateCardInGame, compileEffectText, moveCard, definitionFor } from './effects.js';
import { normalizeSelfB113 } from './effects-b113.js';

export const QUICK_B118B = /heartwood token|creature token with "This (?:token|creature)'?s power and toughness are each equal to the number of|^you gain life equal to the life you'?ve lost this turn|^(?:they lose \d+ life for each spell they'?ve cast this turn|(?:this creature|SELFNAME|[A-Z][\w ,'-]+) deals damage to that player equal to the number of noncreature spells they'?ve cast this turn)|^target player mills half their library, rounded up| deals \w+ damage to the player or planeswalker it'?s attacking|^goad each creature target player controls|^each opponent exiles the top|^shuffle enchanted creature into its owner'?s library|amount of mana spent to cast that spell\.?$/i;
const num = w => { const s = String(w ?? '').toLowerCase(); return /^\d+$/.test(s) ? Number(s) : ({ a: 1, an: 1, one: 1 })[s] ?? numberFromText(s); };

/** One-sentence readers. */
export function compileB118B(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // Heartwood: "It's a red and green artifact with '{T}: Add {R} or {G}.'"
  if ((m = t.match(/^create (a|an|one|two|three|\d+) (tapped )?Heartwood tokens?$/i)))
    return { effects: [{ kind: 'create-token', amount: num(m[1]), name: 'Heartwood', typeLine: 'Token Artifact', colors: ['R', 'G'], oracleText: '{T}: Add {R} or {G}.', ...(m[2] ? { tapped: true } : {}) }], requirements: [] };
  // "Each opponent exiles the top card of their library." (Fathom Feeder)
  if ((m = t.match(/^each opponent exiles the top (card|two cards|three cards|four cards|five cards|\d+ cards) of their library$/i)))
    return { effects: [{ kind: 'b118B-exile-top', amount: /^card$/i.test(m[1]) ? 1 : num(m[1].split(' ')[0]) }], requirements: [] };
  // "Whenever a creature you control attacks, this creature deals 1 damage to the player or planeswalker it's attacking." (Hellrider): "it" is the attacker of the trigger
  if ((m = normalizeSelfB113(t).match(/^this (?:creature|permanent) deals (one|two|three|four|five|\d+) damage to the player or planeswalker it'?s attacking$/i)))
    return { effects: [{ kind: 'b116A-attacked-damage', amount: num(m[1]), sourceName }], requirements: [] };
  // "You gain life equal to the life you've lost this turn." (Children of Korlis)
  if (/^you gain life equal to the life you'?ve lost this turn$/i.test(t))
    return { effects: [{ kind: 'life', scope: 'you', amount: { kind: 'b118B-lost-this-turn' }, deltaSign: 1 }], requirements: [] };
  // "Whenever a player casts a spell, they lose 1 life for each spell they've cast this turn." (Rug of Smothering): "they" = the caster of the trigger
  if ((m = t.match(/^they lose (one|\d+) life for each spell they'?ve cast this turn$/i)) && num(m[1]) === 1)
    return { effects: [{ kind: 'life', scope: 'you', forPlayerBind: 'eventPlayer', amount: { kind: 'b118B-cast-count', noncreature: false }, deltaSign: -1 }], requirements: [] };
  // "Whenever a player casts a noncreature spell, this creature deals damage to that player equal to the number of noncreature spells they've cast this turn." (Magebane Lizard)
  if (/^(?:this creature|this permanent|.+?) deals damage to that player equal to the number of noncreature spells they'?ve cast this turn$/i.test(normalizeSelfB113(t)) && /^this (?:creature|permanent) /i.test(normalizeSelfB113(t)))
    return { effects: [{ kind: 'damage', amount: { kind: 'b118B-cast-count', noncreature: true }, bind: 'eventPlayer', sourceName }], requirements: [] };
  // "target player mills half their library, rounded up" (Fleet Swallower)
  if (/^target player mills half their library, rounded up$/i.test(t))
    return { effects: [{ kind: 'b118B-mill-half', playerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: 'player', label: 'target player' }] };
  // "create a green and white Elemental creature token with 'This token's power and toughness are each equal to the number of creatures you control.'" (Vernal Sovereign, Voice of Resurgence):
  // a 0/0 whose size combat.js adds from the text (it reads "This creature's …"), so the token is as big as the count, counting itself
  if ((m = t.replace(/^Create/, 'create').match(/^create (?:a|an|one) ((?:(?:white|blue|black|red|green)(?:,? and | and |, )?)+) ((?:[A-Z][a-z'-]+ )+)creature token with "This (?:token|creature)'s power and toughness are each equal to the number of (creatures|lands|artifacts|enchantments|permanents|Forests|Islands|Swamps|Mountains|Plains) you control\.?"$/))) {   // b134B: basic land types too
    const COL = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }, colors = m[1].match(/white|blue|black|red|green/g).map(w => COL[w]), sub = m[2].trim();
    return { effects: [{ kind: 'create-token', amount: 1, power: 0, toughness: 0, name: sub, typeLine: `Token Creature — ${sub}`, colors, keywords: [], oracleText: `This creature's power and toughness are each equal to the number of ${m[3]} you control.` }], requirements: [] };
  }
  // "goad each creature target player controls" (Geode Rager): b114 reads the "target opponent" form
  if (/^goad each creature target player controls$/i.test(t))
    return { effects: [{ kind: 'b118B-goad-player', playerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: 'player', label: 'target player' }] };
  // "Shuffle enchanted creature into its owner's library." (Dramatic Accusation, Stay Hidden, Stay Silent)
  if (/^shuffle enchanted creature into its owner'?s library$/i.test(t)) return { effects: [{ kind: 'b118B-shuffle-into', bind: '__attached' }], requirements: [] };
  // "this creature gets +X/+0 until end of turn, where X is the amount of mana spent to cast that spell" (Aberrant Manawurm: a spell-cast trigger)
  if ((m = normalizeSelfB113(t).match(/^(?:this (?:creature|permanent)) gets \+X\/\+(0) until end of turn, where X is the amount of mana spent to cast that spell$/i)))
    return { effects: [{ kind: 'set-x', amount: { kind: 'binding', bind: 'eventManaSpent' } }, { kind: 'pump', bind: 'sourceId', power: '+X', toughness: '+0', expires: 'cleanup' }], requirements: [] };
  return null;
}

/** Clauses that depend on the part before them. `bridge(clause)` is effects.js's pronoun bridge ("that creature gets …" about an earlier target).
 *  Returns a part {effects, requirements, unsupported} or null. May adjust the last part (the damage that "can't be prevented"). */
export function compilePriorB118B(clause, parts, sourceName, bridge) {
  const t = String(clause || '').trim().replace(/\.$/, '');
  const last = parts[parts.length - 1], lastFx = last?.effects || [];
  if (!last || last.unsupported?.length || !lastFx.length) return null;
  const inner = text => { const r = compileEffectText(text.charAt(0).toUpperCase() + text.slice(1) + '.', { sourceName }); return r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length ? r.effects : null; };
  let m;
  // "If you don't, put a +1/+1 counter on this creature." / "If you can't, create a Treasure token." after a pick from among milled cards
  if ((m = t.match(/^if you (don'?t|can'?t), (.+)$/i)) && lastFx[lastFx.length - 1].kind === 'dig') {
    const dig = lastFx[lastFx.length - 1];
    if ((dig.picks || []).length !== 1 || dig.playerBind || dig.picks[0].to !== 'hand' || !dig.rest?.mill) return null;
    const optional = Number(dig.picks[0].min) === 0;   // "you may put": don't; "put a land card …": can't
    if (optional !== /^don/i.test(m[1])) return null;
    const then = inner(m[2]);
    if (!then) return null;
    return { effects: [{ kind: 'b118B-if-no-pick', bind: dig.bind, then }], requirements: [], unsupported: [] };
  }
  // "For each opponent who can't, you draw a card." / "Each opponent who can't loses 3 life." right after "each opponent discards a card"
  if ((m = t.match(/^for each opponent who can'?t, you draw (a|one|two|three|\d+) cards?$/i) || t.match(/^each opponent who can'?t loses (\d+|one|two|three|four|five) life$/i))) {
    const d = lastFx[lastFx.length - 1];
    if (d.kind !== 'discard' || !/^(?:each-opponent|each-player)$/.test(d.scope) || d.amount !== 1 || lastFx.length !== 1) return null;
    return /draw/i.test(t) ? { effects: [{ kind: 'b118B-cant-discard', draw: num(m[1]) }], requirements: [], unsupported: [] }
      : { effects: [{ kind: 'b118B-cant-discard', life: num(m[1]) }], requirements: [], unsupported: [] };
  }
  // "Otherwise, that creature gets +2/+2 until end of turn." after "You may sacrifice a Food. If you do, target creature gets +4/+4 …"
  if ((m = t.match(/^(?:otherwise|if you don'?t),? (.+)$/i))) {   // "If you don't" right after a "may … If you do, …" pair means the same
    const cond = lastFx[0];
    if (cond?.kind !== 'condition' || cond.test !== 'chosen' || !/^mayDo\d+$/.test(cond.bind || '')) return null;
    const text = m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.', body = bridge(text), fx = body ? (!body.unsupported?.length && !body.requirements.length ? body.effects : null) : inner(m[1]);
    if (!fx || !fx.length) return null;
    return { effects: [{ kind: 'b118B-otherwise', bind: cond.bind, then: fx }], requirements: [], unsupported: [] };
  }
  // "That player discards a card at random. If the player does, they draw a card." (Skullknocker Ogre): "they" = the player who discarded
  if ((m = t.match(/^if the player does, they draw (a|one|two|three|\d+) cards?$/i))) {
    const d = lastFx[lastFx.length - 1];
    if (d.kind !== 'b101-discard-random' || d.forPlayerBind !== 'eventPlayer' || lastFx.length !== 1) return null;
    return { effects: [{ kind: 'b118B-if-discarded', playerBind: 'eventPlayer', then: [{ kind: 'draw', scope: 'you', amount: num(m[1]), forPlayerBind: 'eventPlayer' }] }], requirements: [], unsupported: [] };
  }
  // "The damage can't be prevented." after "… deals 5 damage to target …": the damage before it ignores prevention.
  if (/^the damage can'?t be prevented$/i.test(t)) {
    const at = lastFx.findIndex(e => e.kind === 'damage');
    if (lastFx.some(e => e.kind !== 'damage') || at !== 0 || lastFx.length > 2) return null;
    parts[parts.length - 1] = { ...last, effects: [{ kind: 'b118B-unpreventable', on: true }, ...lastFx] };
    return { effects: [{ kind: 'b118B-unpreventable', on: false }], requirements: [], unsupported: [] };
  }
  return null;
}

/** "You may sacrifice an artifact. If you don't, tap this creature and it deals 2 damage to you." (Yawgmoth Demon) / "You may discard a card. If you don't,
 *  sacrifice this creature and draw a card." (Lim-Dul's Paladin): a yes/no, the sacrifice or discard, and the rest only when it was not done. */
export function compileMayElseB118B(clause, next, sourceName, bind) {
  const m = String(clause || '').trim().replace(/\.$/, '').match(/^you may ((?:sacrifice|discard) .+)$/i), n = String(next || '').trim().match(/^If you don'?t,? (.+?)\.?$/i);
  if (!m || !n) return null;
  const first = compileEffectText(m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.', { sourceName });
  const rest = compileEffectText(n[1].charAt(0).toUpperCase() + n[1].slice(1) + '.', { sourceName });
  if (!first.supported || first.unsupported.length || !first.effects.length || !first.effects.every(e => e.kind === 'sacrifice-many' || e.kind === 'discard')) return null;
  if (!rest.supported || rest.unsupported.length || !rest.effects.length || rest.requirements.length) return null;
  const firstFx = first.effects.map(e => ({ ...e, requireDone: true }));
  return { effects: [{ kind: 'condition', test: 'chosen', bind, skip: firstFx.length }, ...firstFx, { kind: 'b118B-otherwise', bind, then: rest.effects }], requirements: [{ kind: 'yes-no', bind, label: `${m[1]}?` }, ...first.requirements], unsupported: [] };
}

const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Runs one new effect. `run(effects)` resolves more effects with the same bindings. */
export function applyB118B(game, controllerId, effect, bindings, notes, emit, run) {
  const players = game.players || [];
  if (effect.kind === 'b118B-exile-top') {
    for (const p of players.filter(x => x.playerId !== controllerId && !x.eliminated)) {
      let n = 0;
      for (let i = 0; i < effect.amount; i++) {
        const c = p.deck.remainingLibrary[0];
        if (!c) break;
        moveCard(game, c.instanceId, 'exile', { onEvent: emit }); n++;
      }
      notes.push(`${p.displayName} exiles the top ${n} card${n === 1 ? '' : 's'} of their library.`);
    }
    return;
  }
  if (effect.kind === 'b118B-goad-player') {
    const p = players.find(x => x.playerId === bindings[effect.playerBind]);
    let n = 0;
    for (const c of p?.deck?.battlefield || []) if (/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))) { c.temporaryEffects = c.temporaryEffects || []; c.temporaryEffects.push({ kind: 'goad', by: controllerId, expires: `turn-start:${controllerId}` }); n++; }
    notes.push(`${n} creature${n === 1 ? ' is' : 's are'} goaded.`);
    return;
  }
  if (effect.kind === 'b118B-mill-half') {
    const p = players.find(x => x.playerId === bindings[effect.playerBind]);
    if (!p) { notes.push('No player was chosen.'); return; }
    const lib = p.deck.remainingLibrary, n = Math.ceil(lib.length / 2);
    let done = 0;
    for (let i = 0; i < n && lib.length; i++) {
      const c = lib[0];
      c.zone = 'graveyard'; lib.shift(); p.deck.graveyard.push(c); emit({ type: 'mill', playerId: p.playerId, sourceId: c.instanceId, definitionId: c.definitionId, amount: 1 });
      done++;
    }
    notes.push(`${p.displayName} mills ${done} card${done === 1 ? '' : 's'} from their library.`);
    return;
  }
  if (effect.kind === 'b118B-shuffle-into') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return; }
    const owner = players.find(p => p.playerId === (hit.card.ownerId || hit.player?.playerId)) || hit.player;
    moveCard(game, id, 'library', { position: 'top', onEvent: emit });
    shuf(owner.deck.remainingLibrary);
    emit({ type: 'library-shuffled', playerId: owner.playerId, controllerId: owner.playerId });
    notes.push(`${owner.displayName} shuffles that creature into their library.`);
    return;
  }
  if (effect.kind === 'b118B-cant-discard') {
    const log = bindings.__log || [], did = new Set(log.filter(e => e.type === 'discard').map(e => e.playerId));
    for (const p of players.filter(x => x.playerId !== controllerId && !x.eliminated && !did.has(x.playerId))) {
      if (effect.draw) run([{ kind: 'draw', scope: 'you', amount: effect.draw }]);
      if (effect.life) run([{ kind: 'life', scope: 'you', playerId: p.playerId, amount: effect.life, deltaSign: -1 }]);
      notes.push(`${p.displayName} couldn't discard.`);
    }
    return;
  }
  if (effect.kind === 'b118B-if-discarded') {
    if ((bindings.__log || []).some(e => e.type === 'discard' && e.playerId === bindings[effect.playerBind])) run(effect.then);
    return;
  }
  if (effect.kind === 'b118B-if-no-pick') {
    const ans = bindings[effect.bind], picked = (ans?.groups || []).some(g => g && g.length);
    if (!picked) run(effect.then);
    return;
  }
  if (effect.kind === 'b118B-otherwise') {
    if (!(bindings[effect.bind] === true && !bindings.__notDone)) run(effect.then);
    return;
  }
  if (effect.kind === 'b118B-unpreventable') {
    if (effect.on) { bindings.__unprevWas = game.unpreventableTurn; game.unpreventableTurn = game.turnNumber; }
    else if (bindings.__unprevWas !== game.turnNumber) { if (bindings.__unprevWas === undefined) delete game.unpreventableTurn; else game.unpreventableTurn = bindings.__unprevWas; }
    return;
  }
  throw new Error(`Unknown effect ${effect.kind}`);
}

/** Amounts: the life a player lost this turn (b114's per-turn tally) and the spells the event's player cast this turn. */
export function amountB118B(game, controllerId, amount, bindings = {}) {
  if (amount.kind === 'b118B-lost-this-turn') {
    const t = game.b114Tally;
    return t && t.turn === Number(game.turnNumber || 0) ? Number(t.lifeLost?.[controllerId] || 0) : 0;
  }
  if (amount.kind === 'b118B-cast-count') {
    const p = (game.players || []).find(x => x.playerId === bindings.eventPlayer);
    return (p?.counters?.castThisTurn || []).filter(x => !amount.noncreature || !/\bCreature\b/.test(String(x.typeLine || '')) && !/\bLand\b/.test(String(x.typeLine || ''))).length;
  }
  return 0;
}
