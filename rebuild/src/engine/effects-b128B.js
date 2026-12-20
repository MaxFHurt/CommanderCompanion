// Phase 14 batch 18 (agent B): readers for single wordings the long-tail audit still left by hand. Effect kinds are named b128B-….
import { definitionFor, locateCardInGame, applyEffects, moveCard } from './effects.js';
import { cardHasKeyword } from './combat.js';
import { playersCantDraw } from './replacements.js';   // b155C

const reqCount = parts => parts.reduce((n, p) => n + (p.requirements || []).length, 0);
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function selfWords(sourceName) {
  const full = String(sourceName || '').trim(), short = full.split(/,| \/\/ /)[0].trim();
  const names = [...new Set([full, short])].filter(n => n.length > 2).map(esc);
  return `(?:SELFNAME|SELF|this (?:creature|permanent|artifact|enchantment|planeswalker|spell|card|land|Equipment|Aura|Vehicle|sorcery|instant)${names.length ? `|${names.join('|')}` : ''})`;
}
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const num = w => NUMW[String(w).toLowerCase()] ?? Number(w);

export const QUICK_B128B = /./;

/** Sequence reader (effects.js compileEffectTextUncachedInner): returns { part, consumed } or null. */
export function compileSeqB128B(clauses, i, parts = [], sourceName = 'This card', compile) {
  const a = String(clauses[i] || '').trim().replace(/\.$/, '');
  const next = String(clauses[i + 1] || '').trim().replace(/\.$/, '');
  const base = reqCount(parts), self = selfWords(sourceName);
  let m;

  // Wormwood Dryad / Treefolk: "This creature gains forestwalk until end of turn and deals 2 damage to you."
  if ((m = a.match(new RegExp(`^${self} gains (forestwalk|swampwalk|islandwalk|mountainwalk|plainswalk) until end of turn and deals (one|two|three|four|\\d+) damage to you$`, 'i'))))
    return { part: plain([{ kind: 'grant-keyword', bind: 'sourceId', keyword: m[1].toLowerCase(), enabled: true, expires: 'cleanup' }, { kind: 'damage', amount: num(m[2]), toController: true, sourceName }]), consumed: 1 };

  // Fa'adiyah Seer, Sindbad: "Draw a card and reveal it. If it isn't a land card, discard it."
  if (/^draw a card and reveal it$/i.test(a) && /^if it isn't a land card, discard it$/i.test(next))
    return { part: plain([{ kind: 'b128B-draw-reveal-discard' }]), consumed: 2 };

  // "Reveal cards from the top of your library until you reveal a nonland card …" with its follow-up sentences (see compileRevealUntil).
  { const r = compileRevealUntil(clauses, i, base, sourceName); if (r) return r; }
  // Arjun, the Shifting Flame / Mindmoil: "Put the cards in your hand on the bottom of your library in any order, then draw that many cards." (the order is not asked: they go in hand order)
  if (/^put the cards in your hand on the bottom of your library in any order, then draw that many cards$/i.test(a))
    return { part: plain([{ kind: 'b128B-hand-bottom-draw' }]), consumed: 1 };
  // Thundermaw Hellkite: "It deals 1 damage to each creature with flying your opponents control. Tap those creatures."
  if ((m = a.match(new RegExp(`^(?:it|${self}) deals (one|two|three|\\d+) damage to each creature with flying your opponents control$`, 'i'))) && /^tap those creatures$/i.test(next))
    return { part: plain([{ kind: 'b128B-damage-tap-fliers', amount: num(m[1]), sourceName }]), consumed: 2 };
  // Memory Lapse, Lapse of Certainty: "Counter target spell. If that spell is countered this way, put it on top of its owner's library instead of into that player's graveyard."
  // Faerie Trickery: "Counter target non-Faerie spell. If that spell is countered this way, exile it instead of putting it into its owner's graveyard."
  if ((m = a.match(/^counter target (non-Faerie )?spell$/i))) {
    const bind = `stack${base}`;
    const top = /^if that spell is countered this way, put it on top of its owner's library instead of into that player's graveyard$/i.test(next);
    const exile = /^if that spell is countered this way, exile it instead of putting it into its owner's graveyard$/i.test(next);
    if (top || exile)
      return { part: plain([{ kind: 'counter-spell', bind, ...(top ? { toTop: true } : { exile: true }) }], [{ kind: 'stack-target', bind, scope: 'spell', label: m[1] ? 'target non-Faerie spell' : 'target spell', spellFilter: m[1] ? 'nonfaerie' : null }]), consumed: 2 };
  }
  // Goblin Traprunner, Flock of Rabid Sheep: "Flip three coins. For each flip you win, create …"; Two-Headed Giant: "Flip two coins. If both coins come up heads, … If both coins come up tails, …"
  { const r = compileFlips(clauses, i, base, sourceName, compile); if (r) return r; }
  // "Destroy target creature. Its controller reveals cards from the top of their library until they reveal a creature card …" (Polymorph, Transmogrify), "Target player reveals … then puts those cards into their graveyard" (Balustrade Spy)
  { const r = compileRevealOther(clauses, i, base, sourceName, compile); if (r) return r; }

  return null;
}

// ---- reveal until: Hermit Druid, Sacred Guide, Treasure Hunt, Fathom Trawl, Goblin Machinist, Erratic Mutation, Erratic Explosion, Explosive Revelation, Goblin Charbelcher
const COLORS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const REVEAL_RE = /^reveal cards from the top of your library until you reveal (a|an|two|three) (nonland|basic land|land|white|blue|black|red|green) cards?(?:, then (put all cards revealed this way into your hand))?$/i;
const RESTS = [
  [/^put that card into your hand and all other cards revealed this way into your graveyard$/i, { hit: 'hand', rest: 'graveyard' }],
  [/^put that card into your hand and exile all other cards revealed this way$/i, { hit: 'hand', rest: 'exile' }],
  [/^put the nonland card into your hand and the rest on the bottom of your library in any order$/i, { hit: 'hand', rest: 'bottom' }],
  [/^put the nonland cards revealed this way into your hand,? then put the rest of the revealed cards on the bottom of your library in any order$/i, { hit: 'hand', rest: 'bottom' }],
  [/^put those land cards onto the battlefield tapped and the rest on the bottom of your library in a random order$/i, { hit: 'battlefield-tapped', rest: 'bottom-random' }],
  [/^put (?:the revealed cards|all cards revealed this way) on the bottom of your library in any order$/i, { hit: 'none', rest: 'bottom' }],
];
function compileRevealUntil(clauses, i, base, sourceName) {
  const self = selfWords(sourceName);
  const norm = c => String(c || '').trim().replace(/\.$/, '');
  let j = i, choose = null, m;
  // "Choose any target." / "Choose target creature." before the reveal
  if ((m = norm(clauses[j]).match(/^choose (any target|target creature)$/i))) { choose = m[1].toLowerCase(); j++; }
  const rv = norm(clauses[j]).match(REVEAL_RE);
  if (!rv) return null;
  const count = /three/i.test(rv[1]) ? 3 : /two/i.test(rv[1]) ? 2 : 1, words = rv[2].toLowerCase();
  if (count === 3 && words !== 'nonland') return null;
  if (count === 2 && words !== 'land') return null;
  j++;
  const fx = { kind: 'b128B-reveal-until', sourceName, words, count, hit: rv[3] ? 'all-hand' : null, rest: rv[3] ? 'none' : null, rider: null };
  const bind = `target${base}`;
  let consumed = j - i;
  let chargeTarget = false;
  for (let guard = 0; guard < 4 && j < clauses.length; guard++) {
    const c = norm(clauses[j]);
    let hit = null, rd = null;
    for (const [re, v] of RESTS) if (re.test(c)) hit = v;
    if (hit) {
      if (fx.hit) return null;
      if (hit.hit === 'battlefield-tapped' && !(words === 'land' && count === 2)) return null;
      if (hit.hit === 'hand' && count === 2) return null;
      Object.assign(fx, hit); j++; consumed = j - i; break;
    }
    // riders that read "that card's mana value"
    if (!fx.rider && choose === 'any target' && new RegExp(`^${self} deals damage equal to that card's mana value to that permanent or player$`, 'i').test(c) && count === 1 && words === 'nonland')
      { fx.rider = { kind: 'damage', bind }; j++; continue; }
    if (!fx.rider && choose === 'target creature' && /^that creature gets \+X\/-X until end of turn, where X is that card's mana value$/i.test(c) && count === 1 && words === 'nonland')
      { fx.rider = { kind: 'pump', bind, power: 1, toughness: -1 }; j++; continue; }
    if (!fx.rider && !choose && new RegExp(`^${self} gets \\+X\\/\\+0 until end of turn, where X is that card's mana value$`, 'i').test(c) && count === 1 && words === 'nonland')
      { fx.rider = { kind: 'pump', bind: 'sourceId', power: 1, toughness: 0 }; j++; continue; }
    // Goblin Charbelcher: damage = nonland cards revealed (double if the land was a Mountain), to the target chosen on activation
    if (!fx.rider && !choose && words === 'land' && count === 1 && new RegExp(`^${self} deals damage equal to the number of nonland cards revealed this way to any target$`, 'i').test(c))
      { fx.rider = { kind: 'damage-nonland', bind }; chargeTarget = true; j++; continue; }
    if (fx.rider?.kind === 'damage-nonland' && !fx.rider.mountain && new RegExp(`^if the revealed land card was a Mountain, ${self} deals double that damage instead$`, 'i').test(c))
      { fx.rider.mountain = true; j++; continue; }
    break;
  }
  if (!fx.hit || !fx.rest && fx.hit !== 'all-hand') return null;
  if (choose && !fx.rider) return null;          // a chosen target nothing uses
  if (fx.rider && !choose && !chargeTarget && fx.rider.bind !== 'sourceId') return null;
  if (fx.hit === 'all-hand' && fx.rider) return null;
  consumed = j - i;
  return { part: plain([fx], choose || chargeTarget ? [{ kind: 'target', bind, scope: choose || 'any target', label: choose || 'any target' }] : []), consumed };
}

const WORDN = { a: 1, an: 1, two: 2, three: 3, four: 4 };
const OTHER_SHUFFLE = [/^(?:the|that) player puts that card onto the battlefield, then shuffles (?:all other cards revealed this way|the rest) into their library$/i];
const OTHER_BOTTOM = /^the player puts that card onto the battlefield and the rest on the bottom of their library in any order$/i;
function compileRevealOther(clauses, i, base, sourceName, compile) {
  const norm = c => String(c || '').trim().replace(/\.$/, '');
  const a = norm(clauses[i]);
  let m;
  // a player reveals until N land cards, then puts those cards into their graveyard
  const GY = '(?:target player|that player) reveals cards from the top of their library until they reveal (a|an|two|three|four) (land) cards?, then puts those cards into their graveyard';
  if ((m = a.match(new RegExp(`^${GY}$`, 'i')))) {
    const tp = /^target/i.test(a);
    const fx = { kind: 'b128B-reveal-until', who: tp ? `bind:player${base}` : 'bind:eventPlayer', words: m[2].toLowerCase(), count: WORDN[m[1].toLowerCase()], hit: 'none', rest: 'graveyard-all', rider: null };
    return { part: plain([fx], tp ? [{ kind: 'player', bind: `player${base}`, scope: 'player', label: 'Target player' }] : []), consumed: 1 };
  }
  // "Destroy target land. Its controller reveals cards … until they reveal a land card, then puts those cards into their graveyard." (Destroy the Evidence)
  // "Destroy target creature. It can't be regenerated. Its controller reveals … creature card. The player puts that card onto the battlefield, then shuffles all other cards …" (Polymorph, Transmogrify)
  if (!/^(?:destroy|exile|put) target /i.test(a) || !/reveals cards from the top of their library until/i.test(`${clauses[i + 1] || ''} ${clauses[i + 2] || ''}`)) return null;   // (the second test also stops the recursion through compile)
  const pre = compile(`${a}.`, { sourceName });
  if (!pre || !pre.supported || (pre.unsupported || []).length || pre.effects.length !== 1 || !['destroy', 'exile', 'to-library'].includes(pre.effects[0].kind) || pre.requirements.length !== 1 || pre.requirements[0].kind !== 'target') return null;
  if (pre.effects[0].kind === 'to-library' && pre.effects[0].position !== 'bottom') return null;
  if (!/^target (?:creature|land)$/i.test(pre.requirements[0].scope)  && !/^target creature an opponent controls$/i.test(pre.requirements[0].scope)) return null;
  const preEffect = { ...pre.effects[0], bind: `target${base}` };
  const preReq = [{ ...pre.requirements[0], bind: `target${base}` }];
  let j = i + 1;
  if (pre.effects[0].kind === 'destroy' && /^it can't be regenerated$/i.test(norm(clauses[j]))) { preEffect.noRegen = true; j++; }
  const r = norm(clauses[j]);
  let words, count = 1, hit, rest;
  if ((m = r.match(/^(?:its|that creature's) controller reveals cards from the top of their library until they reveal (a|an) (creature|land) card, then puts those cards into their graveyard$/i)) && /^destroy target land$/i.test(a))
    { words = m[2].toLowerCase(); hit = 'none'; rest = 'graveyard-all'; j++; }
  else if ((m = r.match(/^(?:its|that creature's) controller reveals cards from the top of their library until they reveal (a|an) (creature) card$/i)) || (m = r.match(/^that player reveals cards from the top of their library until a (creature) card is revealed$/i))) {
    words = (m[2] || m[1]).toLowerCase(); j++;
    const sNext = norm(clauses[j]);
    if (OTHER_SHUFFLE.some(re => re.test(sNext))) { hit = 'battlefield'; rest = 'shuffle'; j++; }
    else if (OTHER_BOTTOM.test(sNext)) { hit = 'battlefield'; rest = 'bottom'; j++; }
    else return null;
  } else return null;
  // the card the player reveals must match what the sentence before removed: creature for creature, land for land
  const scopeWord = /land/i.test(pre.requirements[0].scope) ? 'land' : 'creature';
  if (scopeWord !== words) return null;
  return { part: plain([{ kind: 'b128B-remember', bind: `target${base}` }, preEffect, { kind: 'b128B-reveal-until', who: 'remembered', words, count, hit, rest, rider: null }], preReq), consumed: j - i };
}

function compileFlips(clauses, i, base, sourceName, compile) {
  const norm = c => String(c || '').trim().replace(/\.$/, '');
  const a = norm(clauses[i]); let m;
  if (!(m = a.match(/^flip (two|three|four|five|X) coins$/i))) return null;
  const n = /^x$/i.test(m[1]) ? 'X' : num(m[1]);
  const inner = text => { const r = compile(`${text}.`, { sourceName }); return r && r.supported && !(r.unsupported || []).length && !(r.requirements || []).length && r.effects.length && !JSON.stringify(r.effects).includes('"X"') ? r.effects : null; };
  const xReq = n === 'X' ? [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }] : [];
  let w;
  if ((w = norm(clauses[i + 1]).match(/^for each flip you win, (.+)$/i))) {
    const fx = inner(w[1]); if (!fx) return null;
    return { part: plain([{ kind: 'b128B-flip-coins', n, perWin: fx }], xReq), consumed: 2 };
  }
  if (n === 2 && (w = norm(clauses[i + 1]).match(/^if both coins come up heads, (.+)$/i)) && (m = norm(clauses[i + 2]).match(/^if both coins come up tails, (.+)$/i))) {
    const h = inner(w[1]), t = inner(m[1]); if (!h || !t) return null;
    return { part: plain([{ kind: 'b128B-flip-coins', n, allHeads: h, allTails: t }]), consumed: 3 };
  }
  return null;
}

/** Apply an effect of kind b128B-…; returns true when handled. */
export function applyB128B(game, controllerId, effect, bindings, notes, emit, fx = () => []) {
  const player = game.players.find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b128B-draw-reveal-discard': {
      if (playersCantDraw(game)) { notes.push(`${player?.displayName || 'The player'} can't draw cards.`); return true; }   // b155C
      const card = player?.deck.remainingLibrary.shift();
      if (!card) { player.counters = player.counters || {}; player.counters.failedDraws = Number(player.counters.failedDraws || 0) + 1; emit({ type: 'failed-draw', playerId: controllerId }); return true; }
      card.zone = 'hand'; card.drawnTurn = game.turnNumber; player.deck.hand.push(card);
      player.counters = player.counters || {};
      const n = Number(player.counters.cardsDrawnThisTurn || 0) + 1;
      player.counters.cardsDrawnThisTurn = n;
      emit({ type: 'draw', playerId: controllerId, sourceId: card.instanceId, definitionId: card.definitionId, drawNumberThisTurn: n });
      const def = definitionFor(game, card);
      notes.push(`${player.displayName} draws and reveals ${def?.name || 'a card'}.`);
      if (!/\bLand\b/.test(def?.typeLine || '')) {
        moveCard(game, card.instanceId, 'graveyard', { onEvent: emit });
        emit({ type: 'discard', playerId: controllerId, sourceId: card.instanceId, definitionId: card.definitionId, typeLine: def?.typeLine || '' });
        notes.push(`${def?.name || 'The card'} is not a land card: discarded.`);
      }
      return true;
    }
    case 'b128B-flip-coins': {
      const n = effect.n === 'X' ? Math.max(0, Number(bindings.X) || 0) : effect.n;
      let heads = 0, wins = 0;
      for (let k = 0; k < n; k++) { const h = Math.random() < 0.5; if (h) heads++; wins += h ? 1 : 0; emit({ type: 'coin-flipped', playerId: controllerId, controllerId, won: h }); }
      notes.push(`${player.displayName} flips ${n} coin${n === 1 ? '' : 's'}: ${heads} heads, ${n - heads} tails.`);
      const play = fxs => { const out = fx(fxs); if (Array.isArray(out)) notes.push(...out); };
      if (effect.perWin) for (let k = 0; k < wins; k++) play(effect.perWin);
      if (effect.allHeads && n > 0 && heads === n) play(effect.allHeads);
      if (effect.allTails && n > 0 && heads === 0) play(effect.allTails);
      return true;
    }
    case 'b128B-damage-tap-fliers': {   // the creatures hit are the ones tapped ("those creatures")
      const hit = [];
      for (const p of game.players) if (p.playerId !== controllerId && !p.eliminated)
        for (const c of p.deck.battlefield) { const d = definitionFor(game, c); if (/\bCreature\b/.test(d?.typeLine || '') && cardHasKeyword(c, d, 'flying', game)) hit.push(c.instanceId); }
      const out = fx([{ kind: 'damage-each', amount: effect.amount, filter: 'creature|keyword:flying', creatures: 'opponents', players: null, sourceName: effect.sourceName }]);
      if (Array.isArray(out)) notes.push(...out);
      for (const id of hit) { const h = locateCardInGame(game, id); if (h && h.zone === 'battlefield') { bindings.__b128tap = id; const o = fx([{ kind: 'tap', bind: '__b128tap' }]); if (Array.isArray(o)) notes.push(...o); } }
      return true;
    }
    case 'b128B-hand-bottom-draw': {
      const cards = [...player.deck.hand];
      for (const c of cards) moveCard(game, c.instanceId, 'library', { position: 'bottom', onEvent: emit });
      notes.push(`${player.displayName} puts ${cards.length} card${cards.length === 1 ? '' : 's'} from their hand on the bottom of their library.`);
      if (cards.length) { const o = fx([{ kind: 'draw', scope: 'you', amount: cards.length }]); if (Array.isArray(o)) notes.push(...o); }
      return true;
    }
    case 'b128B-remember': {   // the controller of the target now (before it is destroyed / exiled)
      const h = locateCardInGame(game, bindings[effect.bind]);
      bindings.__b128Ctl = h ? (h.card.controllerId || h.player?.playerId || null) : null;
      return true;
    }
    case 'b128B-reveal-until': {
      const whoId = !effect.who ? controllerId : effect.who === 'remembered' ? bindings.__b128Ctl : bindings[String(effect.who).replace(/^bind:/, '')];
      const subject = game.players.find(p => p.playerId === whoId);
      if (!subject) { notes.push('No player to reveal cards.'); return true; }
      const lib = subject.deck.remainingLibrary;
      const fits = c => {
        const d = definitionFor(game, c) || {}, t = String(d.typeLine || ''), w = effect.words;
        if (w === 'nonland') return !/\bLand\b/.test(t);
        if (w === 'land') return /\bLand\b/.test(t);
        if (w === 'basic land') return /\bBasic\b/.test(t) && /\bLand\b/.test(t);
        if (w === 'creature') return /\bCreature\b/.test(t);
        return !!COLORS[w] && (d.colors || []).includes(COLORS[w]);
      };
      const revealed = []; const matches = [];
      for (const c of lib) { revealed.push(c); if (fits(c)) { matches.push(c); if (matches.length >= effect.count) break; } }
      const hitCard = matches[0] || null;
      const mv = hitCard ? Math.max(0, Number(definitionFor(game, hitCard)?.manaValue ?? definitionFor(game, hitCard)?.cmc ?? 0)) : 0;
      const names = revealed.map(c => definitionFor(game, c)?.name || 'a card');
      notes.push(`${subject.displayName} reveals ${names.length} card${names.length === 1 ? '' : 's'} from the top of their library: ${names.join(', ')}.`);
      if (effect.rider?.kind === 'damage') { const out = fx([{ kind: 'damage', amount: mv, bind: effect.rider.bind, sourceName: effect.sourceName || 'Spell' }]); if (Array.isArray(out)) notes.push(...out); }
      if (effect.rider?.kind === 'damage-nonland') {
        const hitLand = matches[0], nonland = revealed.length - (hitLand ? 1 : 0);
        const mountain = !!hitLand && /\bMountain\b/.test(definitionFor(game, hitLand)?.typeLine || '');
        const out = fx([{ kind: 'damage', amount: nonland * (effect.rider.mountain && mountain ? 2 : 1), bind: effect.rider.bind, sourceName: effect.sourceName || 'Artifact' }]); if (Array.isArray(out)) notes.push(...out);
      }
      if (effect.rider?.kind === 'pump') { const out = fx([{ kind: 'pump', bind: effect.rider.bind, power: mv * effect.rider.power, toughness: mv * effect.rider.toughness, expires: 'cleanup' }]); if (Array.isArray(out)) notes.push(...out); }
      const keep = effect.hit === 'all-hand' ? revealed : ['hand', 'battlefield-tapped', 'battlefield'].includes(effect.hit) ? matches : [];
      const rest = effect.rest === 'graveyard-all' ? [] : revealed.filter(c => !keep.includes(c));
      if (effect.hit === 'battlefield') for (const c of matches) moveCard(game, c.instanceId, 'battlefield', { controllerId: effect.hitControl === 'you' ? controllerId : subject.playerId, onEvent: emit });   // b153C: hitControl 'you' (Curse of Unbinding)
      else if (effect.hit === 'battlefield-tapped') for (const c of matches) moveCard(game, c.instanceId, 'battlefield', { controllerId: subject.playerId, tapped: true, onEvent: emit });
      else for (const c of keep) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
      if (effect.rest === 'graveyard-all') for (const c of revealed) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit });
      else if (effect.rest === 'graveyard') for (const c of rest) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit });
      else if (effect.rest === 'shuffle') { for (const c of rest) { const k = lib.indexOf(c); if (k >= 0) lib.splice(k, 1); } rest.forEach(c => lib.push(c)); for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; } }
      else if (effect.rest === 'exile') for (const c of rest) moveCard(game, c.instanceId, 'exile', { onEvent: emit });
      else if (effect.rest === 'bottom' || effect.rest === 'bottom-random') {
        const order = [...rest];
        if (effect.rest === 'bottom-random') for (let j = order.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [order[j], order[k]] = [order[k], order[j]]; }
        for (const c of order) { const k = lib.indexOf(c); if (k >= 0) lib.splice(k, 1); lib.push(c); }
      }
      bindings.lastMoved = keep.map(c => c.instanceId);
      return true;
    }
    default: return false;
  }
}
