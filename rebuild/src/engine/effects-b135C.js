// Phase 14 batch 25 (agent C): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Return to your hand all creature cards in your graveyard that were put there from anywhere this turn." (Garna)
//  - "Return to your hand all cards in your graveyard that you cycled or discarded this turn." (Shadow of the Grave)
//  - "Double the toughness of each creature you control until end of turn." (Rasaad yn Bashir)
//  - "Destroy target artifact. This creature gets +X/+0 until end of turn, where X is that artifact's mana value." (Hoard-Smelter Dragon)
//  - "The next instant or sorcery spell you cast this turn costs {X} less to cast, where X is the number of Wizards you control as this ability resolves." (Kaza)
//  - "Prevent all damage that would be dealt to you and creatures you control this turn by creatures." (Eerie Interference)
//  - "Exile all other spells and counter all abilities." (Summary Dismissal)
//  - "Choose target creature you don't control. Each creature you control that's a Wolf or a Werewolf deals damage equal to its power to that creature." (Moonlight Hunt)
//  - "1 plus the number of spells you've cast from anywhere other than your hand this turn" (Impending Flux: amounts-b101.js, castThisTurn.fromZone)
//  - "Hour of Devastation deals 5 damage to each creature and each non-Bolas planeswalker." (damage-each for creatures; one damage per other planeswalker)
//  - "Choose a creature at random. You gain control of that creature until end of turn. Untap it. It gains haste until end of turn. Then destroy all other creatures." (The Nipton Lottery)
//  - "Mill three cards, then you draw a card for each land card put into their graveyard this way." / "For each creature card milled this way, create …" (rewrite to the b114 "milled this way" count)
//  - "Gain control of all creatures target opponent controls." (Ashiok, Sculptor of Fears): the b134C artifact reader with the creature filter
//  - "Count the number of cards in your library. Your life total becomes that number." (Invincible Hymn)
//  - "creatures you control gain flying until end of turn if a creature card in your graveyard has flying. The same is true for first strike, … vigilance." (Bleeding Effect)
//  - "Each opponent creates X minus one 2/2 … tokens." (Eiganjo Uprising)
//  - "Each player who controls the most creatures investigates. Then destroy all creatures." (No Witnesses)
//  - "If no colored mana was spent to cast it, counter that spell." (Void Mirror)
//  - "Structural Assault deals damage to each creature equal to the number of artifacts that were put into graveyards from the battlefield this turn."
//  - Void (Tragic Trajectory, Plasma Bolt, Insatiable Skittermaw …): "a nonland permanent left the battlefield this turn or a spell was warped this turn". Warp is not in the engine, so only the first half can hold.
//  - "Sacrifice two Foods." (Giant Opportunity): a number of artifact tokens of one subtype.
import { locateCardInGame, definitionFor, moveCard, catalogHelpers } from './effects.js';
import { normalizeSelfB113 } from './effects-b113.js';
import { effectiveToughness, cardHasKeyword } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
const TYPES135 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isCreature = d => /\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]);
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0) || 0;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const SUBS = 'Food|Clue|Treasure|Blood|Map|Powerstone|Gold|Junk|Shard|Incubator';

export const QUICK_B135C = /^return to your hand all (?:creature )?cards in your graveyard that (?:were put there from anywhere this turn|you cycled or discarded this turn)$|^double the toughness of each creature you control until end of turn$|^destroy target [a-z]+\. .+ gets \+x\/\+0 until end of turn, where x is that [a-z]+'s mana value$|^the next (?:instant or sorcery |creature |noncreature )?spell you cast this turn costs \{\d+\} less to cast(?:, where x is .+)?$|^the next instant or sorcery spell you cast this turn costs \{x\} less|^prevent all damage that would be dealt to you and creatures you control this turn by creatures$|^exile all other spells and counter all abilities$|^if no colored mana was spent to cast (?:it|that spell), counter that spell$|^.{1,40}? deals damage to each creature equal to the number of artifacts that were put into graveyards from the battlefield this turn$|^each opponent creates x minus one |^each player who controls the most creatures investigates$|^put \w+ [+\-\d\/a-z]+ counters on each [a-z ]+ you control and \w+ loyalty counters on each other planeswalker you control$|^.{1,40}? deals \d+ damage to each creature and each non-bolas planeswalker$|^sacrifice (?:two|three|four) (?:foods|clues|treasures)$/i;

