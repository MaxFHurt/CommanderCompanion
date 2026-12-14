// Phase 14 batch 15 (B): readers for single wordings the long-tail audit still left by hand. All effect kinds are named b125B-….
//   - "Untap all Forests and all green creatures." (Patron of the Orochi), "Untap all Forests." (Llanowar Druid): every player's, not only yours.
//   - "Exchange your graveyard and library." (Morality Shift), "Exchange your hand and graveyard." (Harness Infinity).
//   - "All lands you control phase out." (Taniwha): the ordinary phase-out on the lands you control now.
//   - "This creature gets +X/+0 until end of turn, where X is its toughness." (Armored Armadillo): its stat as it resolves.
//   - "Its controller creates a 1/1 green Snake creature token." (Seed the Land): the controller of the permanent the event is about.
//   - "That spell's controller loses 5 life." (Forsaken Wastes): whoever targeted it.
//   - "Each creature your opponents control blocks this turn if able." (Predatory Rampage): the creatures they control as it resolves.
//   - "Then exile that player's graveyard." after a targeted player instruction (Go Blank).
//   - "Return X cards at random from your graveyard to your hand." (Reap the Past): X as cast.
//   - "You may return a creature card from your graveyard to your hand / a land card … to the battlefield tapped": min 0, the milled cards
//     of an earlier "Mill N cards" are choices too (effects.js plusMill).
//   - "Attach target Equipment you control to this creature." (Kazuul's Toll Collector).
//   - "Remove all gold counters from all creatures." (Aurification).
import { cardMatchesFilter, setTapped, definitionFor, locateCardInGame, moveCard, resolveAmount, applyEffects, numberFromText } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { parseSetB120B } from './effects-b120B.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

export const QUICK_B125B = /^(?:untap all .+|exchange your (?:graveyard and library|hand and graveyard)|all .+ you control phase out|its controller creates |(?:that creature'?s|that permanent'?s) controller creates |that spell'?s controller loses |each creature your opponents control blocks this turn if able|return x cards at random from your graveyard to your hand|attach target equipment you control to |remove all [a-z]+ counters from all |[a-z ]*creatures[a-z0-9 ]* can'?t block this turn\.?$|[a-z ,]+ gets? [+-]\d+\/[+-]\d+(?: and gains? [a-z ,]+?)? until end of turn\.?$|(?:until (?:end of turn|your next turn), )?(?:all lands|lands|[a-z]+s) (?:you control |target player controls )?become \d|(?:other )?(?:attacking )?modified creatures|tap all lands that player controls and untap|(?:this creature|SELF) deals damage equal to its power to that player|.+ deals? \w+ damage to .+ and (?:an additional )?\w+ damage to |.+ deals? \w+ damage to each opponent and each creature your opponents control|.+ deals? \w+ damage to each blocking creature and each blocked creature|tap all creatures with toughness|target [a-z]+ becomes \w+ in addition to its other colors|sacrifice all non-|return all creatures on the battlefield and all creature cards|exile all artifacts, creatures, and lands from the battlefield|return all [a-z]+ cards from all graveyards to their)/i;

const alive = game => (game.players || []).filter(p => !p.eliminated);
const TYPES_OK = /^(?:land|creature|artifact|(?:land|creature|artifact)(?:(?:,| or|, or) (?:land|creature|artifact))+)$/i;


