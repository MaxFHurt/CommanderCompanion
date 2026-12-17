// Phase 14 batch 10, agent B (rules long tail). New card wordings, all code in this file; effects.js only has the hook lines.
//
// - "Sacrifice a creature or land." / "Sacrifice a creature other than this creature." (Thalia and The Gitrog Monster, Harvester Troll,
//   Dredge, Demonic Taskmaster, Lord of the Pit): b120B-sacrifice. The player chooses (card-selection requirement, "other than this"
//   leaves the source out); with nothing legal to sacrifice it does nothing and sets __notDone so "If you do" is held back.
// - "If you can't, <effect>" straight after such a sacrifice (Lord of the Pit: "this creature deals 7 damage to you"): runs <effect> only
//   when the sacrifice did not happen (condition test b120B-notdone, read from the same __notDone flag).
// - "Target player mills twenty cards." (Jace Beleren), "all non-Zombie creatures get -1/-1 until end of turn" (Noxious Ghoul),
//   "Exile each creature you control." (Ghostway): the same effect the engine already runs for a wording it only misses by a word.
// - "Your life total becomes half your starting life total, rounded up." (The Endstone): b120B-life-half-start.
// - "Add an amount of {B} equal to the sacrificed creature's mana value." (Sacrifice): add-mana from the cost's sacrificedManaValue.
// - "Treefolk and Forests you control gain indestructible until end of turn." (Sapling Nursery): one filter of two subtypes.
import { numberFromText, locateCardInGame, definitionFor, moveCard, compileEffectText } from './effects.js';
import { cardMatchesFilter } from './effects.js';

const TYPES = ['creature', 'artifact', 'enchantment', 'land', 'planeswalker'];
const BIGNUM = { twenty: 20, thirty: 30, forty: 40, fifty: 50 };