/** Tally of what went to a graveyard this turn (called from triggers.js for every event): game.b135C = { turn, gy: {cardId: {from, discarded}} } */
export function tallyB135C(game, event) {
  tallyLeft(game, event);
  const type = event?.type;
  if (type !== 'zone-change' && type !== 'discard' && type !== 'cycled') return;
  if (type === 'zone-change' && event.to !== 'graveyard') return;
  const turn = Number(game.turnNumber || 0);
  if (!game.b135C || game.b135C.turn !== turn) game.b135C = { turn, gy: {} };
  const id = event.sourceId; if (!id) return;
  const row = game.b135C.gy[id] || (game.b135C.gy[id] = { from: null, discarded: false });
  if (type === 'zone-change') row.from = event.from || null;
  else { row.discarded = true; if (!row.from) row.from = 'hand'; }
}
function tallyLeft(game, event) {
  if (event?.type !== 'zone-change' || event.from !== 'battlefield') return;
  if (/\bLand\b/.test(String(event.typeLine || '').split('—')[0])) return;
  const turn = Number(game.turnNumber || 0);
  if (!game.b135C || game.b135C.turn !== turn) game.b135C = { turn, gy: {} };
  game.b135C.left = true;
}

/** Void: a nonland permanent left the battlefield this turn (or a spell was warped: warp is not in the engine). */
export function parseConditionB135C(t) {
  return /^a nonland permanent left the battlefield this turn or a spell was warped this turn$/i.test(String(t || '').trim().replace(/\.$/, '')) ? { test: 'b135C-void', iv: true } : null;
}
export function conditionHoldsB135C(game, controllerId, effect, bindings) {
  if (effect.test !== 'b135C-void') return undefined;
  return game.b135C?.turn === Number(game.turnNumber || 0) && !!game.b135C.left;
}

/** Rewrites to wordings the "milled this way" counts (effects-b114.js) already read. */
export function rewriteB135C(text) {
  let t = String(text || '').replace(/(^|[.\n]\s*)Void — /g, '$1');   // an ability word
  t = t.replace(/\b(mills? [a-z0-9]+ cards?), then (you draw an? cards? for each [a-z ]+? cards?) put into (?:their|your) graveyard this way\b/i, (_, a, b) => `${a}. ${b[0].toUpperCase()}${b.slice(1)} milled this way`);   // Patient Rebuilding
  t = t.replace(/\b(Mill [a-z0-9]+ cards?\.) For each ([a-z ]+? cards?) milled this way, (create .+?)(\.|$)/i, (_, a, b, c, d) => `${a} ${c[0].toUpperCase()}${c.slice(1)} for each ${b} milled this way${d}`);   // Necron Monolith
  return t;
}