const DMG_KINDS = new Set(['damage-each', 'b122B-damage-each', 'damage']);
const OK_DMG_TARGET = /^(?:you|each opponent|each player|each (?:[a-z-]+ )*creature(?: (?:you control|your opponents control|you don't control))?)$/i;
/** "you and each creature you control" -> ["you", "each creature you control"] */
function splitYou(x) { const m = String(x).match(/^you and (each .+)$/i); return m ? ['you', m[1]] : [x]; }
/** Each "<subject> deals N damage to <who>." read by the ordinary readers; every part must be one plain effect with no choice. */
function readDamageParts(compile, sourceName, subject, parts) {
  const out = [];
  for (const [n, who] of parts) {
    if (!OK_DMG_TARGET.test(who.trim())) return null;
    if (/^each creature you control$/i.test(who.trim()) && numberFromText(n) != null) { out.push({ kind: 'damage-each', amount: numberFromText(n), filter: 'creature', creatures: 'you', players: null, sourceName }); continue; }
    const r = compile(`${subject} deals ${n} damage to ${who.trim()}.`, { sourceName });
    if (!r.supported || r.unsupported.length || r.requirements.length || r.effects.length !== 1 || !DMG_KINDS.has(r.effects[0].kind)) return null;
    out.push(r.effects[0]);
  }
  return out.length >= 2 ? out : null;
}

const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
/** The creatures that can't block: "creatures", "creatures with power 1 or less", "creatures without flying your opponents control", "monocolored creatures",
 *  "green creatures and white creatures". Anything else (target, that player, "other", a keyword with) is not read. */
function cantBlockSubject(text) {
  let s = String(text).trim().toLowerCase(), m;
  const out = { filter: 'creature', opponentsOf: false, mono: false };
  if ((m = s.match(/^(.+?) your opponents control$/))) { out.opponentsOf = true; s = m[1]; }
  if ((m = s.match(/^creatures without (flying|reach|haste|vigilance|trample|menace|first strike|deathtouch|lifelink)$/))) { out.filter = `creature|nokeyword:${m[1]}`; return out; }
  if ((m = s.match(/^creatures with power (\d+) or less$/)) && !out.opponentsOf) { out.filter = `creature|power<=${m[1]}`; return out; }
  if (s === 'monocolored creatures' && !out.opponentsOf) { out.mono = true; return out; }
  if (s === 'creatures') return out;
  if ((m = s.match(/^((?:white|blue|black|red|green)) creatures((?: and (?:white|blue|black|red|green) creatures)*)$/)) && !out.opponentsOf) {
    const cols = [m[1], ...[...m[2].matchAll(/(white|blue|black|red|green) creatures/g)].map(x => x[1])].map(c => COLOR_LETTER[c]);
    out.filter = `creature|anycolor:${cols.join(',')}`; return out;
  }
  return null;
}

/** CR 700.9: a creature is modified if it has a counter on it, is equipped, or is enchanted by an Aura its controller controls. */
export function isModifiedB125B(game, card) {
  if (Object.values(card.counters || {}).some(n => Number(n) > 0)) return true;
  for (const p of game.players || []) for (const x of p.deck?.battlefield || []) {
    if (x.attachedTo !== card.instanceId) continue;
    const tl = String(definitionFor(game, x)?.typeLine || '');
    if (/\bEquipment\b/.test(tl)) return true;
    if (/\bAura\b/.test(tl) && (x.controllerId || p.playerId) === (card.controllerId || null)) return true;
  }
  return false;
}

export function compileB125B(c, reqCount = 0, sourceName = 'This card', compile) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // ---- untap all <set> [and all <set>]: every player's permanents (no "you control") ----
  if ((m = t.match(/^untap all (.+)$/i))) {
    const filters = [];
    for (const part of m[1].split(/ and all /i)) {
      const set = parseSetB120B(part);
      if (!set || set.other || set.scope !== 'all') return null;
      filters.push(set.filter);
    }
    return { effects: [{ kind: 'b125B-untap-all', filters }], requirements: [] };
  }
  // ---- exchange graveyard/library, hand/graveyard ----
  if ((m = t.match(/^exchange your (graveyard and library|hand and graveyard)$/i)))
    return { effects: [{ kind: 'b125B-exchange', zones: /^graveyard/i.test(m[1]) ? ['graveyard', 'library'] : ['hand', 'graveyard'] }], requirements: [] };
  // ---- all lands you control phase out ----
  if ((m = t.match(/^all (.+?) you control phase out$/i))) {
    const set = parseSetB120B(`${m[1]} you control`);
    if (!set || set.other || set.scope !== 'you') return null;
    return { effects: [{ kind: 'b125B-phase-out-set', filter: set.filter }], requirements: [] };
  }
  // ---- "its controller creates <token>" / "that spell's controller loses N life": the event's controller / whoever targeted ----
  // (a sentence after a target ("Destroy target permanent. Its controller creates …") is read elsewhere; with a target earlier it stays by hand)
  if (reqCount === 0 && compile && (m = t.match(/^(?:its|that creature'?s|that permanent'?s) controller (creates .+)$/i))) {
    const r = compile(`That player ${m[1]}.`, { sourceName });
    if (r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 1 && r.effects[0].kind === 'create-token' && r.effects[0].forPlayerBind === 'eventPlayer')
      return { effects: [{ ...r.effects[0], forPlayerBind: 'eventController' }], requirements: [] };
    return null;
  }
  if (reqCount === 0 && compile && (m = t.match(/^that spell'?s controller (loses (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) life)$/i))) {
    const r = compile(`That player ${m[1]}.`, { sourceName });
    if (r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 1 && r.effects[0].kind === 'life' && r.effects[0].forPlayerBind === 'eventPlayer')
      return { effects: [r.effects[0]], requirements: [] };
    return null;
  }
  // ---- each creature your opponents control blocks this turn if able ----
  if (/^each creature your opponents control blocks this turn if able$/i.test(t)) return { effects: [{ kind: 'b125B-must-block-opps' }], requirements: [] };
  // ---- "<some creatures> can't block this turn" (Awe for the Guilds, Flash of Defiance, Stoneshock Giant, Hero of Oxid Ridge, Mournwillow, Barrage of Boulders) ----
  if ((m = t.match(/^(.+?) can'?t block this turn$/i))) {
    const sub = cantBlockSubject(m[1]);
    return sub ? { effects: [{ kind: 'b125B-cant-block', ...sub }], requirements: [] } : null;
  }
  // ---- "All lands (target player controls) become 2/2 creatures until end of turn." (Natural Affinity, Jolrael), "Forests you control become 2/3 creatures …" (Thelonite Druid),
  //      "Until your next turn, all lands you control become 2/2 Elemental creatures with reach, indestructible, and haste." (Sylvan Awakening): the single-land reading, for a set ----
  if (compile && (m = t.match(/^(?:until (end of turn|your next turn), )?(all lands you control|lands you control|all lands target player controls|all lands|[A-Za-z]+s you control) become (\d+\/\d+) ((?:[A-Za-z]+ )*?)creatures?((?: with [a-z, ]+?)?)(?: that are still (?:lands|[A-Za-z]+s))?(?: (until end of turn|until your next turn))?$/i))) {
    const until = (m[1] ? m[1] : m[6] ? m[6].replace(/^until /i, '') : 'end of turn').toLowerCase();
    if (m[1] && m[6]) return null;
    let scope = 'you', filter = 'land', playerBind = null;
    const subj = m[2].toLowerCase();
    if (subj === 'all lands') scope = 'all';
    else if (subj === 'all lands target player controls') scope = 'target-player';
    else if (subj !== 'all lands you control' && subj !== 'lands you control') { const set = parseSetB120B(m[2]); if (!set || set.other || set.scope !== 'you' || !/Land|Forest|Island|Swamp|Mountain|Plains/i.test(m[2])) return null; filter = set.filter; }
    const one = compile(`Each land you control becomes a ${m[3]} ${m[4]}creature${m[5]} until ${until}.`, { sourceName });
    const e = one.supported && !one.unsupported.length && !one.requirements.length && one.effects.length === 1 && one.effects[0].kind === 'animate-each' && one.effects[0];
    if (!e) return null;
    const out = { ...e, scope, filter };
    if (scope === 'target-player') { playerBind = `player${reqCount}`; out.playerBind = playerBind; }
    return { effects: [out], requirements: playerBind ? [{ kind: 'player', bind: playerBind, scope: 'player', label: 'target player' }] : [] };
  }
  // ---- "Soldier creatures get +1/+1 and gain first strike until end of turn." (Gempalm Avenger), "attacking Warriors get +1/+1 …" (Blaring Captain),
  //      "Dinosaurs you control other than this creature get +1/+1 and gain flying …" (Triceraton Commander): a set named by its types, every player's or "other than this" ----
  if ((m = t.match(/^(attacking )?([A-Za-z ,]+?)( you control)?( other than (?:this creature|SELF))? gets? ([+-]\d+)\/([+-]\d+)(?: and gains? ([a-z ,]+?))? until end of turn$/i)) && !/^(?:other|each|all|target|that|it)\b/i.test(m[2])) {
    const set = parseSetB120B(`${m[1] || ''}${m[2]}${m[3] || ''}`);
    if (!set || set.other || (set.scope === 'you' && !m[4]) || /^b120B:(?:creatures|creatures~att)$/i.test(set.filter)) return null;   // "your creatures" alone are read by the older readers
    const kws = m[7] ? m[7].split(/, and |, | and /).map(x => x.trim().toLowerCase()) : [];
    if (kws.some(k => !/^(?:flying|vigilance|menace|trample|haste|lifelink|reach|deathtouch|first strike|double strike|indestructible|hexproof|defender)$/.test(k))) return null;
    const scope = set.scope === 'you' ? 'you' : 'all', except = m[4] ? { exceptSource: true } : {};
    return { effects: [{ kind: 'pump-each', scope, filter: set.filter, power: Number(m[5]), toughness: Number(m[6]), expires: 'cleanup', ...except },
      ...kws.map(k => ({ kind: 'grant-keyword-each', scope, filter: set.filter, keyword: k, expires: 'cleanup', ...except }))], requirements: [] };
  }
  // ---- "S deals 2 damage to each attacking creature and 1 damage to you and each creature you control." (Hail Storm), "… to each nonblack creature and an additional 1 damage to each green
  //      creature" (Kaervek's Hex), "… 4 damage to each opponent and each creature your opponents control" (Sarkhan, Dragonsoul): each part is read as its own sentence ----
  if (compile && (m = t.match(/^(.+?) deals? (\w+) damage to (.+?) and (?:an additional )?(\w+) damage to (.+)$/i)) && !/\b(?:target|that|it|them|they|its|chosen)\b/i.test(t)) {
    const parts = [[m[2], m[3]], ...splitYou(m[5]).map(x => [m[4], x])];
    const fx = readDamageParts(compile, sourceName, m[1], parts);
    if (fx) return { effects: fx, requirements: [] };
  }
  if (compile && (m = t.match(/^(.+?) deals? (\w+) damage to (each opponent) and (each creature your opponents control)$/i))) {
    const fx = readDamageParts(compile, sourceName, m[1], [[m[2], m[3]], [m[2], m[4]]]);
    if (fx) return { effects: fx, requirements: [] };
  }
  // ---- Warpath: "deals 3 damage to each blocking creature and each blocked creature" ----
  if ((m = t.match(/^(.+?) deals? (\w+) damage to each blocking creature and each blocked creature$/i)) && numberFromText(m[2]) != null)
    return { effects: [{ kind: 'b125B-damage-combat', amount: numberFromText(m[2]), sourceName: m[1] }], requirements: [] };
  // ---- Thundercloud Elemental: "Tap all creatures with toughness 2 or less." ----
  if ((m = t.match(/^tap all creatures with toughness (\d+) or less$/i))) return { effects: [{ kind: 'b125B-tap-all', maxToughness: Number(m[1]) }], requirements: [] };
  // ---- Indigo Faerie: "Target permanent becomes blue in addition to its other colors until end of turn." ----
  if ((m = t.match(/^target (permanent|creature|artifact|land|enchantment) becomes (white|blue|black|red|green) in addition to its other colors until end of turn$/i))) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'animate', bind, power: null, toughness: null, addTypes: [], subtypes: [], keywords: [], colors: null, addColors: [COLOR_LETTER[m[2].toLowerCase()]], expires: 'cleanup', typeOnly: false, colorOnly: true }],
      requirements: [{ kind: 'target', bind, scope: `target ${m[1].toLowerCase()}`, label: `Target ${m[1].toLowerCase()}` }] };
  }
  // ---- Yukora: "sacrifice all non-Ogre creatures you control" ----
  if ((m = t.match(/^sacrifice all non-([A-Z][a-z]+) creatures you control$/i)) && CREATURE_TYPES.includes(m[1]))
    return { effects: [{ kind: 'zone-each', scope: 'you', filter: `creature|nonsub:${m[1]}`, to: 'graveyard', sacrifice: true }], requirements: [] };
  // ---- Soulquake / Decree of Annihilation / Infernal Caretaker: whole-board moves ----
  if (/^return all creatures on the battlefield and all creature cards in graveyards to their owners' hands$/i.test(t))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'creature', to: 'hand', destroy: false }, { kind: 'graveyard-zone-each', scope: 'all', filter: 'creature', to: 'hand' }], requirements: [] };
  if (/^exile all artifacts, creatures, and lands from the battlefield, all cards from all graveyards, and all cards from all hands$/i.test(t))
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'artifact or creature or land', to: 'exile' }, { kind: 'graveyard-zone-each', scope: 'all', filter: 'card', to: 'exile' }, { kind: 'b125B-exile-hands' }], requirements: [] };
  if ((m = t.match(/^return all ([A-Z][a-z]+) cards from all graveyards to their owners' hands$/i)) && CREATURE_TYPES.includes(m[1])) {
    const set = parseSetB120B(`${m[1]}s`);
    if (set && !set.other) return { effects: [{ kind: 'graveyard-zone-each', scope: 'all', filter: set.filter, to: 'hand' }], requirements: [] };
  }
  // ---- modified creatures (Iron Man, War Machine, Golden-Tail Trainer): counters, Equipment, or an Aura its controller controls ----
  if ((m = t.match(/^(other )?(attacking )?modified creatures( you control)? (?:gains? ([a-z ,]+?)|gets? ([+-](?:\d+|X))\/([+-](?:\d+|X))) until end of turn$/i))) {
    const scope = m[3] ? 'you' : 'all', filter = `creature${m[2] ? '|attacking' : ''}|modified`, except = m[1] ? { exceptSource: true } : {};
    if (m[4]) {
      const kws = m[4].split(/, and |, | and /).map(x => x.trim().toLowerCase());
      if (kws.some(k => !/^(?:flying|vigilance|menace|trample|haste|lifelink|reach|deathtouch|first strike|double strike|indestructible|hexproof|defender)$/.test(k))) return null;
      return { effects: kws.map(k => ({ kind: 'grant-keyword-each', scope, filter, keyword: k, expires: 'cleanup', ...except })), requirements: [] };
    }
    return { effects: [{ kind: 'pump-each', scope, filter, power: /X/i.test(m[5]) ? m[5].toUpperCase() : Number(m[5]), toughness: /X/i.test(m[6]) ? m[6].toUpperCase() : Number(m[6]), expires: 'cleanup', ...except }], requirements: [] };
  }
  // ---- Nature's Will: "tap all lands that player controls and untap all lands you control" ("that player" is the one dealt the damage) ----
  if (reqCount === 0 && /^tap all lands that player controls and untap all lands you control$/i.test(t))
    return { effects: [{ kind: 'tap-each', scope: 'target-player', filter: 'land', playerBind: 'eventPlayer' }, { kind: 'untap-each', scope: 'you', filter: 'land' }], requirements: [] };
  // ---- Gleeful Arsonist: "this creature deals damage equal to its power to that player" ----
  if (reqCount === 0 && compile && /^(?:this creature|SELF) deals damage equal to its power to that player$/i.test(t)) {
    const r = compile('This creature deals X damage to that player, where X is its power.', { sourceName });
    if (r.supported && !r.unsupported.length && !r.requirements.length && r.effects.length === 2 && r.effects[0].kind === 'set-x' && r.effects[0].amount?.kind === 'source-power') return { effects: r.effects, requirements: [] };
  }
  // ---- Reap the Past ----
  if (/^return x cards at random from your graveyard to your hand$/i.test(t)) return { effects: [{ kind: 'b125B-random-return-x', amount: 'X' }], requirements: [] };
  // ---- Attach target Equipment you control to this creature ----
  if ((m = t.match(/^attach target equipment you control to (this creature|SELF)$/i))) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'attach', equipmentBind: bind, creatureBind: 'sourceId' }], requirements: [{ kind: 'target', bind, scope: 'target equipment you control', label: 'Equipment you control' }] };
  }
  // ---- Remove all gold counters from all creatures ----
  if ((m = t.match(/^remove all ([a-z]+) counters from all (creatures|lands|permanents)$/i)))
    return { effects: [{ kind: 'b125B-remove-counters-all', counter: m[1].toLowerCase(), filter: m[2].toLowerCase().replace(/s$/, '') }], requirements: [] };
  return null;
}

