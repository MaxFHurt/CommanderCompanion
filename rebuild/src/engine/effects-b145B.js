// Phase 14 batch 35 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Look at the top three cards of your library, then put one of them into your hand and the rest on the bottom ... in any order." (Court Hussar)
//  - "Colorless creatures you control also gain first strike until end of turn." (Swarm Surge)
//  - "Target creature gets +1/+0, becomes black, and gains shadow until end of turn." (Traitor's Clutch)
//  - "Creatures your opponents control lose flying ... if {G} was spent to cast this spell, and creatures you control gain flying ... if {U} was spent ..." (Invert the Skies)
//  - "If target opponent has more cards in hand than you, draw cards equal to the difference." (Balance of Power)
//  - "Sacrifice it unless you discard two cards." (Avatar of Discord)
//  - "That player sacrifices a green or white permanent of their choice." (Dystopia)
//  - "That player sacrifices that creature." in an Aura trigger (Lingering Death)
//  - "Target opponent gains control of all other permanents you control." (Sky Swallower)
//  - "Prevent all combat damage that would be dealt this turn by attacking creatures." (Harmless Assault)
//  - "If you control a Forest, each blocked creature gets +2/+2 until end of turn." (Roar of Jukai)
//  - "That player may pay {2}. If the player does, they draw a card [at the beginning of the next end step]." (Unifying Theory, Horn of Plenty)
//  - "Choose target creature. You get {E}{E}, then you may pay any amount of {E}. The creature gets -1/-1 for each {E} paid this way." (Die Young)
//  - "SELF deals 4 damage to target creature an opponent controls. Then SELF deals 2 damage to each other creature that player controls if you control a creature with power 4 or greater." (Flames of the Raze-Boar)
//  - "Look at the top eight cards of your library. Exile four of them at random, then put the rest on top of your library in any order." (Orcish Librarian)
import { definitionFor, locateCardInGame, moveCard, catalogHelpers as H } from './effects.js';
import { effectivePower } from './combat.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const alive = game => (game.players || []).filter(p => !p.eliminated);
const playerById = (game, id) => alive(game).find(p => p.playerId === id) || null;
const KW = ['flying', 'haste', 'vigilance', 'trample', 'lifelink', 'deathtouch', 'reach', 'menace', 'indestructible', 'first strike', 'double strike', 'horsemanship', 'shadow'];
const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const isSelf = (w, sourceName) => /^(?:this (?:creature|card|permanent|artifact|enchantment|spell|equipment))$/i.test(w) || (!!sourceName && (w === sourceName || w === String(sourceName).split(',')[0].trim()));
const cap = w => String(w).charAt(0).toUpperCase() + String(w).slice(1);
const controls = (c, p) => (c.controllerId || p.playerId) === p.playerId;
const isCreature = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''));
const BASIC_LAND_TYPES = new Set(['Forest', 'Island', 'Swamp', 'Mountain', 'Plains']);   // a basic land type
const NUM8 = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };

/** cardMatchesFilter condition "creature|b145B-colorless" (the filter arrives lower-cased) */
export function condB145B(game, card, d, c) {
  if (c === 'b145b-colorless') return !(d?.colors || []).length;
  return false;
}