/** One sentence. */
export function compileB135C(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  if (/^return to your hand all creature cards in your graveyard that were put there from anywhere this turn$/i.test(t))
    return { effects: [{ kind: 'b135C-return-tally', mode: 'creatures' }], requirements: [] };
  if (/^return to your hand all cards in your graveyard that you cycled or discarded this turn$/i.test(t))
    return { effects: [{ kind: 'b135C-return-tally', mode: 'discarded' }], requirements: [] };
  if (/^double the toughness of each creature you control until end of turn$/i.test(t))
    return { effects: [{ kind: 'b135C-double-toughness' }], requirements: [] };
  if (/^prevent all damage that would be dealt to you and creatures you control this turn by creatures$/i.test(t))
    return { effects: [{ kind: 'b135C-prevent-yours-by-creatures' }], requirements: [] };
  if (/^exile all other spells and counter all abilities$/i.test(t))
    return { effects: [{ kind: 'b135C-summary-dismissal' }], requirements: [] };
  // Hour of Devastation
  if ((m = t.match(/^(.{1,40}?) deals (\d+) damage to each creature and each non-Bolas planeswalker$/i)) && (m[1] === sourceName || /^(?:this spell|it|SELFNAME)$/i.test(m[1]) || normalizeSelfB113(m[1]) === 'SELFNAME'))
    return { effects: [{ kind: 'damage-each', amount: Number(m[2]), filter: 'creature', creatures: 'all', players: null, sourceName }, { kind: 'b135C-damage-pw-nonbolas', amount: Number(m[2]), sourceName }], requirements: [] };
  // Ajani Unyielding: +1/+1 counters on each creature (read by the "on each" reader), loyalty counters on each OTHER planeswalker.
  if (compileFn && (m = t.match(/^(put \w+ [+\-\d\/a-z]+ counters on each [a-z ]+ you control) and (\w+) loyalty counters on each other planeswalker you control$/i)) && NUM[m[2].toLowerCase()] > 1) {
    const a = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter-each' || a.requirements.length) return null;
    return { effects: [a.effects[0], { kind: 'counter-each', scope: 'you', filter: 'planeswalker', counter: 'loyalty', amount: NUM[m[2].toLowerCase()], other: true }], requirements: [] };
  }
  // Giant Opportunity: sacrificing a number of one artifact subtype (the single "a Food" form is read in effects-catalog.js).
  if ((m = t.match(new RegExp(`^sacrifice (two|three|four) (${SUBS})s$`, 'i')))) {
    const n = NUM[m[1].toLowerCase()], sub = m[2][0].toUpperCase() + m[2].slice(1).toLowerCase(), bind = 'cards0', filter = `permanent|subtype:${sub}`;
    return { effects: [{ kind: 'sacrifice-many', scope: 'you', amount: n, filter, bind }], requirements: [{ kind: 'card-selection', bind, scope: 'you', filter, amount: n, label: `Choose ${n === 2 ? 'two' : n === 3 ? 'three' : 'four'} ${sub}s to sacrifice` }] };
  }
  // Eiganjo Uprising: X minus one tokens each (never below 0).
  if (compileFn && (m = t.match(/^each opponent creates X minus one (.+)$/i))) {
    const r = compileFn(`Each opponent creates X ${m[1]}.`, { sourceName });
    const f = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || f.kind !== 'for-each-player' || f.effects.length !== 1 || f.effects[0].kind !== 'create-token' || f.effects[0].amount !== 'X') return null;
    return { effects: [{ ...f, effects: [{ ...f.effects[0], amount: { kind: 'b101-math', op: 'minus', a: 'X', b: 1 } }] }], requirements: r.requirements };
  }
  // No Witnesses (the first sentence; "Then destroy all creatures." is read on its own): everyone tied for the most creatures investigates.
  if (/^each player who controls the most creatures investigates$/i.test(t))
    return { effects: [{ kind: 'b135C-most-creatures-clue' }], requirements: [] };
  // Void Mirror
  if (/^if no colored mana was spent to cast (?:it|that spell), counter that spell$/i.test(t))
    return { effects: [{ kind: 'b135C-counter-no-colored' }], requirements: [] };
  // Structural Assault
  if ((m = t.match(/^(.{1,40}?) deals damage to each creature equal to the number of artifacts that were put into graveyards from the battlefield this turn$/i)) && (m[1] === sourceName || normalizeSelfB113(m[1]) === 'SELFNAME'))
    return { effects: [{ kind: 'b135C-artifacts-died-damage', sourceName }], requirements: [] };
  // Kaza: one-shot cost reduction for the next spell of a kind. X = a fixed number, or the number of <subtype> permanents you control.
  if ((m = t.match(/^the next (instant or sorcery|creature|noncreature) spell you cast this turn costs \{(\d+|x)\} less to cast(?:, where x is the number of ([a-z]+)s you control(?: as this ability resolves)?)?$/i))) {
    const x = m[2].toLowerCase() === 'x';
    if (x !== !!m[3]) return null;
    const types = /instant/i.test(m[1]) ? 'Instant|Sorcery' : /^creature/i.test(m[1]) ? 'Creature' : null;
    if (!types && !/^noncreature/i.test(m[1])) return null;
    return { effects: [{ kind: 'b135C-next-less', types: types || '', noncreature: /^noncreature/i.test(m[1]), amount: x ? 0 : Number(m[2]), countSub: x ? m[3][0].toUpperCase() + m[3].slice(1).toLowerCase() : null }], requirements: [] };
  }
  return null;
}