/** Sentences that need the one before them: Go Blank ("Target player discards two cards. Then exile that player's graveyard."),
 *  Armored Armadillo ("This creature gets +X/+0 until end of turn, where X is its toughness."). Returns { part, consumed } or null. */
export function compileSeqB125B(clauses, i, parts = [], sourceName = 'This card') {
  const a = String(clauses[i] || '').trim().replace(/\.$/, '');
  let m;
  if (/^(?:then )?exile that player'?s graveyard$/i.test(a) && parts.length) {
    const prev = parts[parts.length - 1];
    const players = (prev.requirements || []).filter(r => r.kind === 'player' && r.scope === 'player');
    if (players.length === 1 && !(prev.unsupported || []).length && (prev.effects || []).some(e => e.bind === players[0].bind))
      return { part: { effects: [{ kind: 'b125B-exile-graveyard', playerBind: players[0].bind }], requirements: [], unsupported: [] }, consumed: 1 };
  }
  // "you may return a <type> card from your graveyard to your hand | the battlefield tapped" after "Mill N cards" (Teval, Eccentric Farmer, Experimental Overload):
  // the milled cards are choices too (effects.js plusMill). Only a plain mill (or a token made) may come before it: a surveil, manifest dread or
  // discard also puts cards into the graveyard, and the choice (made before the spell resolves) would not offer them: those stay by hand.
  if ((m = a.match(/^(?:then )?you may return an? ([a-z ,]+?) card from your graveyard to (your hand|the battlefield tapped)$/i))) {
    const toHand = /hand/i.test(m[2]), words = m[1].trim();
    const okPrev = parts.every(p => !(p.unsupported || []).length && (p.effects || []).every(e => (e.kind === 'mill' && (e.scope || 'you') === 'you' && typeof e.amount === 'number' && !e.bind) || e.kind === 'create-token' || e.kind === 'set-x' || e.kind === 'b122B-token'));
    if (okPrev && (toHand || TYPES_OK.test(words)) && /^[a-z]+(?:(?:,| or|, or) [a-z]+)*$/i.test(words)) {
      const bind = `graveMultiB125B${parts.reduce((n, p) => n + (p.requirements || []).length, 0)}`;
      return { part: { effects: [{ kind: toHand ? 'graveyard-to-hand-many' : 'graveyard-to-battlefield-many', bind, ...(toHand ? {} : { tapped: true }) }],
        requirements: [{ kind: 'graveyard-multi', bind, filter: words, max: 1, min: 0, label: `a ${words} card in your graveyard (or none)` }], unsupported: [] }, consumed: 1 };
    }
  }
  const self = String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if ((m = a.match(new RegExp(`^(?:this creature|SELF${self ? `|${self}` : ''}) gets \\+(X|0)\\/\\+(X|0) until end of turn, where X is its (power|toughness)$`, 'i'))) && !(m[1] === '0' && m[2] === '0'))
    return { part: { effects: [{ kind: 'b125B-self-stat-pump', stat: m[3].toLowerCase(), power: m[1].toUpperCase() === 'X', toughness: m[2].toUpperCase() === 'X' }], requirements: [], unsupported: [] }, consumed: 1 };
  return null;
}