export function wholeB145B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Court Hussar: "…, then put one of them into your hand and the rest on the bottom of your library in any order" (not "may")
  if ((m = s.match(/^look at the top (one|two|three|four|five|\d+) cards? of your library, then put one of them into your hand and the rest on the bottom of your library in any order\.?$/i))) {
    const r = compileFn(`Look at the top ${m[1]} cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'dig' || e.picks?.length !== 1 || e.picks[0].min !== 1 || e.picks[0].max !== 1 || e.picks[0].to !== 'hand' || e.rest?.to !== 'bottom') return null;
    return r;
  }
  // --- Swarm Surge: "Creatures you control get +2/+0 until end of turn. Colorless creatures you control also gain first strike until end of turn."
  // (a second sentence is not read through compileEffectText, so the two sentences are read together)
  if ((m = s.replace(/^devoid /i, '').match(/^(creatures you control get [+-]\d+\/[+-]\d+ until end of turn\.) colorless creatures you control also gain ([a-z ]+) until end of turn\.?$/i)) && KW.includes(m[2].toLowerCase())) {
    const a = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1), { sourceName });
    const r = compileFn(`Creatures you control gain ${m[2]} until end of turn.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'pump-each' || a.effects[0].scope !== 'you' || a.effects[0].filter !== 'creature' || a.requirements.length) return null;
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'grant-keyword-each' || e.scope !== 'you' || e.filter !== 'creature' || r.requirements.length) return null;
    return { effects: [a.effects[0], { ...e, filter: 'creature|b145B-colorless' }], requirements: [], unsupported: [], supported: true };
  }
  // --- Traitor's Clutch
  if ((m = s.match(/^target creature gets ([+-]\d+)\/([+-]\d+), becomes (white|blue|black|red|green), and gains ([a-z ]+) until end of turn\.?$/i)) && KW.includes(m[4].toLowerCase())) {
    const p = compileFn(`Target creature gets ${m[1]}/${m[2]} until end of turn.`, { sourceName });
    const a = compileFn(`Target creature becomes ${m[3].toLowerCase()} until end of turn.`, { sourceName });
    const g = compileFn(`Target creature gains ${m[4]} until end of turn.`, { sourceName });
    if (!ok(p) || !ok(a) || !ok(g) || p.effects.length !== 1 || a.effects.length !== 1 || g.effects.length !== 1 || p.requirements.length !== 1) return null;
    const b = p.effects[0].bind;
    if (p.effects[0].kind !== 'pump' || a.effects[0].kind !== 'animate' || g.effects[0].kind !== 'grant-keyword' || !a.effects[0].colorOnly) return null;
    return { effects: [p.effects[0], { ...a.effects[0], bind: b }, { ...g.effects[0], bind: b }], requirements: p.requirements, unsupported: [], supported: true };
  }
  // --- Invert the Skies: two "… until end of turn if {X} was spent to cast this spell" halves
  if ((m = s.match(/^(.+? until end of turn) if \{([WUBRG])\} was spent to cast this spell, and (.+? until end of turn) if \{([WUBRG])\} was spent to cast this spell\.?$/i))) {
    const a = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.', { sourceName });
    const b = compileFn(m[3].charAt(0).toUpperCase() + m[3].slice(1) + '.', { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length || b.requirements.length) return null;
    if (a.effects[0].kind !== 'grant-keyword-each' || b.effects[0].kind !== 'grant-keyword-each') return null;
    return { effects: [{ kind: 'condition', test: 'b49-color-spent', color: m[2].toUpperCase(), skip: 1 }, a.effects[0], { kind: 'condition', test: 'b49-color-spent', color: m[4].toUpperCase(), skip: 1 }, b.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // --- Balance of Power
  if (/^if target opponent has more cards in hand than you, draw cards equal to the difference\.?$/i.test(s))
    return { effects: [{ kind: 'b145B-balance', bind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }], unsupported: [], supported: true };
  // --- Avatar of Discord: "sacrifice it unless you discard N cards" = may discard; if you don't, sacrifice
  if ((m = s.match(/^sacrifice (it|this (?:creature|permanent)) unless you discard (two|three|\d+) cards\.?$/i)) && (NUM[m[2].toLowerCase()] || Number(m[2])) >= 2) {
    const r = compileFn(`You may discard ${m[2]} cards. If you don't, sacrifice this creature.`, { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[1].kind !== 'discard' || r.effects[2].kind !== 'b118B-otherwise' || r.effects[2].then?.length !== 1 || r.effects[2].then[0].kind !== 'sacrifice' || r.effects[2].then[0].bind !== 'sourceId') return null;
    return r;
  }
  // --- Dystopia: "that player sacrifices a green or white permanent of their choice"
  if ((m = s.match(/^that player sacrifices an? (white|blue|black|red|green) or (white|blue|black|red|green) (permanent|creature|artifact|enchantment|land) of their choice\.?$/i))) {
    const r = compileFn('That player sacrifices a creature of their choice.', { sourceName });
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.filter !== 'creature' || r.requirements.length !== 1 || q.kind !== 'card-selection' || q.filter !== 'creature') return null;
    const filter = `${m[3].toLowerCase()}|anycolor:${COLOR_LETTER[m[1].toLowerCase()]},${COLOR_LETTER[m[2].toLowerCase()]}`;
    return { effects: [{ ...e, filter }], requirements: [{ ...q, filter, label: `Choose a ${m[1].toLowerCase()} or ${m[2].toLowerCase()} ${m[3].toLowerCase()} to sacrifice` }], unsupported: [], supported: true };
  }
  // --- Lingering Death: the Aura's own trigger; "that creature" is the enchanted creature, "that player" its controller
  if (/^that player sacrifices that creature\.?$/i.test(s) && sourceName === 'Lingering Death')
    return { effects: [{ kind: 'sacrifice', bind: '__attached', soft: true }], requirements: [], unsupported: [], supported: true };
  // --- Sky Swallower
  if (/^target opponent gains control of all other permanents you control\.?$/i.test(s))
    return { effects: [{ kind: 'b145B-give-all', bind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }], unsupported: [], supported: true };
  // --- Harmless Assault
  if (/^prevent all combat damage that would be dealt this turn by attacking creatures\.?$/i.test(s))
    return { effects: [{ kind: 'b145B-prevent-attackers' }], requirements: [], unsupported: [], supported: true };
  // --- Roar of Jukai: "each blocked creature" = every attacking creature that has been blocked
  if ((m = s.match(/^if you control an? ([A-Za-z]+), each blocked creature gets ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i)) && BASIC_LAND_TYPES.has(cap(m[1].toLowerCase()))) {
    const r = compileFn(`If you control a ${cap(m[1].toLowerCase())}, draw a card.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[0].skip !== 1 || r.effects[1].kind !== 'draw' || r.requirements.length) return null;
    return { effects: [r.effects[0], { kind: 'b145B-pump-blocked', power: Number(m[2]), toughness: Number(m[3]) }], requirements: [], unsupported: [], supported: true };
  }
  // --- Unifying Theory / Horn of Plenty: the casting player may pay, and if they do they draw
  if ((m = s.match(/^(?:that player|they) may pay \{(\d+)\}\. if (?:the player|that player|they) (?:does|do), (?:they|that player) draw (a|one|two|three) cards?( at the beginning of the next end step)?\.?$/i))) {
    const draw = m[2].toLowerCase() === 'a' || m[2].toLowerCase() === 'one' ? 'Draw a card.' : `Draw ${m[2].toLowerCase()} cards.`;
    const r = compileFn(m[3] ? `At the beginning of the next end step, ${draw.charAt(0).toLowerCase()}${draw.slice(1)}` : draw, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length || (m[3] ? e.kind !== 'delay' || e.effects?.length !== 1 || e.effects[0].kind !== 'draw' : e.kind !== 'draw')) return null;
    return { effects: [{ kind: 'unless-pays', cost: `{${m[1]}}`, payerBind: 'eventPlayer', skip: 1, b145Bdo: m[3] ? 'draw a card at the next end step' : 'draw' }, (m[3] ? { ...e, effects: [{ ...e.effects[0], forPlayerBind: 'eventPlayer' }] } : { ...e, forPlayerBind: 'eventPlayer' })], requirements: [], unsupported: [], supported: true };   // a delayed draw belongs to the payer through its inner effect
  }
  // --- Die Young
  if ((m = s.match(/^choose target creature\. you get ((?:\{E\})+), then you may pay any amount of \{E\}\. the creature gets -1\/-1 until end of turn for each \{E\} paid this way\.?$/i))) {
    const r = compileFn(`Choose target creature. You get ${m[1]}, then you may pay any amount of {E}. This spell deals that much damage to that creature.`, { sourceName });
    const i = (r?.effects || []).findIndex(e => e.kind === 'damage' && e.amount?.kind === 'binding' && e.amount.bind === 'energyAnyPaid');
    if (!ok(r) || i < 0 || !r.effects.some(e => e.kind === 'pay-energy-any')) return null;
    return { ...r, effects: r.effects.map((e, k) => k === i ? { kind: 'b145B-shrink', bind: e.bind, from: 'energyAnyPaid' } : e) };
  }
  // --- Flames of the Raze-Boar
  if ((m = s.match(/^(.+?) deals (\d+) damage to target creature an opponent controls\. then (.+?) deals (\d+) damage to each other creature that player controls if you control a creature with power (\d+) or greater\.?$/i)) && isSelf(m[1], sourceName) && isSelf(m[3], sourceName)) {
    const r = compileFn(`This spell deals ${m[2]} damage to target creature an opponent controls.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'remember-controller', bind: r.effects[0].bind, as: 'b145Ctl' }, r.effects[0], { kind: 'b145B-splash', bind: r.effects[0].bind, amount: Number(m[4]), minPower: Number(m[5]), sourceName: r.effects[0].sourceName }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Orcish Librarian
  if ((m = s.match(/^look at the top (eight|seven|six|five|four|\d+) cards of your library\. exile (one|two|three|four|five|\d+) of them at random, then put the rest on top of your library in any order\.?$/i))) {
    const n = NUM8[m[1].toLowerCase()] || Number(m[1]), k = NUM8[m[2].toLowerCase()] || Number(m[2]);
    if (!(n > k && k >= 1)) return null;
    return { effects: [{ kind: 'b145B-top-random-exile', look: n, exile: k }], requirements: [], unsupported: [], supported: true };
  }
  return null;
}

export function applyB145B(game, controllerId, effect, bindings, notes, emit) {
  const fx = (list, extra = {}) => H.applyEffectsUnsafe(game, controllerId, list, { ...bindings, ...extra });
  switch (effect.kind) {
    case 'b145B-balance': {
      const opp = playerById(game, bindings[effect.bind]), me = playerById(game, controllerId);
      if (!opp || !me) { notes.push('The target opponent is gone.'); return true; }
      const diff = (opp.deck?.hand || []).length - (me.deck?.hand || []).length;
      if (diff <= 0) { notes.push(`${opp.displayName} doesn't have more cards in hand, so nothing happens.`); return true; }
      notes.push(...fx([{ kind: 'draw', scope: 'you', amount: diff }]));
      return true;
    }
    case 'b145B-give-all': {
      const opp = playerById(game, bindings[effect.bind]), me = playerById(game, controllerId);
      if (!opp || !me) { notes.push('The target opponent is gone.'); return true; }
      const ids = (me.deck?.battlefield || []).filter(c => c.instanceId !== bindings.sourceId && controls(c, me)).map(c => c.instanceId);
      for (const id of ids) notes.push(...fx([{ kind: 'gain-control', bind: 'b145Hit', untilEndOfTurn: false, forPlayerBind: 'b145Opp' }], { b145Hit: id, b145Opp: opp.playerId }));
      notes.push(`${opp.displayName} gains control of ${ids.length} other permanent${ids.length === 1 ? '' : 's'}.`);
      return true;
    }
    case 'b145B-prevent-attackers': {
      game.combatPrevention = [...(game.combatPrevention || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, scope: 'b145B', dir: 'attackers' }];
      notes.push('Combat damage dealt by attacking creatures is prevented this turn.');
      return true;
    }
    case 'b145B-pump-blocked': {
      const cs = game.combatState;
      let n = 0;
      for (const a of cs?.attackers || []) {
        const blocked = a.blocked === true || Object.values(cs.blocks || {}).some(b => (b?.assignments || []).some(x => x.attackerId === a.instanceId));
        const hit = blocked ? locateCardInGame(game, a.instanceId) : null;
        if (!hit || hit.zone !== 'battlefield') continue;
        notes.push(...fx([{ kind: 'pump', bind: 'b145Hit', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }], { b145Hit: a.instanceId })); n++;
      }
      notes.push(`${n} blocked creature${n === 1 ? '' : 's'} get${n === 1 ? 's' : ''} ${effect.power >= 0 ? '+' : ''}${effect.power}/${effect.toughness >= 0 ? '+' : ''}${effect.toughness}.`);
      return true;
    }
    case 'b145B-shrink': {
      const n = Math.max(0, Number(bindings[effect.from] || 0));
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!n || !hit || hit.zone !== 'battlefield') { notes.push('No energy was paid, or the creature is gone.'); return true; }
      notes.push(...fx([{ kind: 'pump', bind: 'b145Hit', power: -n, toughness: -n, expires: 'cleanup' }], { b145Hit: hit.card.instanceId }));
      return true;
    }
    case 'b145B-splash': {
      const me = playerById(game, controllerId), foe = playerById(game, bindings.b145Ctl);
      const strong = (me?.deck?.battlefield || []).some(c => controls(c, me) && isCreature(game, c) && Number(effectivePower(c, definitionFor(game, c), game)) >= effect.minPower);
      if (!strong) { notes.push(`You control no creature with power ${effect.minPower} or greater, so nothing more happens.`); return true; }
      if (!foe) return true;
      const ids = (foe.deck?.battlefield || []).filter(c => controls(c, foe) && isCreature(game, c) && c.instanceId !== bindings[effect.bind]).map(c => c.instanceId);
      for (const id of ids) notes.push(...fx([{ kind: 'damage', amount: effect.amount, bind: 'b145Hit', sourceName: effect.sourceName }], { b145Hit: id }));
      return true;
    }
    case 'b145B-top-random-exile': {
      const me = playerById(game, controllerId);
      const top = (me?.deck?.remainingLibrary || []).slice(0, effect.look);
      const pool = [...top];
      let n = 0;
      while (n < effect.exile && pool.length) { const c = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; moveCard(game, c.instanceId, 'exile', { onEvent: emit }); n++; }
      notes.push(`${n} of the top ${top.length} cards of ${me?.displayName || 'your'} library are exiled at random; the rest stay on top.`);
      return true;
    }
    default: return false;
  }
}