export function compileB120B(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // "sacrifice a creature or land" / "sacrifice a creature other than this creature" (a sacrifice the player chooses; never the whole board)
  if ((m = t.match(/^sacrifice (?:a|an) (creature|artifact|enchantment|land|permanent)(?: or (creature|artifact|enchantment|land|planeswalker))?( other than (?:this|that) (?:creature|artifact|enchantment|land|permanent))?$/i)) && (m[2] || m[3]) && !(m[2] && m[3])) {
    const a = m[1].toLowerCase(), b = m[2] ? m[2].toLowerCase() : null;
    if (b && (a === 'permanent' || a === b)) return null;
    const filter = b ? `${a} or ${b}` : a;
    const bind = `cards${reqCount}`;
    return { effects: [{ kind: 'b120B-sacrifice', filter, bind, notSource: !!m[3], amount: 1 }], requirements: [{ kind: 'card-selection', bind, scope: 'you', filter, amount: 1, label: `${filter}${m[3] ? ' other than this one' : ''} to sacrifice`, ...(m[3] ? { notSource: true } : {}) }] };
  }
  // "If you can't, this creature deals 7 damage to you." Only a rest that needs no choices and is fully read.
  if ((m = t.match(/^if you can't(?: sacrifice a creature)?, (.+)$/i))) {
    const rest = compileEffectText(m[1].charAt(0).toUpperCase() + m[1].slice(1), { sourceName });
    if (!rest.supported || rest.requirements.length || !rest.effects.length || !/^(?:this creature deals \d+ damage to you|you lose \d+ life|tap this creature)$/i.test(m[1])) return null;
    return { effects: [{ kind: 'condition', test: 'b120B-notdone', skip: rest.effects.length }, ...rest.effects], requirements: [] };
  }
  // "Target player mills twenty cards."
  if ((m = t.match(/^(target player|target opponent|each player|each opponent|you) mills? (twenty|thirty|forty|fifty) cards?$/i))) {
    const r = compileEffectText(`${m[1].charAt(0).toUpperCase()}${m[1].slice(1)} mills ${BIGNUM[m[2].toLowerCase()]} cards`, { sourceName });
    return r.supported ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // "all non-Zombie creatures get -1/-1 until end of turn"
  if ((m = t.match(/^all non-([a-z]+) creatures get ([+-]\d+\/[+-]\d+) until end of turn$/i))) {
    const r = compileEffectText(`Each non-${m[1]} creature gets ${m[2]} until end of turn`, { sourceName });
    return r.supported && r.effects.length === 1 && r.effects[0].kind === 'pump-each' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // "Exile each creature you control."
  if (/^exile each creature you control$/i.test(t)) return { effects: [{ kind: 'zone-each', scope: 'you', filter: 'creature', to: 'exile', destroy: false }], requirements: [] };
  // "Your life total becomes half your starting life total, rounded up."
  if ((m = t.match(/^your life total becomes half your starting life total, rounded (up|down)$/i)))
    return { effects: [{ kind: 'b120B-life-half-start', up: m[1].toLowerCase() === 'up' }], requirements: [] };
  // "Add an amount of {B} equal to the sacrificed creature's mana value." (a sacrificed-as-cost creature)
  if ((m = t.match(/^add an amount of \{([WUBRGC])\} equal to the sacrificed (creature|permanent|artifact)'s mana value$/i)))
    return { effects: [{ kind: 'add-mana', amount: { kind: 'binding', bind: 'sacrificedManaValue' }, color: m[1].toUpperCase(), colorBind: null }], requirements: [] };
  // "that player sacrifices a non-Elf creature of their choice." (Ruthless Winnower, Anowon): the ordinary sacrifice with a "not that type" filter.
  if ((m = t.match(/^(that player|each player|each opponent|target player|target opponent) sacrifices a non-([A-Za-z]+) creature(?: of their choice)?$/i)) && /^[A-Z]/.test(m[2])) {
    const r = compileEffectText(`${m[1].charAt(0).toUpperCase()}${m[1].slice(1)} sacrifices a creature of their choice`, { sourceName });
    if (!r.supported || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many' || r.requirements.length > 2) return null;
    const filter = `creature|nonsub:${m[2]}`;
    return { effects: [{ ...r.effects[0], filter }], requirements: r.requirements.map(q => (q.kind === 'card-selection' ? { ...q, filter, label: `non-${m[2]} creature to sacrifice` } : q)) };
  }
  // "Target opponent loses X life, where X is the amount of life you gained this turn." (Midnight Snack) / "each opponent mills X cards, …" (Hope Estheim)
  if ((m = t.match(/^(target opponent|each opponent|target player) (loses X life|mills X cards), where X is the amount of life you gained this turn$/i))) {
    const r = compileEffectText(`${m[1].charAt(0).toUpperCase()}${m[1].slice(1)} ${m[2]}`, { sourceName });
    if (!r.supported || !r.effects.length || r.requirements.some(q => !(q.kind === 'number' && q.bind === 'X') && q.kind !== 'player')) return null;
    return { effects: [{ kind: 'set-x', amount: { kind: 'b116A-life-gained' } }, ...r.effects], requirements: r.requirements.filter(q => !(q.kind === 'number' && q.bind === 'X')) };
  }
  // "Treefolk and Forests you control gain indestructible until end of turn."
  if ((m = t.match(/^([A-Z][a-z]+) and ([A-Z][a-z]+)s you control gain (indestructible|hexproof|vigilance|haste|trample|lifelink|flying|reach|menace|deathtouch|first strike) until end of turn$/))) {
    if ([m[1], m[2]].some(w => TYPES.includes(w.toLowerCase()) || /^(?:Permanent|Nonland|Token)$/.test(w))) return null;
    return { effects: [{ kind: 'grant-keyword-each', scope: 'you', filter: `permanent|anysub:${m[1].replace(/s$/, '')},${m[2]}`, keyword: m[3].toLowerCase(), expires: 'cleanup' }], requirements: [] };
  }
  return null;
}

export function applySacrificeB120B(game, controllerId, effect, bindings, notes, emit) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const raw = bindings[effect.bind];
  const ids = Array.isArray(raw) ? raw : (raw?.[controllerId] || []);
  const legal = (me?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter) && !(effect.notSource && c.instanceId === bindings.sourceId));
  if (!legal.length) { bindings.__notDone = true; notes.push('There is nothing to sacrifice.'); return; }
  const pick = ids.find(id => legal.some(c => c.instanceId === id));
  if (!pick) throw new Error(`${me.displayName} must choose a permanent to sacrifice.`);
  const hit = locateCardInGame(game, pick), d = definitionFor(game, hit.card);
  bindings.__notDone = false;
  bindings.sacrificedManaValue = Number(d?.manaValue ?? d?.cmc ?? 0);
  moveCard(game, pick, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
  notes.push(`${me.displayName} sacrifices ${d?.name || 'a permanent'}.`);
}

export function conditionHoldsB120B(game, controllerId, effect, bindings) {
  if (effect.test === 'b120B-notdone') return !!bindings.__notDone;
  return undefined;
}

export function applyLifeHalfStartB120B(game, controllerId, effect, bindings, notes, emit) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (!me) return;
  const start = Number(game.rules?.startingLife || me.startingLife || 40), half = effect.up ? Math.ceil(start / 2) : Math.floor(start / 2);
  const before = Number(me.life || 0); me.life = half;
  const delta = half - before;
  if (delta) emit({ type: delta > 0 ? 'life-gained' : 'life-lost', playerId: me.playerId, amount: Math.abs(delta), sourceId: bindings.sourceId || null, controllerId });
  notes.push(`${me.displayName}'s life total becomes ${half}.`);
}

// "Put a +1/+1 counter on each creature you control. They gain vigilance until end of turn." (Ardbert, Now for Wrath, Now for Ruin!,
// Sandstorm Salvager): "they" are the permanents that just got the counter, which is the same set the first sentence's filter picks.
const KW = 'vigilance|menace|trample|haste|lifelink|flying|reach|deathtouch|first strike|indestructible|hexproof';
export function compileSeqB120B(clauses, i) {
  const a = String(clauses[i] || '').trim().replace(/\.$/, ''), b = String(clauses[i + 1] || '').trim().replace(/\.$/, '');
  let m;
  if (/^put (?:a|one) \+1\/\+1 counter on each [a-z ]+ you control$/i.test(a) && (m = b.match(new RegExp(`^they gain (${KW}) until end of turn$`, 'i')))) {
    const r = compileEffectText(`${a.charAt(0).toUpperCase()}${a.slice(1)}.`, {});
    if (!r.supported || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'counter-each' || r.effects[0].scope !== 'you') return null;
    return { consumed: 2, part: { effects: [r.effects[0], { kind: 'grant-keyword-each', scope: 'you', filter: r.effects[0].filter, keyword: m[1].toLowerCase(), expires: 'cleanup' }], requirements: [], unsupported: [] } };
  }
  return null;
}

// "It deals 1 damage to each opponent and each creature and planeswalker they control." (Goblin Chainwhirler: "it" is the creature itself)
export function compileItDamageB120B(c, sourceName) {
  const m = String(c || '').trim().replace(/\.$/, '').match(/^it deals (one|two|three|four|\d+) damage to each opponent and each creature(?: and planeswalker)? they control$/i);
  if (!m) return null;
  const r = compileEffectText(`This creature deals ${m[1]} damage to each opponent and each creature${/planeswalker/i.test(c) ? ' and planeswalker' : ''} they control`, { sourceName });
  return r.supported && r.effects.length === 2 && r.effects.every(e => e.kind === 'damage-each') ? { effects: r.effects, requirements: [] } : null;
}

// ---- descriptor filters ("b120B:<descriptor>~<rider>…"): a permanent set described the way cards say it ----
// "multicolored permanents", "Pest, Bat, Insect, Snake, and Spider", "artifacts and enchantments", "creatures with power 2 or less",
// "creatures with a counter on it", "attacking creatures with flying", "creature that's an Ape or a Monkey".
// cardMatchesFilter (effects.js) hands any filter that starts with "b120B:" to cardFitsDescB120B.
import { parseDescB113, fitsTypeLineB113 } from './effects-b113.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
// batch 10 review: a type word must be a real subtype ("Goblinoid" would match nothing and quietly misread the card).
const KNOWN_SUBS_B120B = new Set([...CREATURE_TYPES, 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Desert', 'Gate', 'Lair', 'Locus', 'Cave', 'Town', 'Sphere', 'Mine', 'Tower', 'Power-Plant', 'Equipment', 'Vehicle', 'Aura', 'Saga', 'Shrine', 'Curse', 'Cartouche', 'Food', 'Treasure', 'Clue', 'Blood', 'Map', 'Gold', 'Powerstone', 'Fortification', 'Contraption', 'Attraction', 'Class', 'Case', 'Room', 'Role', 'Background', 'Spacecraft', 'Planet', 'Incubator', 'Junk', 'Lesson', 'Adventure', 'Arcane', 'Trap', 'Omen']);
const knownDescB120B = alts => alts.every(a => [...a.subs, ...a.nonsubs].every(w => KNOWN_SUBS_B120B.has(w) || KNOWN_SUBS_B120B.has(w.replace(/e$/, '')) || KNOWN_SUBS_B120B.has(w + 'e')));

export function cardFitsDescB120B(game, card, filter) {
  const [desc, ...riders] = String(filter).slice(6).split('~');
  const d = definitionFor(game, card);
  if (!d) return false;
  const alts = parseDescB113(desc);
  if (!alts) return false;
  const colors = d.colors || d.colorIdentity || [];
  if (!fitsTypeLineB113(d.typeLine, !!card.token, alts, colors)) return false;
  return riders.every(r => {
    let m;
    if (r === 'att') return (game.combatState?.attackers || []).some(a => a.instanceId === card.instanceId);
    if (r === 'ctr') return Object.values(card.counters || {}).some(n => Number(n) > 0);
    if ((m = r.match(/^ctrk:(.+)$/))) return Number(card.counters?.[m[1]] || 0) > 0;
    if ((m = r.match(/^kw:(.+)$/))) return cardHasKeyword(card, d, m[1]);
    if ((m = r.match(/^nctrk:(.+)$/))) return !(Number(card.counters?.[m[1]] || 0) > 0);   // b132C: "without a fate counter on it"
    if ((m = r.match(/^nkw:(.+)$/))) return !cardHasKeyword(card, d, m[1]);   // b132C: "creatures without flying"
    if ((m = r.match(/^pw(<=|>=):(\d+)$/))) { const p = Number(effectivePower(card, d, game)); return m[1] === '<=' ? p <= Number(m[2]) : p >= Number(m[2]); }
    if ((m = r.match(/^tg(<=|>=):(\d+)$/))) { const p = Number(effectiveToughness(card, d, game)); return m[1] === '<=' ? p <= Number(m[2]) : p >= Number(m[2]); }   // b133A: "creatures you control with toughness 4 or greater"
    if (r === 'equipped') return (game.players || []).some(pl => (pl.deck?.battlefield || []).some(a => a.attachedTo === card.instanceId && /\bEquipment\b/.test(String(definitionFor(game, a)?.typeLine || ''))));   // b133A: "equipped creatures you control"
    if ((m = r.match(/^sub:(.+)$/))) return m[1].split(',').some(w => new RegExp(`\\b${w}s?\\b`, 'i').test(String(d.typeLine || '')) || /changeling/i.test(String(d.oracleText || '')));
    return false;
  });
}

const KEYWORDS = 'flying|vigilance|menace|trample|haste|lifelink|reach|deathtouch|first strike|indestructible|hexproof|defender';
/** "each Myr you control" / "creatures you control with power 2 or less" … → { scope, filter, other } or null (unknown words stay by hand). */
export function parseSetB120B(text) {
  let s = String(text || '').trim().replace(/^(?:each|all)\s+/i, ''), m, other = false;
  if (/^the\b/i.test(s)) return null;   // batch 10 review: "the creature you control gets +1/+1" (Tail Swipe, Joust, Outmuscle) is one chosen creature, not a set
  if ((m = s.match(/^other\s+(.+)$/i))) { other = true; s = m[1]; }
  const riders = [];
  if ((m = s.match(/^(.+?) with power (\d+) or (less|greater)(.*)$/i))) { riders.push(`pw${/less/i.test(m[3]) ? '<=' : '>='}:${m[2]}`); s = m[1] + m[4]; }
  if ((m = s.match(/^(.+?) with toughness (\d+) or (less|greater)(.*)$/i))) { riders.push(`tg${/less/i.test(m[3]) ? '<=' : '>='}:${m[2]}`); s = m[1] + m[4]; }   // b133A: Sight of the Scalelords
  if ((m = s.match(/^equipped (.+)$/i))) { riders.push('equipped'); s = m[1]; }   // b133A: Resistance Reunited
  if ((m = s.match(/^(.+?) with a ([+-]\d+\/[+-]\d+) counter on it(.*)$/i))) { riders.push(`ctrk:${m[2]}`); s = m[1] + m[3]; }
  else if ((m = s.match(/^(.+?) with an? ([a-z]+) counters? on (?:it|them)(.*)$/i)) && !/^(?:one|more)$/i.test(m[2])) { riders.push(`ctrk:${m[2].toLowerCase()}`); s = m[1] + m[3]; }   // b124B: "with a prey counter on it" (Tetzimoc, Eye of Doom)
  else if ((m = s.match(/^(.+?) with (?:a|an|one or more) counters? on (?:it|them)(.*)$/i))) { riders.push('ctr'); s = m[1] + m[2]; }
  if ((m = s.match(/^(.+?) without an? ([a-z]+) counters? on (?:it|them)(.*)$/i)) && !/^(?:one|more)$/i.test(m[2])) { riders.push(`nctrk:${m[2].toLowerCase()}`); s = m[1] + m[3]; }   // b132C: Oblivion Stone
  if ((m = s.match(new RegExp(`^(.+?) without (${KEYWORDS})(.*)$`, 'i')))) { riders.push(`nkw:${m[2].toLowerCase()}`); s = m[1] + m[3]; }   // b132C
  if ((m = s.match(new RegExp(`^(.+?) with (${KEYWORDS})(.*)$`, 'i')))) { riders.push(`kw:${m[2].toLowerCase()}`); s = m[1] + m[3]; }
  if ((m = s.match(/^(.+?) that(?:'s| is) (?:an? )?([A-Z][a-z]+)(?: or (?:an? )?([A-Z][a-z]+))?(.*)$/))) { riders.push(`sub:${[m[2], m[3]].filter(Boolean).join(',')}`); s = m[1] + m[4]; }
  let scope = 'all';
  if ((m = s.match(/^(.+?) (?:you control|you own)$/i))) { scope = 'you'; s = m[1]; }
  else if ((m = s.match(/^(.+?) (?:your opponents control|an opponent controls|your opponents own)$/i))) { scope = 'opponents'; s = m[1]; }
  if ((m = s.match(/^attacking (.+)$/i))) { riders.push('att'); s = m[1]; }
  s = s.replace(/,? and /g, ', ').replace(/\s+/g, ' ').trim();
  if (!s || /\b(?:target|that|it|them|this|chosen|their|its)\b/i.test(s) || !parseDescB113(s) || !knownDescB120B(parseDescB113(s))) return null;
  return { scope, other, filter: `b120B:${[s, ...riders].join('~')}` };
}

export function compileSetVerbB120B(c, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m, set;
  const withSet = (text, fn) => { const x = parseSetB120B(text); return x ? fn(x) : null; };
  // untap each Myr you control
  if ((m = t.match(/^untap (?:each|all) (.+)$/i))) return withSet(m[1], x => x.scope === 'you' && !x.other ? { effects: [{ kind: 'untap-each', scope: 'you', filter: x.filter }], requirements: [] } : null);
  // destroy all artifacts and enchantments your opponents control / exile all multicolored permanents / destroy all permanents other than this creature
  if ((m = t.match(/^(destroy|exile) all (.+?)(?: other than (?:this [a-z]+|SELF))?$/i))) {
    const notSource = /other than (?:this [a-z]+|SELF)$/i.test(t);
    return withSet(m[2], x => x.other ? null : { effects: [{ kind: 'zone-each', scope: x.scope === 'you' ? 'you' : x.scope === 'opponents' ? 'opponents' : 'all', filter: x.filter, to: /^destroy/i.test(m[1]) ? 'graveyard' : 'exile', destroy: /^destroy/i.test(m[1]), ...(notSource ? { notSource: true } : {}) }], requirements: [] });
  }
  // put a +1/+1 counter on each Pest, Bat, … you control
  if ((m = t.match(/^put (a|one|two|three|\d+) (\+1\/\+1|-1\/-1) counters? on each (.+)$/i))) {
    const n = numberFromText(m[1].replace(/^(?:a|one)$/i, '1'));
    return n == null ? null : withSet(m[3], x => x.scope === 'you' ? { effects: [{ kind: 'counter-each', scope: 'you', filter: x.filter, counter: m[2], amount: n, ...(x.other ? { other: true } : {}) }], requirements: [] } : null);
  }
  // <set> gain K[, K and K] until end of turn / <set> get +N/+N until end of turn
  if ((m = t.match(new RegExp(`^(.+?) (gains?|gets?) (.+?) until end of turn$`, 'i')))) {
    const what = m[3], fx = [];
    const gain = what.match(new RegExp(`^((?:${KEYWORDS})(?:(?:, | and |, and )(?:${KEYWORDS}))*)$`, 'i'));
    const pump = what.match(/^([+-]\d+)\/([+-]\d+)$/);
    if (/^gains?$/i.test(m[2]) && !gain) return null;
    if (/^gets?$/i.test(m[2]) && !pump) return null;
    return withSet(m[1], x => {
      if (x.scope !== 'you') return null;
      if (pump) fx.push({ kind: 'pump-each', scope: 'you', filter: x.filter, power: Number(pump[1]), toughness: Number(pump[2]), expires: 'cleanup', ...(x.other ? { exceptSource: true } : {}) });
      else for (const k of gain[1].split(/, and |, | and /)) fx.push({ kind: 'grant-keyword-each', scope: 'you', filter: x.filter, keyword: k.toLowerCase(), expires: 'cleanup', ...(x.other ? { exceptSource: true } : {}) });
      return { effects: fx, requirements: [] };
    });
  }
  return null;
}