/** "Mill three cards, then you may return a land card from your graveyard to your hand." is two sentences ("… cards. Then you may return …") so the second can see the first. */
export function rewriteB125B(text) {
  return String(text || '').replace(/, then (you may return an? [a-z ,]+? card from your graveyard to (?:your hand|the battlefield tapped)\.)/gi, '. Then $1');
}

export function applyB125B(game, controllerId, effect, bindings, notes, emit = () => {}) {
  switch (effect.kind) {
    case 'b125B-untap-all': {
      let n = 0;
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) if (c.tapped && effect.filters.some(f => cardMatchesFilter(game, c, f)) && setTapped(c, false)) n++;
      notes.push(`${n} permanent${n === 1 ? '' : 's'} untap.`);
      return true;
    }
    case 'b125B-exchange': {
      const p = game.players.find(x => x.playerId === controllerId);
      if (!p) return true;
      const [za, zb] = effect.zones;
      const arr = z => (z === 'hand' ? p.deck.hand : z === 'graveyard' ? p.deck.graveyard : p.deck.remainingLibrary);
      const A = arr(za).map(c => c.instanceId), B = arr(zb).map(c => c.instanceId);
      for (const id of A) moveCard(game, id, zb, { position: 'top', onEvent: emit });
      for (const id of B) moveCard(game, id, za, { position: 'top', onEvent: emit });
      notes.push(`${p.displayName} exchanges their ${za} (${A.length} cards) and ${zb} (${B.length} cards).`);
      return true;
    }
    case 'b125B-phase-out-set': {
      const ids = [];
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) if ((c.controllerId || p.playerId) === controllerId && cardMatchesFilter(game, c, effect.filter)) ids.push(c.instanceId);
      if (ids.length) notes.push(...applyEffects(game, controllerId, [{ kind: 'phase-out', bind: 'b125BIds' }], { ...bindings, b125BIds: ids }));
      else notes.push('Nothing phases out.');
      return true;
    }
    case 'b125B-self-stat-pump': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
      const d = definitionFor(game, hit.card);
      const v = Math.max(0, Number(effect.stat === 'power' ? effectivePower(hit.card, d, game) : effectiveToughness(hit.card, d, game)) || 0);
      const pw = effect.power ? v : 0, th = effect.toughness ? v : 0;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'pt', power: pw, toughness: th, expires: 'cleanup' }];
      notes.push(`${d?.name || 'It'} gets +${pw}/+${th} until end of turn.`);
      return true;
    }
    case 'b125B-must-block-opps': {
      let n = 0;
      for (const p of alive(game)) if (p.playerId !== controllerId) for (const c of p.deck?.battlefield || []) {
        if (!cardMatchesFilter(game, c, 'creature') || (c.controllerId || p.playerId) === controllerId) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'must-block-any', expires: 'cleanup' }]; n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} must block this turn if able.`);
      return true;
    }
    case 'b125B-cant-block': {
      let n = 0;
      for (const p of alive(game)) {
        if (effect.opponentsOf && p.playerId === controllerId) continue;
        for (const c of p.deck?.battlefield || []) {
          if (!cardMatchesFilter(game, c, effect.filter) || (effect.mono && (definitionFor(game, c)?.colors || []).length !== 1)) continue;
          c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-block', expires: 'cleanup' }]; n++;
        }
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} can't block this turn.`);
      return true;
    }
    case 'b125B-damage-combat': {
      const cs = game.combatState || {};
      const ids = new Set();
      for (const b of Object.values(cs.blocks || {})) for (const a of b?.assignments || []) { ids.add(a.blockerId); ids.add(a.attackerId); }
      let n = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        notes.push(...applyEffects(game, controllerId, [{ kind: 'damage', amount: effect.amount, bind: 'b125Bid', sourceName: effect.sourceName }], { ...bindings, b125Bid: id })); n++;
      }
      if (!n) notes.push('No blocking or blocked creature.');
      return true;
    }
    case 'b125B-tap-all': {
      let n = 0;
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) {
        if (!cardMatchesFilter(game, c, 'creature') || c.tapped) continue;
        if (Number(effectiveToughness(c, definitionFor(game, c), game)) <= effect.maxToughness && setTapped(c, true)) n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} tap.`);
      return true;
    }
    case 'b125B-exile-hands': {
      let n = 0;
      for (const p of alive(game)) for (const id of (p.deck?.hand || []).map(c => c.instanceId)) { moveCard(game, id, 'exile', { onEvent: emit }); n++; }
      notes.push(`${n} card${n === 1 ? '' : 's'} from hands exiled.`);
      return true;
    }
    case 'b125B-exile-graveyard': {
      const p = game.players.find(x => x.playerId === bindings[effect.playerBind]);
      if (!p) { notes.push('No player to exile a graveyard from.'); return true; }
      const ids = (p.deck.graveyard || []).map(c => c.instanceId);
      for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${ids.length} card${ids.length === 1 ? '' : 's'} from ${p.displayName}'s graveyard exiled.`);
      return true;
    }
    case 'b125B-random-return-x': {
      const p = game.players.find(x => x.playerId === controllerId);
      const n = Math.max(0, Math.floor(Number(resolveAmount(game, controllerId, 'X', bindings)) || 0));
      const pool = [...(p?.deck?.graveyard || [])].filter(c => c.instanceId !== bindings.sourceId);
      const picked = [];
      while (picked.length < n && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      for (const c of picked) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
      notes.push(picked.length ? `${picked.map(c => definitionFor(game, c)?.name || 'A card').join(', ')} return${picked.length === 1 ? 's' : ''} at random to your hand.` : 'No card in the graveyard to return.');
      return true;
    }
    case 'b125B-remove-counters-all': {
      let n = 0;
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) {
        if (!cardMatchesFilter(game, c, effect.filter) || !Number(c.counters?.[effect.counter] || 0)) continue;
        delete c.counters[effect.counter]; n++;
      }
      notes.push(`${n} permanent${n === 1 ? '' : 's'} lose${n === 1 ? 's' : ''} their ${effect.counter} counters.`);
      return true;
    }
    default: return false;
  }
}
