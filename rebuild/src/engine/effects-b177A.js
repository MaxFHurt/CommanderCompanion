// Phase 14 batch 67 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Grim Captain's Call: "Return a Pirate card from your graveyard to your hand, then do the same for Vampire, Dinosaur, and Merfolk." (four separate picks)
//  - Put Away: "Counter target spell. You may shuffle up to one target card from your graveyard into your library."
//  - Dathon and Picard at El-Adrel (Shaka mode): "Each opponent sacrifices a nontoken artifact or enchantment of their choice."
//  - Brawl: "Until end of turn, all creatures gain "{T}: This creature deals damage equal to its power to target creature."" (every creature, any player's)
//  - Inspired Idea: "Draw three cards. Your maximum hand size is reduced by three for the rest of the game." (flow.js cleanup reads p.maxHandReduceB177A)
//  - Whiteout: "All creatures lose flying until end of turn." + its own "Sacrifice a snow land: Return this card from your graveyard to your hand." (separate graveyard ability)
//  - Obscura Ascendancy: "Whenever you cast a spell, if its mana value is equal to 1 plus the number of soul counters on this enchantment, put a soul counter on this enchantment, then create a 2/2 white Spirit creature token with flying."
//  - Metamorphose: "Put target permanent an opponent controls on top of its owner's library. That opponent may put an artifact, creature, enchantment, or land card from their hand onto the battlefield."
//    (the controller of the target is asked, privately, before it resolves; only that opponent)
//  - Phantasmal Form: "Until end of turn, up to two target creatures each have base power and toughness 3/3, gain flying, and become blue Illusions in addition to their other colors and types." (+ Draw a card.)
//  - Tsabo's Assassin: "Destroy target creature if it shares a color with the most common color among all permanents or a color tied for most common. A creature destroyed this way can't be regenerated."
//  - Magnanimous Magistrate: "if its mana value was 1 or greater, you may remove that many reprieve counters from this creature. If you do, return that card to the battlefield under its owner's control."
//  - Alexander, Ship's Fool: "Each player reveals the top card of their library, then draws a card. Alexander deals X damage to a random opponent, where X is the greatest mana value among cards revealed this way."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|spell|card|permanent|planeswalker|artifact|enchantment)|test card)$/i.test(name) || name === full || name === short); };
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB177A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Grim Captain's Call: one separate pick per creature type; each type is a real subtype ----
  if ((m = s.match(/^return an? ([A-Z][a-z]+) card from your graveyard to your hand, then do the same for ([A-Z][a-z]+(?:, [A-Z][a-z]+)*,? and [A-Z][a-z]+)$/i))) {
    const types = [m[1], ...m[2].split(/,? and |, /)].map(x => x[0].toUpperCase() + x.slice(1).toLowerCase());
    if (types.some(x => !CREATURE_TYPES.includes(x))) return null;
    if (types.length < 2 || new Set(types).size !== types.length) return null;
    const effects = [], requirements = [];
    for (let i = 0; i < types.length; i++) {
      const r = c(`Return a ${types[i]} card from your graveyard to your hand.`);
      if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'graveyard-to-hand-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-multi' || r.requirements[0].filter !== types[i]) return null;
      const bind = `graveMultiB177A${i}`;
      effects.push({ ...r.effects[0], bind }); requirements.push({ ...r.requirements[0], bind });
    }
    return done(effects, requirements);
  }

  // ---- Put Away: the counter, then an optional shuffle ("up to one" target card is already optional) ----
  if ((m = s.match(/^(counter target spell)\. you may (shuffle up to one target card from your graveyard into your library)$/i))) {
    const a = c(m[1] + '.'), b = c(m[2].replace(/^./, x => x.toUpperCase()) + '.');
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'counter-spell' || b.effects.length !== 1 || b.effects[0].kind !== 'b171C-shuffle-in' || a.requirements.length !== 1 || b.requirements.length !== 1 || b.requirements[0].kind !== 'graveyard-multi' || b.requirements[0].max !== 1) return null;
    return done([...a.effects, ...b.effects], [...a.requirements, ...b.requirements]);
  }

  // ---- Shaka: each opponent sacrifices a nontoken artifact or enchantment (their choice; the filter keeps the "nontoken") ----
  if ((m = s.match(/^each opponent sacrifices a nontoken (artifact|enchantment|creature|land) or (artifact|enchantment|creature|land)(?: of their choice)?$/i)) && m[1].toLowerCase() !== m[2].toLowerCase()) {
    const r = c(`Each opponent sacrifices an ${m[1].toLowerCase()} or ${m[2].toLowerCase()}.`);
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.scope !== 'each-opponent' || r.requirements.length !== 1 || q.kind !== 'card-selection') return null;
    const filter = `${m[1].toLowerCase()} or ${m[2].toLowerCase()}|nontoken`;
    if (e.filter !== `${m[1].toLowerCase()} or ${m[2].toLowerCase()}` || q.filter !== e.filter) return null;
    return done([{ ...e, filter }], [{ ...q, filter, label: `Choose a nontoken ${m[1].toLowerCase()} or ${m[2].toLowerCase()} to sacrifice` }]);
  }

  // ---- Brawl: every creature on the battlefield as this resolves gains the quoted damage ability (the text keeps "equal to its power": it is read when the creature activates it) ----
  if ((m = s.match(/^until end of turn, all creatures gain "(\{T\}: This creature deals damage equal to its power to target creature)\.?"$/i))) {
    const a = c(`Creatures you control gain "${m[1]}." until end of turn.`);
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'grant-text-each' || e.filter !== 'creature' || a.requirements.length || (e.texts || []).length !== 1) return null;
    return done([{ ...e, kind: 'b164C-grant-text-all' }]);
  }

  // ---- Inspired Idea (the cleave wording drops the bracketed sentence before it gets here) ----
  if ((m = s.match(/^draw (a|one|two|three|four|five) cards?\. your maximum hand size is reduced by (a|one|two|three|four|five|six|seven) for the rest of the game$/i))) {
    const d = c(`Draw ${m[1]} ${/^(a|one)$/i.test(m[1]) ? 'card' : 'cards'}.`);
    const n = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 }[m[2].toLowerCase()];
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.requirements.length) return null;
    return done([...d.effects, { kind: 'b177A-reduce-hand', amount: n }]);
  }

  // ---- Whiteout: the spell's own text stops before the graveyard ability, which is read as a separate ability ----
  if ((m = s.match(/^(all creatures lose flying until end of turn)\. sacrifice an? snow land: return this card from your graveyard to your hand$/i))) {
    const r = c(m[1] + '.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword-each' || r.requirements.length) return null;
    return r;
  }

  // ---- Metamorphose: the target's controller (an opponent) may then put one card of the listed types from their hand onto the battlefield ----
  if ((m = s.match(/^(put target permanent an opponent controls on top of its owner's library)\. that opponent may put an? (artifact, creature, enchantment, or land) card from their hand onto the battlefield$/i))) {
    const r = c(m[1] + '.');
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'to-library' || e.position !== 'top' || r.requirements.length !== 1 || q.kind !== 'target' || q.bind !== e.bind) return null;
    const types = ['artifact', 'creature', 'enchantment', 'land'];
    return done([...r.effects, { kind: 'b177A-opp-put', bind: 'oppPutB177A', types }], [...r.requirements, { kind: 'b177A-opp-put', bind: 'oppPutB177A', targetBind: q.bind, types }]);
  }

  // ---- Phantasmal Form: up to two targets each get base 3/3, flying and "blue Illusion" in addition; the optional "Draw a card." line may follow ----
  if ((m = s.match(/^until end of turn, up to two target creatures each have base power and toughness (\d+)\/(\d+), gain flying, and become (white|blue|black|red|green) ([A-Z][a-z]+)s in addition to their other colors and types(?:\. (draw a card))?$/i))) {
    const t = c('Up to two target creatures each gain flying until end of turn.');
    const e = t?.effects?.[0], q = t?.requirements?.[0];
    const COL = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
    if (!ok(t) || t.effects.length !== 1 || e.kind !== 'b101-each-bound' || e.effects.length !== 1 || e.effects[0].kind !== 'grant-keyword' || t.requirements.length !== 1 || q.kind !== 'multi-target' || q.max !== 2 || q.min !== 0 || !CREATURE_TYPES.includes(m[4])) return null;
    const animate = { kind: 'animate', bind: '__each', power: m[1], toughness: m[2], addTypes: [], subtypes: [m[4]], keywords: [], colors: null, addColors: [COL[m[3].toLowerCase()]], expires: 'cleanup' };
    const effects = [{ ...e, effects: [animate, ...e.effects] }], requirements = [...t.requirements];
    if (m[5]) { const d = c('Draw a card.'); if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw') return null; effects.push(...d.effects); }
    return done(effects, requirements);
  }

  // ---- Tsabo's Assassin: colours are counted over every permanent (a multicolored permanent counts once for each of its colors); checked as it resolves ----
  if (/^destroy target creature if it shares a color with the most common color among all permanents or a color tied for most common\. a creature destroyed this way can'?t be regenerated$/i.test(s)) {
    const r = c('Destroy target creature. It can\'t be regenerated.');
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'destroy' || !e.noRegen || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'b177A-common-color-destroy', bind: e.bind, destroy: r.effects }], r.requirements);
  }

  // ---- Magnanimous Magistrate: the creature that died (now a card in its owner's graveyard) comes back if enough counters can be removed ----
  if ((m = s.match(/^(?:whenever another nontoken creature you control dies, )?if its mana value was (\d+) or greater, you may remove that many ([a-z]+) counters from (this creature|this permanent)\. if you do, return that card to the battlefield under its owner's control$/i))) {
    return done([{ kind: 'condition', test: 'chosen', bind: 'reprieveB177A', skip: 1 }, { kind: 'b177A-reprieve', counter: m[2].toLowerCase(), min: Number(m[1]) }],
      [{ kind: 'yes-no', bind: 'reprieveB177A', label: `Remove that many ${m[2].toLowerCase()} counters from this creature to return the creature card to the battlefield?` }]);
  }

  // ---- Alexander, Ship's Fool: every library's top card is revealed (greatest mana value kept), then each player draws; one random living opponent takes X ----
  if ((m = s.match(/^each player reveals the top card of their library, then draws a card\. (.+?) deals x damage to a random opponent, where x is the greatest mana value among cards revealed this way$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b177A-reveal-draw-damage', sourceName }]);

  // ---- Obscura Ascendancy: the mana value of the spell just cast is compared with 1 + the soul counters now on this enchantment ----
  if ((m = s.match(/^(?:whenever you cast a spell, )?if its mana value is equal to 1 plus the number of ([a-z]+) counters on (this enchantment|this permanent), put an? \1 counter on \2, then (create an? [^,.]+? creature token(?: with flying)?)$/i))) {
    const t = c(m[3] + '.');
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token' || t.requirements.length) return null;
    return done([{ kind: 'b177A-ascendancy', counter: m[1].toLowerCase(), token: t.effects }]);
  }
  return null;
}

/** Applies the b177A-* effects. */
export function applyB177A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b177A-')) return false;

  if (k === 'b177A-reduce-hand') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    if (!me) return true;
    me.maxHandReduceB177A = Math.max(0, Number(me.maxHandReduceB177A || 0)) + Math.max(0, Number(effect.amount) || 0);
    notes.push(`${me.displayName}'s maximum hand size is reduced by ${effect.amount} for the rest of the game.`);
    return true;
  }

  if (k === 'b177A-opp-put') {
    const picks = bindings[effect.bind] || {};
    for (const q of game.players || []) {
      const id = picks[q.playerId];
      if (!id || q.playerId === controllerId) continue;
      const c = (q.deck?.hand || []).find(x => x.instanceId === id);
      if (!c || !handFitsB177A(game, c, effect.types)) { notes.push(`${q.displayName} puts nothing onto the battlefield.`); continue; }
      moveCard(game, id, 'battlefield', { controllerId: q.playerId, onEvent: emit });
      notes.push(`${q.displayName} puts ${definitionFor(game, c)?.name || 'a card'} onto the battlefield.`);
    }
    return true;
  }

  if (k === 'b177A-common-color-destroy') {
    const hit = locateCardInGame(game, [].concat(bindings[effect.bind] || [])[0]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
    const LETTERS = ['W', 'U', 'B', 'R', 'G'], tally = Object.fromEntries(LETTERS.map(l => [l, 0]));
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) for (const col of new Set(definitionFor(game, c)?.colors || [])) if (col in tally) tally[col]++;
    const best = Math.max(...Object.values(tally));
    const mine = new Set(definitionFor(game, hit.card)?.colors || []);
    const shares = best > 0 && LETTERS.some(l => tally[l] === best && mine.has(l));
    notes.push(`Colors among permanents: ${LETTERS.map(l => `${l} ${tally[l]}`).join(', ')}.`);
    if (!shares) { notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} does not share a color with the most common color, so it is not destroyed.`); return true; }
    run(effect.destroy);
    return true;
  }

  if (k === 'b177A-reprieve') {
    const src = locateCardInGame(game, bindings.sourceId), dead = locateCardInGame(game, bindings.eventCard);
    if (!src || src.zone !== 'battlefield' || !dead || dead.zone !== 'graveyard') { notes.push('There is nothing to return.'); bindings.__notDone = true; return true; }
    const mv = Number(definitionFor(game, dead.card)?.manaValue ?? definitionFor(game, dead.card)?.cmc ?? 0);
    const have = Number(src.card.counters?.[effect.counter] || 0);
    if (mv < effect.min || have < mv) { notes.push(`Not enough ${effect.counter} counters to remove ${mv}.`); bindings.__notDone = true; return true; }
    src.card.counters = { ...(src.card.counters || {}), [effect.counter]: have - mv };
    if (src.card.counters[effect.counter] === 0) delete src.card.counters[effect.counter];
    notes.push(`${mv} ${effect.counter} counter${mv === 1 ? '' : 's'} removed from ${definitionFor(game, src.card)?.name || 'the permanent'}.`);
    moveCard(game, dead.card.instanceId, 'battlefield', { controllerId: dead.player?.playerId || dead.card.ownerId, onEvent: emit });
    bindings.__notDone = false;
    return true;
  }

  if (k === 'b177A-reveal-draw-damage') {
    const all = (game.players || []).filter(p => !p.eliminated);
    const at = Math.max(0, all.findIndex(p => p.playerId === controllerId)), order = [...all.slice(at), ...all.slice(0, at)];
    let best = 0;
    for (const p of order) {
      const top = (p.deck?.remainingLibrary || [])[0];
      if (!top) { notes.push(`${p.displayName} has no card to reveal.`); continue; }
      const d = definitionFor(game, top), mv = Number(d?.manaValue ?? d?.cmc ?? 0);
      notes.push(`${p.displayName} reveals ${d?.name || 'a card'} (mana value ${mv}).`);
      best = Math.max(best, mv);
    }
    run([{ kind: 'draw', scope: 'each-player', amount: 1 }]);
    const opps = all.filter(p => p.playerId !== controllerId);
    if (!opps.length) { notes.push('There is no opponent.'); return true; }
    const pick = opps[Math.floor(Math.random() * opps.length)];
    notes.push(`${pick.displayName} is chosen at random.`);
    bindings.b177ARandom = pick.playerId;
    if (best > 0) run([{ kind: 'damage', amount: best, bind: 'b177ARandom', sourceName: effect.sourceName }]);
    return true;
  }

  if (k === 'b177A-ascendancy') {
    const src = locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield') { notes.push('Nothing happens.'); return true; }
    const have = Number(src.card.counters?.[effect.counter] || 0);
    if (Number(bindings.eventManaValue) !== have + 1) { notes.push(`The spell's mana value is not ${have + 1}.`); return true; }
    src.card.counters = { ...(src.card.counters || {}), [effect.counter]: have + 1 };
    notes.push(`${definitionFor(game, src.card)?.name || 'The permanent'} gets a ${effect.counter} counter.`);
    run(effect.token);
    return true;
  }
  return false;
}

// ---- Obscura Ascendancy's static: "As long as there are five or more soul counters on this enchantment, Spirits you control get +3/+3." ----
const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const LEAD_ANTHEM = /^As long as there (?:are|is) (\w+) or more ([a-z]+) counters? on this (?:enchantment|artifact|creature|permanent), ([A-Z][a-z]+)s you control get ([+-]\d+)\/([+-]\d+)\.?$/;
export function isLeadAnthemB177A(line) {
  const m = String(line || '').replace(/\([^()]*\)/g, '').trim().match(LEAD_ANTHEM);
  return !!(m && NUM_WORDS[m[1].toLowerCase()] && CREATURE_TYPES.includes(m[3]) && !/ve$/.test(m[3]));
}
/** combat.js continuousPtBonus: the bonus this card gets from such lines on permanents its controller controls. */
export function leadAnthemB177A(game, card) {
  const out = { power: 0, toughness: 0 };
  const d = game && card ? definitionFor(game, card) : null;
  if (!d || !/\bCreature\b/.test(String(d.typeLine || '').split('\u2014')[0])) return out;
  const subs = String(d.typeLine || '').split('\u2014')[1] || '', changeling = /\bChangeling\b/.test(String(d.oracleText || '')) || (d.keywords || []).some(k => /^changeling$/i.test(k));
  for (const p of game.players || []) for (const source of p.deck?.battlefield || []) {
    if (source.controllerId !== card.controllerId) continue;
    const text = String(definitionFor(game, source)?.oracleText || '');
    if (!/^As long as there (?:are|is) /m.test(text)) continue;
    for (const l of text.split('\n')) {
      const m = l.replace(/\([^()]*\)/g, '').trim().match(LEAD_ANTHEM);
      if (!m || !isLeadAnthemB177A(l)) continue;
      if (Number(source.counters?.[m[2]] || 0) < NUM_WORDS[m[1].toLowerCase()]) continue;
      if (changeling || new RegExp(`\\b${m[3]}\\b`).test(subs)) { out.power += Number(m[4]); out.toughness += Number(m[5]); }
    }
  }
  return out;
}

const handFitsB177A = (game, c, types) => { const tl = String(definitionFor(game, c)?.typeLine || '').toLowerCase(); return types.some(w => new RegExp(`\\b${w}\\b`).test(tl)); };

/** effects-catalog.js: questions asked before the effect resolves. Metamorphose asks only the opponent who controls the target (they answer privately). */
export function gatherB177A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b177A-opp-put') return false;
  const name = ctx?.sourceName || 'the spell', picks = {};
  const tid = [].concat(bindings[req.targetBind] || [])[0];
  const hit = tid ? locateCardInGame(game, tid) : null;
  const q = hit && hit.zone === 'battlefield' ? (game.players || []).find(x => x.playerId === (hit.card.controllerId || hit.player?.playerId)) : null;
  if (q && q.playerId !== ctx?.player?.playerId) {
    const rows = (q.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId && handFitsB177A(game, c, req.types));
    if (rows.length) {
      const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', private: true, title: `${name} \u2014 ${q.displayName}`,
        prompt: `${q.displayName}: you may put an ${req.types.slice(0, -1).join(', ')}, or ${req.types.slice(-1)[0]} card from your hand onto the battlefield.`,
        options: rows.map(c => util.cardOption(game, c, q, 'In your hand')), allowNone: true, noneLabel: 'None' }));
      if (rows.some(c => c.instanceId === pick)) picks[q.playerId] = pick;
    }
  }
  bindings[req.bind] = picks;
  return true;
}
