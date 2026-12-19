// Phase 14 batch 32 (agent C): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Serrated Biskelion (a -1/-1 counter on this creature AND one on a target creature)
//  - Repopulate (shuffle every creature card from the TARGET player's graveyard into that player's library)
//  - Devour Flesh (the targeted player sacrifices, then gains life equal to the sacrificed creature's toughness)
//  - Calibrated Blast (reveal until a nonland card, all revealed cards to the bottom in random order, damage = its mana value)
//  - Dragonbroods' Relic (a named all-colour Dragon token with keywords and its own enters trigger)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { cardFitsWords } from './effects-catalog.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20 };
const num = w => (/^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()] ?? null);
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^this (?:creature|permanent|artifact|enchantment|spell)$/i.test(name) || name === full || name === short); };

export function wholeB142C(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Serrated Biskelion: one counter on this creature and one on the target (two separate counter effects).
  if (compileFn && /^put a -1\/-1 counter on this creature and a -1\/-1 counter on target creature\.?$/i.test(s)) {
    const a = compileFn('Put a -1/-1 counter on target creature.', { sourceName }), b = compileFn('Put a -1/-1 counter on this creature.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.requirements.length !== 1 || !ok(b) || b.effects.length !== 1 || b.effects[0].bind !== 'sourceId') return null;
    return { effects: [b.effects[0], a.effects[0]], requirements: a.requirements, unsupported: [], supported: true };
  }
  // Repopulate: the chosen player's own graveyard and library (not the caster's).
  if (compileFn && /^shuffle all creature cards from target player'?s graveyard into that player'?s library\.?$/i.test(s)) {
    const t = compileFn('Target player gains 1 life.', { sourceName });
    if (!ok(t) || t.requirements.length !== 1 || t.requirements[0].kind !== 'player') return null;
    return { effects: [{ kind: 'b142C-gy-creatures-shuffle', bind: t.requirements[0].bind }], requirements: t.requirements, unsupported: [], supported: true };
  }
  // Devour Flesh: the player who sacrifices is also the one who gains the life (the sacrificed creature's toughness as it left).
  if (compileFn && /^target player sacrifices a creature of their choice, then gains life equal to that creature'?s toughness\.?$/i.test(s)) {
    const r = compileFn('Target player sacrifices a creature of their choice.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many' || r.requirements.length !== 2 || r.requirements[0].kind !== 'player') return null;
    return { effects: [r.effects[0], { kind: 'life', scope: 'you', bind: r.requirements[0].bind, amount: { kind: 'binding', bind: 'sacrificedToughness' }, deltaSign: 1 }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Calibrated Blast: every revealed card (the nonland one too) goes to the bottom; the damage is that card's mana value.
  if (compileFn && (m = s.match(/^reveal cards from the top of your library until you reveal a nonland card\. put the revealed cards on the bottom of your library in a random order\. when you reveal a nonland card this way, ([A-Z][\w'’ ,-]*?) deals damage equal to that card'?s mana value to any target\.?$/i)) && isSelfName(m[1], sourceName)) {
    const d = compileFn(`${m[1]} deals 1 damage to any target.`, { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'damage' || d.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b142C-reveal-blast', damage: d.effects[0] }], requirements: d.requirements, unsupported: [], supported: true };
  }
  // Dragonbroods' Relic: "It has flying, lifelink, and "…"" is part of the token; name and colours come from the first sentence.
  if (compileFn && (m = s.match(/^create an? (\d+\/\d+) ([A-Z][a-z]+) creature token named ([A-Z][\w' -]*?) that'?s all colors\. it has ([a-z, ]+?),? and (".+?")(?: activate only as a sorcery\.?)?$/i))) {
    const r = compileFn(`Create a ${m[1]} red ${m[2]} creature token with ${m[4].trim()}, and ${m[5]}`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return { effects: [{ ...r.effects[0], name: m[3], colors: ['W', 'U', 'B', 'R', 'G'] }], requirements: [], unsupported: [], supported: true };
  }
  // Slimy Piper: "A. If you control N or more creatures, B instead." A is one plain effect; B (with its own condition) replaces it.
  if (compileFn && (m = s.match(/^([^.]+?)\. (if you control (?:\w+) or more creatures, [^.]+?) instead\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.requirements.length || a.effects[0].kind !== 'pump') return null;
    if (!ok(b) || b.requirements.length || b.effects[0].kind !== 'condition' || b.effects[0].test !== 'control' || b.effects[0].subject !== 'creature' || b.effects[0].skip !== b.effects.length - 1) return null;
    if (!b.effects.slice(1).every(e => e.kind === 'pump' || e.kind === 'grant-keyword') || b.effects[1].bind !== a.effects[0].bind) return null;
    return { effects: [{ ...b.effects[0], skip: 1, negate: true }, a.effects[0], ...b.effects], requirements: [], unsupported: [], supported: true };
  }
  // Velukan Dragon: the die result minus one is the bonus.
  if (compileFn && (m = s.match(/^roll a (\w+)-sided die\. (.+? gets \+x\/\+0 until end of turn), where x is the result minus 1\.?$/i)) && num(m[1]) >= 2) {
    const g = compileFn(`${m[2]}.`, { sourceName });
    if (!ok(g) || g.effects.length !== 1 || g.effects[0].kind !== 'pump' || g.requirements.length) return null;
    return { effects: [{ kind: 'roll-die', sides: num(m[1]) }, { kind: 'set-x', amount: { kind: 'b101-math', op: 'minus', a: { kind: 'binding', bind: 'dieResult' }, b: 1 } }, g.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // Hallar: the counter lands first, then the damage counts the counters (the plain reader reads the count before the counter).
  if (compileFn && (m = s.match(/^(?:whenever you cast a spell, )?if that spell was kicked, put a \+1\/\+1 counter on ([A-Z][\w'’ ,-]*?), then ([A-Z][\w'’ ,-]*?) deals damage equal to the number of \+1\/\+1 counters on it to each opponent\.?$/i)) && isSelfName(m[1], sourceName) && m[1] === m[2]) {
    const c = compileFn('Put a +1/+1 counter on this creature.', { sourceName }), d = compileFn(`${m[1]} deals damage equal to the number of +1/+1 counters on it to each opponent.`, { sourceName });
    if (!ok(c) || c.effects.length !== 1 || c.effects[0].kind !== 'counter' || !ok(d) || d.effects.length !== 2 || d.effects[0].kind !== 'set-x' || d.effects[0].amount?.kind !== 'b101-source-counters' || d.effects[1].kind !== 'damage-each' || d.requirements.length) return null;
    // "on it" would read the event card (the SPELL here); the counters are on this creature itself (the source).
    return { effects: [{ kind: 'condition', test: 'b142C-spell-kicked', skip: 3 }, c.effects[0], { ...d.effects[0], amount: { ...d.effects[0].amount, it: false } }, d.effects[1]], requirements: [], unsupported: [], supported: true };
  }
  // Paradox Surveyor: the pick filter "{X} in its mana cost" is read by cardFitsWords (effects-catalog.js); parsePick only knows type words.
  if (compileFn && (m = s.match(/^(look at the top (\w+) cards of your library\. you may reveal a land card or a card with \{x\} in its mana cost from among them and put it into your hand\. put the rest on the bottom of your library in a random order\.?)$/i)) && num(m[2]) != null) {
    const r = compileFn(m[1].replace('a card with {x} in its mana cost', 'a creature card').replace('a card with {X} in its mana cost', 'a creature card'), { sourceName });
    const pk = r?.effects?.[0]?.picks;
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig' || pk?.length !== 1 || pk[0].filter !== 'land card or a creature' || pk[0].max !== 1 || pk[0].min !== 0 || pk[0].to !== 'hand' || r.requirements.length !== 1) return null;
    const F = 'land card or a card with {X} in its mana cost';
    return { effects: [{ ...r.effects[0], picks: [{ ...pk[0], filter: F }] }], requirements: [{ ...r.requirements[0], picks: [{ ...pk[0], filter: F }] }], unsupported: [], supported: true };
  }
  // Thicket Elemental: kicked only; the yes/no question is asked only when it was kicked. Reveals until a creature card,
  // that card enters, and the other revealed cards are shuffled into the library.
  if (/^(?:when this creature enters, )?if it was kicked, you may reveal cards from the top of your library until you reveal a creature card\. if you do, put that card onto the battlefield and shuffle all other cards revealed this way into your library\.?$/i.test(s)) {
    const kicked = { test: 'b110-card-flag', flag: 'kicked', not: false };
    return { effects: [{ kind: 'condition', ...kicked, skip: 2 }, { kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 1 }, { kind: 'b142C-reveal-creature' }],
      requirements: [{ kind: 'yes-no', bind: 'mayDo0', label: 'Reveal cards until you reveal a creature card and put it onto the battlefield?', onlyIf: kicked }], unsupported: [], supported: true };
  }
  // Elektra: "have her deal 2 damage to you. When you do, she deals 4 damage to target creature." — the pronoun is this creature.
  if (compileFn && (m = s.match(/^you may have (?:her|him|them) deal (\w+) damage to you\. when you do, (?:she|he|they) deals? (\w+) damage to target creature\.?$/i)) && num(m[1]) != null && num(m[2]) != null) {
    const r = compileFn(`You may have this creature deal ${m[1]} damage to you. When you do, it deals ${m[2]} damage to target creature.`, { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].test !== 'chosen' || r.effects[1].toController !== true || r.effects[2].kind !== 'damage' || r.effects[2].bind !== 'target0' || r.requirements.length !== 2) return null;
    return r;
  }
  // Leave No Trace / Radiance: the target and every other permanent of that type that shares a colour with it.
  if ((m = s.match(/^(?:radiance — )?destroy target (enchantment|artifact|creature|land) and each other \1 that shares a color with it\.?$/i)))
    return { effects: [{ kind: 'b142C-radiance-destroy', bind: 'target0', type: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() }], requirements: [{ kind: 'target', bind: 'target0', scope: `target ${m[1].toLowerCase()}`, label: `target ${m[1].toLowerCase()}` }], unsupported: [], supported: true };
  // Heated Argument: the extra damage goes to the controller of the creature that was hit, and only if a graveyard card was exiled.
  if (compileFn && (m = s.match(/^([A-Z][\w'’ ,-]*?) deals (\w+) damage to target creature\. you may exile a card from your graveyard\. if you do, \1 also deals (\w+) damage to that creature'?s controller\.?$/i)) && isSelfName(m[1], sourceName) && num(m[2]) != null && num(m[3]) != null) {
    const d = compileFn(`${m[1]} deals ${m[2]} damage to target creature.`, { sourceName }), x = compileFn('You may exile a card from your graveyard. If you do, draw a card.', { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'damage' || d.effects[0].bind !== 'target0' || d.requirements.length !== 1) return null;
    if (!ok(x) || x.effects.length !== 5 || x.effects[4].kind !== 'draw' || x.effects[3].test !== 'done') return null;
    return { effects: [{ kind: 'remember-controller', bind: 'target0', as: 'controllerOftarget0' }, ...d.effects, ...x.effects.slice(0, 4), { kind: 'damage', amount: num(m[3]), bind: 'controllerOftarget0', sourceName: m[1] }], requirements: [...d.requirements, ...x.requirements], unsupported: [], supported: true };
  }
  // False Peace: the chosen player's next turn has no combat (phase.js sets the turn, flow.js skips the phases).
  if (compileFn && /^target (?:player|opponent) skips all combat phases of their next turn\.?$/i.test(s)) {
    const t = compileFn(/opponent/i.test(s) ? 'Target opponent loses 1 life.' : 'Target player gains 1 life.', { sourceName });
    if (!ok(t) || t.requirements.length !== 1 || t.requirements[0].kind !== 'player') return null;
    return { effects: [{ kind: 'b142C-skip-combat', bind: t.requirements[0].bind }], requirements: t.requirements, unsupported: [], supported: true };
  }
  // Thunderous Orator: each keyword on its own is "if you control a creature with K, this creature gains K until end of turn".
  if (compileFn && (m = s.match(/^it gains ([a-z ]+?) until end of turn if you control a creature with \1\. the same is true for ([a-z, ]+?),? and ([a-z ]+)\.?$/i))) {
    const kws = [m[1], ...m[2].split(/,\s*/), m[3]].map(k => k.trim().toLowerCase());
    const KW = ['flying', 'first strike', 'double strike', 'deathtouch', 'indestructible', 'lifelink', 'menace', 'trample', 'reach', 'haste', 'vigilance', 'hexproof'];
    if (kws.length < 2 || kws.some(k => !KW.includes(k)) || new Set(kws).size !== kws.length) return null;
    const effects = [];
    for (const k of kws) {
      const r = compileFn(`If you control a creature with ${k}, this creature gains ${k} until end of turn.`, { sourceName });
      if (!ok(r) || r.effects.length !== 2 || r.effects[0].test !== 'control' || r.effects[1].kind !== 'grant-keyword' || r.effects[1].keyword !== k || r.effects[1].bind !== 'sourceId') return null;
      effects.push(...r.effects);
    }
    return { effects, requirements: [], unsupported: [], supported: true };
  }
  // Wirefly Hive: the loser's half destroys every permanent with that token's name (the Hive itself has another name).
  if (compileFn && (m = s.match(/^flip a coin\. if you win the flip, (create [^.]*? named ([A-Z][\w'’ -]*?))\. if you lose the flip, destroy all permanents named \2\.?$/i))) {
    const r = compileFn(`Flip a coin. If you win the flip, ${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'flip-coin' || r.effects[1].test !== 'coin' || r.effects[2].kind !== 'create-token' || r.effects[2].name !== m[2]) return null;
    return { effects: [...r.effects, { kind: 'condition', test: 'coin', won: false, skip: 1 }, { kind: 'b142C-destroy-named', name: m[2] }], requirements: [], unsupported: [], supported: true };
  }
  // Warren Weirding: the Goblin check reads what was actually sacrificed; the tokens go to that player (who may have sacrificed nothing).
  if (compileFn && /^target player sacrifices a creature of their choice\. if a goblin is sacrificed this way, that player creates two 1\/1 black goblin rogue creature tokens, and those tokens gain haste until end of turn\.?$/i.test(s)) {
    const a = compileFn('Target player sacrifices a creature of their choice.', { sourceName }), c = compileFn('If the sacrificed creature was a Goblin, you gain 2 life.', { sourceName }), k = compileFn('Target player creates two 1/1 black Goblin Rogue creature tokens with haste.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'sacrifice-many' || a.requirements.length !== 2 || a.requirements[0].kind !== 'player') return null;
    if (!ok(c) || c.effects[0].test !== 'b114-sacrificed-is' || !ok(k) || k.effects.length !== 1 || k.effects[0].kind !== 'create-token' || k.effects[0].forPlayerBind !== 'player0') return null;
    return { effects: [a.effects[0], { ...c.effects[0], skip: 1 }, { ...k.effects[0], forPlayerBind: a.requirements[0].bind }], requirements: a.requirements, unsupported: [], supported: true };
  }
  // Lost in the Woods: the revealed card goes to the bottom whatever it is; "that creature" is the attacker (the event card), not the revealed card.
  if ((m = s.match(/^reveal the top card of your library\. if it'?s an? ([A-Za-z]+) card, remove that creature from combat\. then put the revealed card on the bottom of your library\.?$/i)) && /^(?:Forest|Island|Swamp|Mountain|Plains|land|creature|artifact|enchantment|instant|sorcery)$/i.test(m[1]))
    return { effects: [{ kind: 'b142C-reveal-remove-attacker', words: m[1].toLowerCase() }], requirements: [], unsupported: [], supported: true };
  return null;
}

export function conditionHoldsB142C(game, controllerId, effect, bindings) {
  if (effect.test === 'b142C-spell-kicked') {
    // The trigger resolves above the spell it watches, so the spell is still on the stack.
    const obj = (game.stack || []).find(x => (bindings.eventStackId && x.id === bindings.eventStackId) || (bindings.eventCard && x.card?.instanceId === bindings.eventCard));
    return !!(obj?.kicked || obj?.card?.kicked);
  }
  return undefined;
}

export function applyB142C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const nm = c => definitionFor(game, c)?.name || 'It';
  switch (effect.kind) {
    case 'b142C-gy-creatures-shuffle': {
      const p = (game.players || []).find(x => x.playerId === bindings[effect.bind]);
      if (!p) { notes.push('No player was chosen.'); return true; }
      const cards = (p.deck.graveyard || []).filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]));
      for (const c of cards) moveCard(game, c.instanceId, 'library', { onEvent: emit });
      const lib = p.deck.remainingLibrary;
      for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; }
      emit({ type: 'library-shuffled', playerId: p.playerId, controllerId: p.playerId });
      notes.push(`${cards.length} creature card${cards.length === 1 ? '' : 's'} from ${p.displayName}'s graveyard are shuffled into their library.`);
      return true;
    }
    case 'b142C-reveal-blast': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const lib = me?.deck?.remainingLibrary || [];
      const at = lib.findIndex(c => !/\bLand\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]));
      const revealed = at < 0 ? [...lib] : lib.slice(0, at + 1);
      const hit = at < 0 ? null : lib[at];
      const mv = hit ? Math.max(0, Number((d => d?.manaValue ?? d?.cmc ?? 0)(definitionFor(game, hit)))) : 0;
      notes.push(`${me.displayName} reveals ${revealed.length} card${revealed.length === 1 ? '' : 's'}${hit ? ` and finds ${nm(hit)}` : ' (no nonland card)'}.`);
      for (const c of revealed) { const k = lib.indexOf(c); if (k >= 0) lib.splice(k, 1); }
      for (let j = revealed.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [revealed[j], revealed[k]] = [revealed[k], revealed[j]]; }
      lib.push(...revealed);
      if (hit && mv > 0) applyFx([{ ...effect.damage, amount: mv }]);
      else if (hit) notes.push('That card has mana value 0, so no damage is dealt.');
      return true;
    }
    case 'b142C-reveal-creature': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const lib = me?.deck?.remainingLibrary || [];
      const at = lib.findIndex(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]));
      const revealed = at < 0 ? lib.length : at + 1;
      const hit = at < 0 ? null : lib[at];
      if (hit) { notes.push(`${me.displayName} reveals ${revealed} card${revealed === 1 ? '' : 's'} and finds ${nm(hit)}.`); moveCard(game, hit.instanceId, 'battlefield', { controllerId, onEvent: emit }); }
      else notes.push(`${me.displayName} reveals their whole library and finds no creature card.`);
      for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; }
      emit({ type: 'library-shuffled', playerId: controllerId, controllerId });
      return true;
    }
    case 'b142C-radiance-destroy': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      const typeOf = c => String(definitionFor(game, c)?.typeLine || '').split('—')[0];
      const colorsOf = c => definitionFor(game, c)?.colors || [];
      const mine = colorsOf(hit.card);
      // Everything is chosen before anything is destroyed (the colours are read first).
      const ids = [hit.card.instanceId, ...(game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => c.instanceId !== hit.card.instanceId && new RegExp(`\\b${effect.type}\\b`).test(typeOf(c)) && colorsOf(c).some(k => mine.includes(k))).map(c => c.instanceId)];
      for (const id of ids) { bindings.__b142Cone = id; applyFx([{ kind: 'destroy', bind: '__b142Cone' }]); }
      return true;
    }
    case 'b142C-skip-combat': {
      const p = (game.players || []).find(x => x.playerId === bindings[effect.bind]);
      if (!p) { notes.push('No player was chosen.'); return true; }
      p.skipCombatPending = true;
      notes.push(`${p.displayName} skips all combat phases of their next turn.`);
      return true;
    }
    case 'b142C-destroy-named': {
      const ids = (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => definitionFor(game, c)?.name === effect.name).map(c => c.instanceId);
      for (const id of ids) { bindings.__b142Cone = id; applyFx([{ kind: 'destroy', bind: '__b142Cone' }]); }
      notes.push(ids.length ? `${ids.length} permanent${ids.length === 1 ? '' : 's'} named ${effect.name} ${ids.length === 1 ? 'is' : 'are'} destroyed.` : `No permanent is named ${effect.name}.`);
      return true;
    }
    case 'b142C-reveal-remove-attacker': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const top = (me?.deck?.remainingLibrary || [])[0];
      if (!top) { notes.push('The library is empty: nothing is revealed.'); return true; }
      const fits = cardFitsWords(definitionFor(game, top), effect.words);
      notes.push(`${me.displayName} reveals ${nm(top)}${fits ? ` (a ${effect.words}): the attacker is removed from combat` : ''}.`);
      if (fits && bindings.eventCard) applyFx([{ kind: 'remove-from-combat', bind: 'eventCard', untap: false }]);
      moveCard(game, top.instanceId, 'library', { position: 'bottom', onEvent: emit });
      return true;
    }
    default: return false;
  }
}