/** Whole text. */
export function wholeB135C(text, compileFn, opts = {}) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  let m;
  // "Paradox — …" (Impending Flux) is an ability word: the sentence after it is the effect.
  if (compileFn && (m = s.match(/^Paradox — (.+)$/s))) { const r = compileFn(m[1], opts); return r && r.supported ? r : null; }
  // Ashiok, Sculptor of Fears
  if (compileFn && /^gain control of all creatures target (?:opponent|player) controls\.?$/i.test(s)) {
    const r = compileFn(`Gain control of all artifacts target ${/player/i.test(s) ? 'player' : 'opponent'} controls.`, opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b134C-steal-all' || r.requirements.length !== 1) return null;
    return { effects: [{ ...r.effects[0], filter: 'creature' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Invincible Hymn
  if (/^count the number of cards in your library\. your life total becomes that number\.?$/i.test(s))
    return { effects: [{ kind: 'set-life', scope: 'you', amount: { kind: 'count', zone: 'library', filter: 'card' } }], requirements: [], unsupported: [], supported: true };
  // Bleeding Effect: each keyword on its own — all my creatures gain it if some creature card in my graveyard has it.
  if ((m = s.match(/^creatures you control gain (flying|first strike|double strike|deathtouch|hexproof|indestructible|lifelink|menace|reach|trample|vigilance) until end of turn if a creature card in your graveyard has \1\. the same is true for ([a-z, ]+)\.?$/i))) {
    const rest = m[2].split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim().toLowerCase()).filter(Boolean), first = m[1].toLowerCase();
    const OK = ['flying', 'first strike', 'double strike', 'deathtouch', 'hexproof', 'indestructible', 'lifelink', 'menace', 'reach', 'trample', 'vigilance'];
    if (rest.some(x => !OK.includes(x)) || first !== 'flying') return null;
    return { effects: [{ kind: 'b135C-share-keywords', keywords: [first, ...rest] }], requirements: [], unsupported: [], supported: true };
  }
  // The Nipton Lottery: one creature (any controller's) at random, then everything else dies.
  if (/^choose a creature at random\. you gain control of that creature until end of turn\. untap it\. it gains haste until end of turn\. then destroy all other creatures\.?$/i.test(s))
    return { effects: [{ kind: 'b135C-lottery' }], requirements: [], unsupported: [], supported: true };
  // Hoard-Smelter Dragon: the artifact's mana value is read before it is destroyed.
  if (compileFn && (m = normalizeSelfB113(s).replace(/\bSELFNAME\b/g, 'this creature').match(/^destroy target (artifact|creature|enchantment|land)\. this (?:creature|permanent) gets \+x\/\+0 until end of turn, where x is that (artifact|creature|enchantment|land)'s mana value\.?$/i)) && m[1].toLowerCase() === m[2].toLowerCase()) {
    const r = compileFn(`Destroy target ${m[1]}.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b135C-note-mv', bind: r.effects[0].bind }, r.effects[0], { kind: 'b135C-pump-noted' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Moonlight Hunt: every creature of mine of the named kinds hits the one target with damage equal to its own power.
  if (compileFn && (m = s.match(/^choose target creature you don't control\. each creature you control that's an? ([A-Za-z]+(?: or an? [A-Za-z]+)*) deals damage equal to its power to that creature\.?$/i))) {
    const types = m[1].split(/ or an? /i).map(x => x.trim());
    if (!types.every(x => TYPES135.has(x.toLowerCase()))) return null;
    const r = compileFn("Destroy target creature you don't control.", {});
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b135C-multi-damage', bind: r.effects[0].bind, types }], requirements: r.requirements, unsupported: [], supported: true };
  }
  return null;
}

/** casting.js: generic mana taken off a spell by "the next [type] spell you cast this turn costs {N} less". */
export function nextLessB135C(player, def) {
  let n = 0;
  for (const x of player?.temporaryPermissions || []) {
    if (x?.kind !== 'b135C-next-less') continue;
    if (!permFitsB135C(x, def)) continue;
    n += Number(x.amount || 0);
  }
  return n;
}
function permFitsB135C(x, def) {
  const tl = String(def?.typeLine || '');
  if (x.noncreature) return !/\bCreature\b/.test(tl.split('—')[0]);
  if (x.types) return new RegExp(`\\b(?:${x.types})\\b`, 'i').test(tl.split('—')[0]);
  return true;
}
/** transactions.js: the permission is used up by the first spell it fits. */
export function useNextLessB135C(perms, def) {
  for (let k = perms.length - 1; k >= 0; k--) if (perms[k]?.kind === 'b135C-next-less' && permFitsB135C(perms[k], def)) perms.splice(k, 1);
}

/** Shield test used by shieldFitsB111: damage dealt by creatures to the owner or the owner's creatures. */
export function shieldFitsB135C(game, shield, targetId, sourceId) {
  const x = shield.b135C;
  if (!x) return true;
  const src = sourceId ? locateCardInGame(game, sourceId) : null;
  if (!src || src.zone !== 'battlefield' || !isCreature(definitionFor(game, src.card))) return false;
  if (targetId === x.ownerId) return true;
  const hit = locateCardInGame(game, targetId);
  return !!hit && hit.zone === 'battlefield' && isCreature(definitionFor(game, hit.card)) && (hit.card.controllerId || hit.player?.playerId) === x.ownerId;
}

/** Apply. Returns true when it handled the effect. */
export function applyB135C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b135C-return-tally': {
      if (!me) return true;
      const T = game.b135C?.turn === Number(game.turnNumber || 0) ? game.b135C.gy : {};
      const cards = (me.deck.graveyard || []).filter(c => {
        const row = T[c.instanceId];
        if (!row) return false;
        if (effect.mode === 'discarded') return !!row.discarded;
        return isCreature(definitionFor(game, c));
      });
      for (const c of cards) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
      bindings.lastMoved = cards.map(c => c.instanceId);
      notes.push(cards.length ? `${cards.map(c => definitionFor(game, c)?.name || 'A card').join(', ')} return${cards.length === 1 ? 's' : ''} to your hand.` : 'No card in your graveyard fits.');
      return true;
    }
    case 'b135C-double-toughness': {
      for (const c of me?.deck?.battlefield || []) {
        const d = definitionFor(game, c);
        if (!isCreature(d)) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: 0, toughness: effectiveToughness(c, d, game), expires: 'cleanup' }];
      }
      notes.push('Each creature you control doubles its toughness until end of turn.');
      return true;
    }
    case 'b135C-note-mv': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      bindings.__b135Cmv = hit ? mvOf(definitionFor(game, hit.card)) : 0;
      return true;
    }
    case 'b135C-pump-noted': {
      const n = Number(bindings.__b135Cmv || 0), hit = locateCardInGame(game, bindings.sourceId);
      if (hit?.zone === 'battlefield' && n > 0) {
        hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'pt', power: n, toughness: 0, expires: 'cleanup' }];
        notes.push(`It gets +${n}/+0 until end of turn.`);
      }
      return true;
    }
    case 'b135C-next-less': {
      if (!me) return true;
      let n = Number(effect.amount || 0);
      if (effect.countSub) {
        const sub = new RegExp(`\\b${effect.countSub}s?\\b`, 'i');
        n = (me.deck.battlefield || []).filter(c => { const d = definitionFor(game, c); return sub.test(String(d?.typeLine || '').split('—')[1] || '') || (/\bchangeling\b/i.test(d?.oracleText || '') && isCreature(d)) || (c.keywords || []).includes?.('changeling'); }).length;
      }
      me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b135C-next-less', amount: n, types: effect.types || '', noncreature: !!effect.noncreature, expires: 'cleanup' }];
      notes.push(`The next ${effect.types ? effect.types.toLowerCase().replace('|', ' or ') : effect.noncreature ? 'noncreature' : ''} spell you cast this turn costs {${n}} less.`);
      return true;
    }
    case 'b135C-prevent-yours-by-creatures': {
      game.damagePrevention = game.damagePrevention || [];
      game.damagePrevention.push({ anyTarget: true, amount: 99999, expires: 'cleanup', b135C: { ownerId: controllerId } });
      notes.push('All damage that would be dealt to you and creatures you control by creatures is prevented this turn.');
      return true;
    }
    case 'b135C-summary-dismissal': {
      const resolving = bindings.stackId || null;
      const rest = [];
      for (const obj of game.stack || []) {
        if (obj.id === resolving || (obj.kind === 'spell' && obj.card?.instanceId && obj.card.instanceId === bindings.sourceId)) { rest.push(obj); continue; }
        if (obj.kind === 'spell') {
          const owner = (game.players || []).find(p => p.playerId === obj.card?.ownerId) || (game.players || []).find(p => p.playerId === obj.controllerId);
          if (obj.card && owner) { delete obj.card.exileInsteadOfGraveyard; obj.card.zone = 'exile'; owner.deck.exile = owner.deck.exile || []; owner.deck.exile.push(obj.card); }
          notes.push(`${obj.label || definitionFor(game, obj.card)?.name || 'A spell'} is exiled.`);
        } else if (obj.kind === 'spell-copy') notes.push('A spell copy ceases to exist.');
        else if (['ability', 'trigger'].includes(obj.kind)) notes.push(`${obj.label || 'An ability'} is countered.`);
        else rest.push(obj);
      }
      game.stack.splice(0, game.stack.length, ...rest);
      return true;
    }
    case 'b135C-damage-pw-nonbolas': {
      const ids = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => { const tl = String(definitionFor(game, c)?.typeLine || ''); return /\bPlaneswalker\b/.test(tl.split('—')[0]) && !/\bBolas\b/.test(tl.split('—')[1] || ''); }).map(c => c.instanceId));
      for (const id of ids) { bindings.__b135Cpw = id; notes.push(...applyFx([{ kind: 'damage', amount: effect.amount, bind: '__b135Cpw', sourceName: effect.sourceName }])); }
      return true;
    }
    case 'b135C-lottery': {
      const all = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => isCreature(definitionFor(game, c))).map(c => c.instanceId));
      if (!all.length) { notes.push('There are no creatures.'); return true; }
      const pick = all[Math.floor(Math.random() * all.length)];
      bindings.__b135Cl = pick;
      notes.push(`${definitionFor(game, locateCardInGame(game, pick)?.card)?.name || 'A creature'} is chosen at random.`);
      notes.push(...applyFx([{ kind: 'gain-control', bind: '__b135Cl', untilEndOfTurn: true }, { kind: 'untap', bind: '__b135Cl' }, { kind: 'grant-keyword', bind: '__b135Cl', keyword: 'haste', enabled: true, expires: 'cleanup' }]));
      for (const id of all.filter(x => x !== pick)) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        bindings.__b135Cd = id;
        notes.push(...applyFx([{ kind: 'destroy', bind: '__b135Cd' }]));
      }
      return true;
    }
    case 'b135C-share-keywords': {
      const gy = (me?.deck?.graveyard || []).filter(c => isCreature(definitionFor(game, c)));
      const mine = (me?.deck?.battlefield || []).filter(c => isCreature(definitionFor(game, c)));
      const given = [];
      for (const kw of effect.keywords) {
        if (!gy.some(c => cardHasKeyword(c, definitionFor(game, c), kw, game))) continue;
        given.push(kw);
        for (const c of mine) c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'keyword', keyword: kw.replace(/\b\w/g, x => x.toUpperCase()), enabled: true, expires: 'cleanup' }];
      }
      notes.push(given.length ? `Your creatures gain ${given.join(', ')} until end of turn.` : 'No creature card in your graveyard has any of those keywords.');
      return true;
    }
    case 'b135C-most-creatures-clue': {
      const live = (game.players || []).filter(p => !p.eliminated);
      const count = p => (p.deck?.battlefield || []).filter(c => isCreature(definitionFor(game, c))).length;
      const most = Math.max(0, ...live.map(count));
      for (const p of live.filter(q => count(q) === most)) notes.push(...catalogHelpers.applyEffectsUnsafe(game, p.playerId, [{ kind: 'create-token', amount: 1, name: 'Clue', typeLine: 'Token Artifact — Clue', oracleText: '{2}, Sacrifice this artifact: Draw a card.' }], bindings));
      return true;
    }
    case 'b135C-counter-no-colored': {
      const obj = (game.stack || []).find(x => x.id === bindings.eventStackId);
      if (!obj) { notes.push('That spell is no longer on the stack.'); return true; }
      if ((obj.colorsSpent || []).length) { notes.push('Colored mana was spent to cast it: it is not countered.'); return true; }
      notes.push(...applyFx([{ kind: 'counter-event-spell' }]));
      return true;
    }
    case 'b135C-artifacts-died-damage': {
      const T = game.b114Tally?.turn === Number(game.turnNumber || 0) ? game.b114Tally : {};
      const n = (T.toGraveyard || []).filter(r => r.from === 'battlefield' && /\bArtifact\b/.test(String(r.typeLine || '').split('—')[0])).length;
      notes.push(`${n} artifact${n === 1 ? ' was' : 's were'} put into graveyards from the battlefield this turn.`);
      if (n > 0) notes.push(...applyFx([{ kind: 'damage-each', amount: n, filter: 'creature', creatures: 'all', players: null, sourceName: effect.sourceName }]));
      return true;
    }
    case 'b135C-multi-damage': {
      const srcs = (me?.deck?.battlefield || []).filter(c => {
        const d = definitionFor(game, c);
        if (!isCreature(d)) return false;
        const subs = String(d?.typeLine || '').split('—')[1] || '';
        return effect.types.some(x => new RegExp(`\\b${x}\\b`, 'i').test(subs)) || (/\bchangeling\b/i.test(d?.oracleText || ''));
      });
      if (!srcs.length) { notes.push('You control no creature of that kind.'); return true; }
      for (const c of srcs) {
        const t = locateCardInGame(game, bindings[effect.bind]);
        if (!t || t.zone !== 'battlefield') break;   // already dead: the rest of the damage changes nothing
        notes.push(...applyFx([{ kind: 'damage-from-selected-creature', sourceId: c.instanceId, targetBind: effect.bind, amount: { kind: 'source-power' } }]));
      }
      return true;
    }
    default: return false;
  }
}
