// Phase 14 batch 28 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Haunt the Network ("Choose target opponent … the chosen player loses X life and you gain X life")
//  - Dark Dabbling (spell mastery: also regenerate each other creature you control)
//  - Gutless Plunderer (look at three, may put one back on top, the rest into the graveyard)
//  - Anticognition (counter unless pays {2}; with eight or more cards in an opponent's graveyard, counter and scry 2 instead)
//  - Lyra, Tolarian Archangel ("Until end of turn, whenever SELF deals combat damage to a player, …")
import { definitionFor, locateCardInGame } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^this creature$/i.test(name) || name === full || name === short || name === short.split(' ')[0]); };

/** Cards in the graveyard of any opponent of `controllerId` that has at least `n`. */
export function oppGraveAtLeastB138A(game, controllerId, n) {
  return (game.players || []).some(p => p.playerId !== controllerId && !p.eliminated && (p.deck?.graveyard || []).length >= n);
}

export function wholeB138A(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Haunt the Network: the chosen opponent is the one target; X counts artifacts after the Thopters are made.
  if (compileFn && (m = s.match(/^choose target opponent\. (create [^.]*? tokens? [^.]*?)\. then the chosen player loses x life and you gain x life, where x is the number of artifacts you control\.?$/i))) {
    const r = compileFn(`${m[1]}. Target opponent loses X life and you gain X life, where X is the number of artifacts you control.`, { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'player' || r.effects.length !== 4 || r.effects[0].kind !== 'create-token' || r.effects[1].kind !== 'set-x' || r.effects[2].kind !== 'life' || r.effects[3].kind !== 'life') return null;
    return r;
  }
  // Dark Dabbling: spell mastery adds every OTHER creature you control (not the target a second time).
  if (compileFn && /^regenerate target creature\. draw a card\. spell mastery — if there are two or more instant and\/or sorcery cards in your graveyard, also regenerate each other creature you control\.?$/i.test(s)) {
    const r = compileFn('Regenerate target creature. Draw a card.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.effects.length !== 2 || r.effects[0].kind !== 'regenerate') return null;
    return { effects: [...r.effects, { kind: 'condition', test: 'grave-instants', min: 2, skip: 1 }, { kind: 'b138A-regen-others', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Gutless Plunderer: "may put one of those cards back on top" = up to one on top; all the rest go to the graveyard.
  if (compileFn && (m = s.match(/^(if you attacked this turn, )?look at the top (three|two|four|five) cards of your library\. you may put one of those cards back on top of your library\. put the rest into your graveyard\.?$/i))) {
    const r = compileFn(`Look at the top ${m[2]} cards of your library. Put up to one of them on top of your library and the rest into your graveyard.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig' || r.effects[0].picks?.[0]?.min !== 0 || r.effects[0].picks[0].to !== 'top' || r.effects[0].rest?.to !== 'graveyard') return null;
    if (!m[1]) return r;
    // Raid (Gutless Plunderer): nothing is looked at, so nothing is asked, unless you attacked this turn.
    const cond = compileFn('If you attacked this turn, draw a card.', { sourceName }).effects[0];
    if (cond?.kind !== 'condition') return null;
    const { kind, skip, ...gate } = cond;
    return { effects: [{ ...cond, skip: 1 }, r.effects[0]], requirements: r.requirements.map(q => ({ ...q, onlyIf: gate })), unsupported: [], supported: true };
  }
  // Anticognition: the payment is asked only when the condition does not hold (ops.js skips the ask with b138AoppGy); the scry follows the counter only then.
  if (compileFn && /^counter target creature or planeswalker spell unless its controller pays \{2\}\. if an opponent has eight or more cards in their graveyard, instead counter that spell, then scry 2\.?$/i.test(s)) {
    const r = compileFn('Counter target creature or planeswalker spell unless its controller pays {2}. Scry 2.', { sourceName });
    const [u, c, sc] = r?.effects || [];
    if (!ok(r) || r.effects.length !== 3 || u.kind !== 'unless-pays' || c.kind !== 'counter-spell' || sc.kind !== 'scry') return null;
    const gate = { test: 'b138A-opp-grave', min: 8 };
    return { effects: [{ ...u, skip: 3, b138AoppGy: 8 }, c, { kind: 'condition', ...gate, skip: 1 }, sc],
      requirements: r.requirements.map(q => q.kind === 'scry' ? { ...q, onlyIf: gate } : q), unsupported: [], supported: true };
  }
  // Lyra: a watcher until end of turn on THIS creature's combat damage to a player (the source is the creature that activated it).
  if (compileFn && (m = s.match(/^until end of turn, whenever (this creature|[A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*?) deals combat damage to a player, (draw (?:a|one|two|three) cards?|you gain \d+ life|draw a card)\.?$/i)) && isSelfName(m[1], sourceName)) {
    const r = compileFn(`${m[2][0].toUpperCase()}${m[2].slice(1)}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || !['draw', 'life'].includes(r.effects[0].kind) || (r.effects[0].amount && typeof r.effects[0].amount === 'object') || r.effects[0].scope !== 'you') return null;
    return { effects: [{ kind: 'b128C-watch', ev: 'combat-damage-player', repeat: true, mine: true, self: true, effects: r.effects }], requirements: [], unsupported: [], supported: true };
  }
  // Perigee Beckoner: the granted "When this creature dies, return it …" lasts until end of turn, which is what a this-turn watcher on that creature does.
  if (compileFn && (m = s.match(/^until end of turn, (another target creature you control|target creature you control) gets ([+-]\d+)\/([+-]\d+) and gains "when this creature dies, return it to the battlefield tapped under its owner['’]s control\.?"\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)} gets ${m[2]}/${m[3]} until end of turn. When that creature dies this turn, return it to the battlefield tapped under its owner's control.`, { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.effects.length !== 2 || r.effects[0].kind !== 'pump' || r.effects[1].kind !== 'b128C-watch' || r.effects[1].ev !== 'dies' || r.effects[1].bind !== r.effects[0].bind) return null;
    return r;
  }
  // Bounty of the Luxa: the flood counters are counted as they are removed ("no counters were removed this way").
  if (compileFn && /^remove all flood counters from (?:this enchantment|this permanent)\. if no counters were removed this way, put a flood counter on (?:this enchantment|this permanent) and draw a card\. otherwise, add \{C\}\{G\}\{U\}\.?$/i.test(s))
    return { effects: [{ kind: 'b138A-flood-cycle' }], requirements: [], unsupported: [], supported: true };
  // Desculpting Blast: "was attacking" is read before the bounce takes it out of combat.
  if (compileFn && (m = s.match(/^return target nonland permanent to its owner'?s hand\. if it was attacking, (create a 1\/1 colorless Drone artifact creature token with flying and "This token can block only creatures with flying\.")\.?$/i))) {
    const r = compileFn('Return target nonland permanent to its owner\'s hand.', { sourceName }), tk = compileFn(m[1] + '.', { sourceName });
    if (!ok(r) || !ok(tk) || r.effects.length !== 1 || r.effects[0].kind !== 'bounce' || r.requirements.length !== 1 || tk.effects.length !== 1 || tk.effects[0].kind !== 'create-token' || tk.requirements.length) return null;
    return { effects: [{ kind: 'b138A-bounce-then-token-if-attacking', bind: r.effects[0].bind, token: tk.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Infested Thrinax: a watcher until end of turn; the tokens are as many as the dead creature's last known power.
  if (compileFn && (m = s.match(/^until end of turn, whenever a nontoken creature you control dies, create a number of (1\/1 [a-z]+ [a-z]+ creature) tokens equal to that creature['’]s power\.?$/i))) {
    const r = compileFn(`Create a ${m[1]} token.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1) return null;
    return { effects: [{ kind: 'b128C-watch', ev: 'dies', repeat: true, nontoken: true, mine: true, effects: [{ kind: 'b138A-tokens-dead-power', token: r.effects[0] }] }], requirements: [], unsupported: [], supported: true };
  }
  // Run for Your Life: the same one or two creatures gain haste and can be blocked only by creatures with haste (rules.js: cant-be-blocked-except-haste).
  if (compileFn && /^one or two target creatures each gain haste until end of turn\. they can'?t be blocked this turn except by creatures with haste\.?$/i.test(s)) {
    const r = compileFn('One or two target creatures each gain haste until end of turn.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'b101-each-bound' || e.effects?.length !== 1 || e.effects[0].kind !== 'grant-keyword' || e.effects[0].keyword !== 'haste' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return { effects: [{ ...e, effects: [...e.effects, { kind: 'combat-restriction', bind: '__each', restriction: 'cant-be-blocked-except-haste', expires: 'cleanup' }] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Spell Crumple: the countered spell goes to the bottom of its owner's library (instead of the graveyard), and so does Spell Crumple itself.
  if (compileFn && (m = s.match(/^counter target spell\. if that spell is countered this way, put it on the bottom of its owner'?s library instead of into that player'?s graveyard\. put (this spell|[A-Z][\w'’,-]*(?: [A-Za-z'’,-]+)*) on the bottom of its owner'?s library\.?$/i)) && (/^this spell$/i.test(m[1]) || isSelfName(m[1], sourceName))) {
    const r = compileFn('Counter target spell.', { sourceName }), me = compileFn('Put Test Card on the bottom of its owner\'s library.', { sourceName: 'Test Card' });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-spell' || !ok(me) || me.effects.length !== 1 || me.effects[0].kind !== 'self-library-nth') return null;
    return { effects: [{ ...r.effects[0], toBottom: true }, me.effects[0]], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Ennis, Debate Moderator: "if one or more cards were put into exile this turn, <effect>" (counted from this turn's zone-change events).
  if (compileFn && (m = s.match(/^if (?:one or more cards were|a card was) put into exile this turn, (put a \+1\/\+1 counter on (?:this creature|[A-Z][\w'’,-]*(?: [A-Za-z'’,-]+)*?))\.?$/i)) && (/this creature$/i.test(m[1]) || isSelfName(m[1].replace(/^put a \+1\/\+1 counter on /i, ''), sourceName))) {
    const r = compileFn(m[1].replace(/ on [A-Z][\w'’,-]*(?: [A-Za-z'’,-]+)*?$/, ' on this creature') + '.', { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.effects[0].bind !== 'sourceId') return null;
    return { effects: [{ kind: 'condition', test: 'b138A-exiled-this-turn', iv: true, skip: 1 }, r.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // Azula, Ruthless Firebender: counted as the abilities resolve (experience counters you have; players who discarded this turn).
  if ((m = s.match(/^until end of turn, (this creature|[A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*?) gets \+1\/\+1 for each experience counter you have and gains menace\.?$/i)) && isSelfName(m[1], sourceName))
    return { effects: [{ kind: 'b138A-pump-per-experience', keyword: 'menace' }], requirements: [], unsupported: [], supported: true };
  if (/^then you get an experience counter for each player who discarded a card this turn\.?$/i.test(s))
    return { effects: [{ kind: 'b138A-experience-per-discarder' }], requirements: [], unsupported: [], supported: true };
  if (/^you may discard a card\. then you get an experience counter for each player who discarded a card this turn\.?$/i.test(s))   // Azula: "may discard" = up to one card
    return { effects: [{ kind: 'b101-discard-chosen', bind: 'discardUpTo0' }, { kind: 'b138A-experience-per-discarder' }], requirements: [{ kind: 'b101-hand-cards', bind: 'discardUpTo0', min: 0, max: 1, label: 'a card to discard (or none)' }], unsupported: [], supported: true };
  // Fight for the Throne: the creature an opponent controls is the fight's second target; if it dies this turn and I control my commander, I become the monarch.
  if (compileFn && /^put a \+1\/\+1 counter on target creature you control\. then it fights target creature an opponent controls\. when the creature an opponent controls dies this turn, if you control your commander, you become the monarch\.?$/i.test(s)) {
    const r = compileFn('Put a +1/+1 counter on target creature you control. Then it fights target creature an opponent controls.', { sourceName });
    const f = r?.effects?.[1];
    if (!ok(r) || r.effects.length !== 2 || f.kind !== 'fight' || r.requirements.length !== 2 || f.targetBind !== r.requirements[1].bind) return null;
    const mon = compileFn('If you control your commander, you become the monarch.', { sourceName });
    if (!ok(mon) || mon.effects.length !== 2 || mon.effects[0].test !== 'control-commander' || mon.effects[1].kind !== 'designation') return null;
    return { effects: [...r.effects, { kind: 'b128C-watch', ev: 'dies', bind: f.targetBind, effects: mon.effects }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Galvanoth: look at the top card; it is cast free only if it is an instant or sorcery (otherwise it stays on top).
  if (compileFn && /^you may look at the top card of your library\. you may cast it without paying its mana cost if it'?s an instant or sorcery spell\.?$/i.test(s)) {
    const r = compileFn('Look at the top card of your library. You may cast an instant or sorcery card from among them without paying its mana cost.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig' || r.effects[0].picks?.[0]?.to !== 'cast-free' || r.effects[0].rest?.to !== 'top') return null;
    return r;
  }
  // Undercellar Sweep: "you or a player you're attacking has the initiative" (read from this combat's attackers).
  if (compileFn && (m = s.match(/^if you or a player you['’]re attacking has the initiative, (?:you )?(create two 1\/1 white Soldier creature tokens that are tapped and attacking)\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token') return null;
    return { effects: [{ kind: 'condition', test: 'b138A-initiative-attack', iv: true, skip: 1 }, r.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  return null;
}

export function applyB138A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b138A-flood-cycle': {
      const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      if (!src || src.zone !== 'battlefield') { notes.push('The source is no longer on the battlefield.'); return true; }
      const n = Number(src.card.counters?.flood || 0);
      if (n > 0) {
        notes.push(...applyFx([{ kind: 'remove-counter', bind: 'sourceId', counter: 'flood', amount: n }]));
        notes.push(...applyFx([{ kind: 'add-mana', amount: 1, color: 'C' }, { kind: 'add-mana', amount: 1, color: 'G' }, { kind: 'add-mana', amount: 1, color: 'U' }]));
      } else notes.push(...applyFx([{ kind: 'counter', bind: 'sourceId', counter: 'flood', amount: 1 }, { kind: 'draw', scope: 'you', amount: 1 }]));
      return true;
    }
    case 'b138A-pump-per-experience': {
      const me = (game.players || []).find(p => p.playerId === controllerId), n = Math.max(0, Number(me?.counters?.experience || 0));
      notes.push(...applyFx([{ kind: 'pump', bind: 'sourceId', power: n, toughness: n, expires: 'cleanup' }, { kind: 'grant-keyword', bind: 'sourceId', keyword: effect.keyword, enabled: true, expires: 'cleanup' }]));
      return true;
    }
    case 'b138A-experience-per-discarder': {
      const t = game.turnTally?.turn === Number(game.turnNumber || 0) ? game.turnTally.discards || {} : {};
      const n = (game.players || []).filter(p => Number(t[p.playerId] || 0) > 0).length;
      if (n > 0) notes.push(...applyFx([{ kind: 'player-counter', counter: 'experience', amount: n }]));
      else notes.push('No player discarded a card this turn, so no experience counters are gained.');
      return true;
    }
    case 'b138A-tokens-dead-power': {
      const n = Math.max(0, Number(bindings.eventLast?.power ?? 0));
      if (n > 0) notes.push(...applyFx([{ ...effect.token, amount: n }]));
      else notes.push('The creature had no power, so no tokens are made.');
      return true;
    }
    case 'b138A-bounce-then-token-if-attacking': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const hit = id ? locateCardInGame(game, id) : null;
      const was = !!hit && hit.zone === 'battlefield' && (game.combatState?.attackers || []).some(a => a.instanceId === id);
      notes.push(...applyFx([{ kind: 'bounce', bind: effect.bind }]));
      if (was) notes.push(...applyFx([effect.token]));
      return true;
    }
    case 'b138A-regen-others': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const keep = [].concat(bindings[effect.bind] || [])[0];
      let n = 0;
      for (const c of me?.deck?.battlefield || []) {
        if (c.instanceId === keep || !/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) continue;
        c.temporaryEffects = c.temporaryEffects || []; c.temporaryEffects.push({ kind: 'regen-shield', expires: 'cleanup' }); n++;
      }
      notes.push(`${n} other creature${n === 1 ? '' : 's'} get a regeneration shield.`);
      return true;
    }
    default: return false;
  }
}

/** triggers.js tallyTurn: how many cards (not tokens) were put into exile this turn. */
export function tallyB138A(game, event) {
  if (event?.type !== 'zone-change' || event.to !== 'exile' || event.token) return;
  const turn = Number(game.turnNumber || 0), t = game.exileTallyB138A;
  game.exileTallyB138A = t?.turn === turn ? { turn, n: t.n + 1 } : { turn, n: 1 };
}

export function conditionHoldsB138A(game, controllerId, effect) {
  if (effect.test === 'b138A-initiative-attack') {
    const has = p => !!p && !p.eliminated && (p.statuses || []).some(x => String(x).toLowerCase() === 'initiative');
    const me = (game.players || []).find(p => p.playerId === controllerId);
    if (has(me)) return true;
    for (const a of (game.combatState?.attackers || [])) {
      if (a.playerId !== controllerId || !a.defenderId) continue;
      const owner = (game.players || []).find(p => p.playerId === a.defenderId) || locateCardInGame(game, a.defenderId)?.player;   // a player, or a planeswalker / battle (its controller is being attacked)
      if (has((game.players || []).find(p => p.playerId === (owner?.playerId))) ) return true;
    }
    return false;
  }
  if (effect.test === 'b138A-exiled-this-turn') return game.exileTallyB138A?.turn === Number(game.turnNumber || 0) && game.exileTallyB138A.n > 0;
  if (effect.test === 'b138A-opp-grave') return oppGraveAtLeastB138A(game, controllerId, effect.min || 8);
  return undefined;
}
