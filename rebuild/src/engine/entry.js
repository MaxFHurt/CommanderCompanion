// "As this enters, …" lines (owner, 29 Dec 2026: 88 cards were counted as automatic while this line did nothing).
//
// How it runs: triggers.js holds back the "enters" event (holdForEntry), flow.js asks right after, before anything looks at the board
// (op as-enters, game/as-enters.js), and then the event goes out. What was chosen is kept on the card as card.entry until it leaves:
//   sub    [[from, to], …]  words of its rules text replaced by the choice ("of the chosen type" → "Artifact …"), so every reader of rules text agrees
//   pt     [power, toughness] its base size, with pt line `cda` when the size belongs to a rules text line ("equal to the life paid")
//   shape  { typeAdd, kw, pt } what it became (Primal Clay): part of what a copy copies
//   land   { types, set }    its land type
// Then this file applies the static lines of these cards: here (syncEntries, called by attachments.js) and in the readers named below.
import { fromChosenPlayerB205B, controllerOfSourceB205B } from './effects-b205B.js';   // b205B
import { nameBanB190B } from './effects-b190B.js';   // b190B
import { withOverlay } from './overlay.js';
import { CREATURE_TYPES } from '../data/creature-types.js';   // b197C

const strip = t => String(t || '').replace(/\s*\([^()]*\)/g, '');
const E = '^As (?!long as\\b|an additional\\b)[^.\\n]*? enters?(?: the battlefield)?(?: or is turned face up)?, ';
const TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const PLURAL = t => (t === 'Sorcery' ? 'sorceries' : `${t.toLowerCase()}s`);
// b197C: the creature type a plural word names (Elves, Werewolves, Faeries, Robots).
const subtypeOfPluralB197C = w => CREATURE_TYPES.find(t => { const l = t.toLowerCase(); return w === `${l}s` || w === `${l}es` || (l.endsWith('f') && w === `${l.slice(0, -1)}ves`) || (l.endsWith('y') && w === `${l.slice(0, -1)}ies`); }) || null;

// key → the rest of the line, after "As … enters, "
const LINES = {
  'reveal-land': /^you may (?:reveal an? ([A-Z][a-z-]+(?: or [A-Z][a-z-]+)?) card from your hand|behold an? ([A-Z][a-z]+))\. (?:If you don['’]t, this land enters tapped|This land enters tapped unless you revealed an? ([A-Z][a-z]+) card this way or you control an? \3)$/,
  anchor: /^choose (?!(?:Plains|Island|Swamp|Mountain|Forest)\b)([A-Z]\w+) or ([A-Z]\w+)$/,   // b180B: Khans or Dragons
  'card-type': /^(look at an opponent['’]s hand, then )?choose (?:(?:a card type(?: other than (creature(?: or land)?))?)|((?:artifact|enchantment|creature|instant|sorcery|planeswalker)(?:, (?:or )?(?:artifact|enchantment|creature|instant|sorcery|planeswalker))+))$/,
  'basic-type': /^choose a basic land type(\. Then you may pay (\d+) life\. If you don['’]t, it enters tapped)?$/,
  'two-basics': /^choose two basic land types$/,
  'land-type': /^choose a land type$/,
  'creature-list': /^choose ((?:[A-Z][a-z]+, )+or [A-Z][a-z]+|white Citizen, blue Camarid, black Thrull, red Goblin, or green Saproling)$/,   // b199A: Sarpadian Empires
  abilities: /^choose two abilities from among ([a-z ]+), ([a-z ]+), and ([a-z ]+)$/,
  direction: /^choose left or right$/,
  walker: /^choose a planeswalker type$/,
  number: /^choose a number$/,
  'random-number': /^choose (\d+), (\d+), or (\d+) at random$/,
  parity: /^choose odd or even$/,
  'two-colors': /^choose two colors$/,
  permanent: /^you may choose a nonland permanent$/,
  'opp-creature-type': /^an opponent chooses a creature type$/,
  'hand-name': /^look at an opponent['’]s hand, then choose any card name$/,
  'revealed-name': /^each opponent reveals their hand\. You choose the name of a nonland card revealed this way$/,
  'card-name': /^choose a (noncreature, nonland|nonbasic land) card name$/,
  'two-names': /^you and an opponent each choose a card name other than a basic land card name$/,
  'war-peace': /^each player chooses war or peace$/,
  'attach-equipment': /^choose a creature you control it could be attached to\. If you do, it enters attached to that creature$/,
  'copy-target': /^choose a creature$/,
  'counters-any': /^remove all counters from any number of artifacts, creatures, and enchantments\. .+? enters with X \+1\/\+1 counters on it, where X is twice the number of counters removed this way$/,
  'counters-all': /^remove all counters from all permanents\. This creature enters with a \+1\/\+1 counter on it for each counter removed this way$/,
  mimeoplasm: /^you may exile two creature cards from graveyards\. If you do, it enters as a copy of one of those cards with a number of additional \+1\/\+1 counters on it equal to the power of the other card$/,
  'discard-keywords': /^discard any number of creature cards\. It enters with a flying counter on it if a card discarded this way has flying\. The same is true for ([a-z ,]+)$/,
  'mill-kicked': /^(?:mill (\w+) cards for each time it was kicked|if it was kicked, mill (\w+) cards)$/,
  process: /^you may put two cards your opponents own from exile into their owners['’] graveyards\. If you do, this creature enters with four \+1\/\+1 counters on it$/,
  'sacrifice-lands': /^sacrifice all lands you control$/,
  'return-one': /^you may return a nonland permanent you control to its owner['’]s hand\. If you do, this creature enters with a \+1\/\+1 counter on it$/,
  'exile-spell': /^exile an instant or sorcery card from your graveyard$/,
  'pay-life': /^pay any amount of life(\. The amount you pay can['’]t be more than the total number of white nontoken permanents your opponents control plus the total number of white cards in their graveyards)?$/,
  'exile-creatures': /^exile any number of creature cards from your graveyard$/,
  'exile-x': /^exile X creature cards from your graveyard\. If you can['’]t, put this creature into its owner['’]s graveyard instead of onto the battlefield\. For each creature card exiled this way, this creature enters with a \+2\/\+0, \+1\/\+1, or \+0\/\+2 counter on it$/,
  'sacrifice-counters': /^(?:you may )?sacrifice any number of (permanents|creatures and\/or planeswalkers)\. (?:If you do, )?.+? enters with (that|twice that) many \+1\/\+1 counters on it$/,
  'sacrifice-forests': /^sacrifice any number of untapped Forests$/,
  'sacrifice-size': /^sacrifice any number of creatures\. This creature['’]s power becomes the total power of those creatures and its toughness becomes their total toughness$/,
  'discard-hand': /^discard your hand$/,
  'copy-turn': /^you may have it become a copy of any creature on the battlefield until end of turn, except it has haste$/,
  'copy-face-up': /^you may choose another creature on the battlefield\. If you do, until this creature is turned face down, it becomes a copy of that creature, except it has "(At the beginning of your upkeep, you may turn this creature face down)\.?"$/,
  'roll-counters': /^roll X d6\. It enters with a number of \+1\/\+1 counters on it equal to the total of those results$/,
  'face-down-others': /^turn all other nontoken creatures face down$/,
  shape: /^it becomes your choice of (.+)$/,
  'roll-size': /^roll a six-sided die twice\. Its base power becomes the first result and its base toughness becomes the second result$/,
  'coin-shape': /^flip a coin\. If the coin comes up heads, this creature enters as a (\d+)\/(\d+) creature with ([a-z]+)\. If it comes up tails, this creature enters as a (\d+)\/(\d+) creature with ([a-z]+)$/,
  'reveal-counter': /^you may reveal an? ([A-Z][a-z]+) card from your hand\. If you do or if you control an? \1, this creature enters with a \+1\/\+1 counter on it$/,
  'reveal-counters': /^you may reveal any number of other artifact cards from your hand\. This creature enters with a \+1\/\+1 counter on it for each card revealed this way$/,
  'count-others': /^put X \+1\/\+1 counters on it, where X is the number of other creatures you control$/
};
const HISTORIC = /^As a historic permanent you control enters, it becomes a 7\/7 Dinosaur creature in addition to its other types$/;
const HEAD = new RegExp(E);

/** The choice or action an "As this enters, …" line asks for: { key, m, line, up }, or null when this file does not carry it out. */
export function readEntryLine(line) {
  const s = strip(line).trim().replace(/\.(["”]?)$/, '$1'), h = s.match(HEAD);
  if (!h || HISTORIC.test(s)) return null;
  const rest = s.slice(h[0].length);
  for (const key of Object.keys(LINES)) {
    const m = rest.match(LINES[key]) || (key === 'copy-face-up' && `${rest}`.match(LINES[key]));
    if (m) return { key, m, line: s, up: /or is turned face up, $/.test(h[0]) };
  }
  return null;
}
export const isEntryLine = line => HISTORIC.test(strip(line).trim().replace(/\.$/, '')) || !!readEntryLine(line);
export const entryLines = def => (/(?:^|\n)As /.test(String(def?.oracleText || '')) ? String(def.oracleText).split('\n').map(readEntryLine).filter(Boolean) : []);

// ---------------------------------------------------------------------------------------------
// The event waits for the choice

const onField = (game, id) => { for (const p of game.players || []) { const card = (p.deck?.battlefield || []).find(c => c.instanceId === id); if (card) return { card, player: p }; } return null; };
/** A permanent's definition now, with the face it shows and every change. */
export function nowDef(game, card) {
  const base = game?.cardDefinitions?.[card?.definitionId], f = Number.isInteger(card?.activeFaceIndex) ? base?.cardFaces?.[card.activeFaceIndex] : null;
  return withOverlay(card, f ? { ...base, ...f, definitionId: base.definitionId } : base) || null;
}
const field = game => (game?.players || []).filter(p => !p.eliminated).flatMap(p => (p.deck?.battlefield || []).map(card => ({ card, player: p })));

/** triggers.js queueTriggers: true = the event waits for a choice (flow.js settle asks, then sends it). */
export function holdForEntry(game, event) {
  const enters = event?.type === 'enters-battlefield', up = event?.type === 'turned-face-up';
  if ((!enters && !up) || !event.sourceId) return false;
  const hit = onField(game, event.sourceId);
  if (!hit) return false;
  const { card, player } = hit;
  if (!event.entryDone) {
    if (enters) { delete card.entry; othersChange(game, card, player); }
    if (enters && /(?:^|\n)As [^.\n]*? enters(?: the battlefield)?, note your life total\./i.test(String(nowDef(game, card)?.oracleText || ''))) card.b182Cnoted = Number(player.life);   // b182C: Sigarda's Splendor
    if (event.resolutionId) card.enteredWith = event.resolutionId;
  }
  const next = entryLines(nowDef(game, card)).find(l => (enters || l.up) && !(event.entryDone || []).includes(l.line));
  if (!next) return false;
  game.pendingEntries = [...(game.pendingEntries || []), { cardId: card.instanceId, playerId: card.controllerId || player.playerId, line: next.line, event: { ...event } }];
  return true;
}
/** What other permanents do to one that enters: Ashling's Prerogative (tapped), Displaced Dinosaurs (a 7/7 Dinosaur). */
function othersChange(game, card, player) {
  const def = nowDef(game, card), type = String(def?.typeLine || '');
  for (const { card: src, player: q } of field(game)) {
    if (src.instanceId === card.instanceId && !/historic permanent you control enters/.test(String(def?.oracleText || ''))) continue;
    const text = String(nowDef(game, src)?.oracleText || '');
    const p = text.match(/(?:^|\n)Each creature without (odd|even) mana value enters tapped/);
    if (p && /\bCreature\b/.test(type) && parityOf(def) !== p[1]) card.tapped = true;
    // The rule of the card says it changes too as it enters itself when it is historic (it is not, unless something made it an artifact or legendary).
    if (text.split('\n').some(l => HISTORIC.test(strip(l).trim().replace(/\.$/, ''))) && q.playerId === (card.controllerId || player.playerId) && /\b(?:Artifact|Legendary|Saga)\b/.test(type))
      card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: ['Creature'], subtypes: ['Dinosaur'], power: 7, toughness: 7, keywords: [], colors: null, source: 'Displaced Dinosaurs' }];
  }
}
export const manaValueOf = def => Number(def?.manaValue ?? def?.cmc ?? 0) || 0;
const parityOf = def => (Math.floor(manaValueOf(def)) % 2 ? 'odd' : 'even');

// ---------------------------------------------------------------------------------------------
// The words of the text the choice stands for

/** Text replacements for a choice. `o` = { type, basic, basics, landType, creature, abilities, walker, number, parity, colors, names } */
export function entryWords(o) {
  if (o.type) return [['Spells you cast of the chosen type', `${o.type} spells you cast`], ['spells of the chosen type', `${o.type.toLowerCase()} spells`], ['Spells of the chosen type', `${o.type} spells`], ['the chosen card type', PLURAL(o.type)]];
  if (o.basic) return [['Lands you control are the chosen type', `Lands you control are ${o.basic === 'Plains' ? 'Plains' : `${o.basic}s`}`], ['Enchanted land is the chosen type', `Enchanted land is ${o.basic === 'Island' ? 'an' : 'a'} ${o.basic}`]];
  if (o.basics) return [['Basic lands of the first chosen type are the second chosen type', `Basic lands of type ${o.basics[0]} are ${o.basics[1]}`]];
  if (o.landType) return [['has landwalk of the chosen type', `has ${o.landType.toLowerCase()}walk`], ['Each land of the chosen type has phasing', `Each ${o.landType} has phasing`]];
  if (o.creature) return [['a spell of the chosen type or activate an ability of a source of the chosen type', `${/^[AEIOU]/.test(o.creature) ? 'an' : 'a'} ${o.creature} spell or activate an ability of ${/^[AEIOU]/.test(o.creature) ? 'an' : 'a'} ${o.creature}`]];
  if (o.abilities) return [['each of the chosen abilities', o.abilities.join(' and ')]];
  if (o.walker) return [['Planeswalkers you control of the chosen type', `${o.walker} planeswalkers you control`], ['a planeswalker you control of the chosen type', `a ${o.walker} planeswalker you control`]];
  if (o.number !== undefined) return [['mana value equal to the chosen number', `mana value equal to ${o.number}`], ['each mana value other than the chosen number', `each mana value other than ${o.number}`]];
  if (o.parity) return [['mana value of the chosen quality', `${o.parity} mana value`], ['each mana value of the chosen quality', `each ${o.parity} mana value`]].reverse();
  if (o.colors) return [['each of the chosen colors it is', `each of ${o.colors.map(c => Object.keys(COLOR).find(k => COLOR[k] === c)).join(' and ')} it is`]];
  if (o.names) { const n = o.names.map(x => `"${x}"`).join(' or '); return [['with the chosen names', `named ${n}`], ['with the chosen name', `named ${n}`]]; }
  return [];
}

/** overlay.js withOverlay: the definition with what was chosen as it entered. */
export function applyEntry(def, e) {
  if (!def || !e) return def;
  const out = { ...def };
  if (e.sub?.length) out.oracleText = String(out.oracleText || '').split('\n').map(l => (/^As .+? enters?\b/.test(l) ? l : e.sub.reduce((s, [a, b]) => s.split(a).join(b), l))).join('\n');
  if (e.pt && (!e.cda || String(out.oracleText || '').includes(e.cda))) { out.power = String(e.pt[0]); out.toughness = String(e.pt[1]); }
  if (e.shape) {
    out.power = String(e.shape.pt[0]); out.toughness = String(e.shape.pt[1]);
    if (e.shape.kw?.length) out.keywords = [...new Set([...(out.keywords || []).filter(k => !/^(?:flying|defender|vigilance|haste)$/i.test(k)), ...e.shape.kw])];
    if (e.shape.kw?.length) out.oracleText = [String(out.oracleText || ''), e.shape.kw.join(', ')].filter(Boolean).join('\n');
    if (e.shape.typeAdd) { const [l, r = ''] = String(out.typeLine || '').split(/\s+—\s+/); if (!new RegExp(`\\b${e.shape.typeAdd}\\b`).test(r)) out.typeLine = `${l} — ${`${r} ${e.shape.typeAdd}`.trim()}`; }
  }
  return out;
}
/** The part of the choices a copy copies: what it became, not what it chose (707.2). */
export const copiedEntry = e => (e?.shape ? { shape: e.shape } : null);

/** What was chosen, for the label on the card (view.js). */
export function entryLabel(e, nameOf = x => x) {
  if (!e) return null;
  if (e.names?.length) return e.names.join(', ');
  if (e.direction) return e.direction === 'left' ? 'Left' : 'Right';
  if (e.sides) return Object.entries(e.sides).map(([p, s]) => `${nameOf(p) || 'Player'}: ${s}`).join(', ');
  if (e.copy) return e.copy.name;
  return e.label || null;
}

// ---------------------------------------------------------------------------------------------
// Static lines

const LAND_WORDS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Desert', 'Gate', 'Lair', 'Locus', 'Mine', 'Power-Plant', 'Sphere', 'Tower', "Urza's", 'Cave', 'Town', 'Planet'];
export const LAND_TYPES = LAND_WORDS;
const nameIs = (def, names) => names.some(n => [def?.name, def?.combinedName, ...(String(def?.name || '').split(' // '))].some(x => String(x || '').toLowerCase() === n.toLowerCase()));
const quoted = s => [...String(s || '').matchAll(/"([^"]+)"/g)].map(m => m[1]);
/** Printed text with the older one-name choice (card.chosenCardName: Pithing Needle, Meddling Mage …) filled in too. */
const lines = (game, card) => { const t = String(nowDef(game, card)?.oracleText || ''); return (card.chosenCardName ? t.split('\n').map(l => (/^As /.test(l) ? l : l.replace(/with the chosen name\b/g, `named "${card.chosenCardName}"`))).join('\n') : t).split('\n').map(l => strip(l).trim()); };
/** The activated abilities in a text: [cost, effect, whole line]. */
const isActivated = l => !/^(?:When|Whenever|At)\b/.test(l) && /^[^"“]*?:\s/.test(l) || /^(?:Equip|Cycling|Reconfigure|Level up|Crew|Fortify|Outlast|Adapt|Monstrosity)\b/.test(l);

/** attachments.js syncAttachments: the lines of these cards that change other permanents. Everything pushed here is cleared by the next sync. */
export function syncEntries(game, fieldMap) {
  const all = [...fieldMap.values()];
  for (const { card } of all) if (card.entryCopyBy && !all.some(({ card: a }) => a.instanceId === card.entryCopyBy && a.attachedTo === card.instanceId && a.entry?.copy)) { delete card.copyDef; delete card.entryCopyBy; }
  const push = (card, e) => { (card.temporaryEffects = card.temporaryEffects || []).push({ ...e, source: 'attachment' }); };
  const kw = (card, k) => push(card, { kind: 'keyword', keyword: k, enabled: true });
  const pt = (card, p, t) => push(card, { kind: 'pt', power: p, toughness: t });
  const type = c => String(nowDef(game, c)?.typeLine || '');
  for (const { card: src, player } of all) {
    const text = String(nowDef(game, { ...src, grantedText: [] })?.oracleText || '');
    if (!src.entry && !/ mana value has haste|You and creatures you control have protection|Humans you control get/.test(text)) continue;
    const mine = all.filter(x => x.player.playerId === player.playerId);
    for (const raw of text.split('\n')) {
      const l = strip(raw).trim();
      let m;
      if ((m = l.match(/^Each creature with (odd|even) mana value has haste/))) { for (const { card } of all) if (/\bCreature\b/.test(type(card)) && parityOf(nowDef(game, card)) === m[1]) kw(card, 'Haste'); }
      else if ((m = l.match(/^You and creatures you control have protection from ([a-z]+)\.?$/)) && m[1] !== 'the') { for (const { card } of mine) if (/\bCreature\b/.test(type(card)) && card !== src) kw(card, `Protection from ${m[1]}`); }
      else if ((m = l.match(/^([A-Z][A-Za-z'’-]+) planeswalkers you control have hexproof/))) { for (const { card } of mine) if (/\bPlaneswalker\b/.test(type(card)) && new RegExp(`\\b${m[1]}\\b`).test(type(card).split('—')[1] || '')) kw(card, 'Hexproof'); }
      else if ((m = l.match(/^Basic lands of type (\w+) are (\w+)/))) { for (const { card } of all) { const t = type(card); if (/\bBasic\b/.test(t) && new RegExp(`\\b${m[1]}\\b`).test(t)) push(card, { kind: 'land-type', types: [m[2]], set: true }); } }
      else if ((m = l.match(/^Each ([A-Z][A-Za-z'’-]+) has phasing/))) { for (const { card } of all) if (/\bLand\b/.test(type(card)) && new RegExp(`(?<![\\w-])${m[1]}(?![\\w-])`).test(type(card).split('—')[1] || '')) card.grantedText = [...(card.grantedText || []), 'Phasing']; }
      else if (/^Lands your opponents control named "/.test(l)) { const n = quoted(l.split(' lose ')[0]); for (const { card, player: q } of all) if (q.playerId !== player.playerId && /\bLand\b/.test(type(card)) && nameIs(nowDef(game, card), n)) push(card, { kind: 'land-type', entry: true, types: [], set: true, text: '{T}: Add one mana of any color.' }); }
      else if ((m = l.match(/^Creatures controlled by players who chose (war|peace) get \+(\d)\/\+(\d)/))) { for (const { card, player: q } of all) if (src.entry?.sides?.[q.playerId] === m[1] && /\bCreature\b/.test(type(card))) pt(card, Number(m[2]), Number(m[3])); }
      else if ((m = l.match(/^Humans you control have ([a-z ]+) and ([a-z ]+)\.?$/)) && src.entry?.abilities) { for (const { card } of mine) if (/\bCreature\b/.test(type(card)) && /\bHuman\b/.test(type(card))) for (const k of [m[1], m[2]]) kw(card, k[0].toUpperCase() + k.slice(1)); }
      else if (/^As long as you control four or more Humans, Humans you control get \+2\/\+2/.test(l)) { const h = mine.filter(({ card }) => /\bHuman\b/.test(type(card))); if (h.length >= 4) for (const { card } of h) if (/\bCreature\b/.test(type(card))) pt(card, 2, 2); }
      else if ((m = l.match(/^Enchanted creature has ([a-z'-]+)walk\.?$/)) && src.attachedTo) { const h = fieldMap.get(src.attachedTo); if (h) kw(h.card, `${m[1][0].toUpperCase()}${m[1].slice(1)}walk`); }
      else if (/^Enchanted creature is a copy of the chosen creature/.test(l) && src.entry?.copy) { const h = fieldMap.get(src.attachedTo); if (h && h.card.entryCopyBy !== src.instanceId) { h.card.copyDef = { ...src.entry.copy, definitionId: h.card.definitionId }; h.card.entryCopyBy = src.instanceId; } }
      else if (/^This creature has all activated abilities of the chosen permanent/.test(l) && src.entry?.permanentId) {
        const h = fieldMap.get(src.entry.permanentId);
        if (!h) continue;
        const d = nowDef(game, h.card), own = new RegExp(`(?<![\\w'’-])(?:${[d?.name, String(d?.name || '').split(',')[0]].filter(Boolean).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w-])`, 'g');
        // "Mana as though it were mana of any color": a coloured symbol in the cost is paid with any mana.
        const any = c => c.replace(/\{[WUBRG](?:\/[WUBRG])?\}/g, '{1}');
        for (const a of String(d?.oracleText || '').split('\n').map(x => strip(x).trim())) {
          if (!isActivated(a) || /^[+−–-]?\d+:|^\[?[+−–-]?[\dX]+\]?:/.test(a) || /^[A-Z][a-z]+ (?:\{|\d)/.test(a)) continue;
          const i = a.indexOf(':');
          src.grantedText = [...(src.grantedText || []), `${any(a.slice(0, i))}${a.slice(i)}`.replace(own, 'this creature').replace(/\bthis (?:artifact|enchantment|land|planeswalker)\b/g, 'this creature')];
        }
      }
    }
  }
}

/** A spell or land that can't be played now, with the reason (casting.js castOptions, `kind` "cast" or "land"). */
export function cantPlayEntry(game, player, def, kind = 'cast') {
  { const why = nameBanB190B(game, def, player, kind); if (why) return why; }   // b190B: Conjurer's Ban
  const type = String(def?.typeLine || '');
  for (const { card, player: q } of field(game)) {
    if (!card.entry && !card.chosenCardName) continue;
    const by = nowDef(game, card)?.name || 'A permanent';
    for (const l of lines(game, card)) {
      let m;
      if (kind === 'cast' && (m = l.match(/^Players can['’]t cast (\w+) spells/)) && new RegExp(`\\b${m[1]}\\b`, 'i').test(type.split('—')[0])) return `${by}: players can't cast ${m[1]} spells.`;
      if (kind === 'cast' && (m = l.match(/^Noncreature spells with mana value equal to (\d+) can['’]t be cast/)) && !/\bCreature\b/.test(type) && manaValueOf(def) === Number(m[1])) return `${by}: noncreature spells with mana value ${m[1]} can't be cast.`;
      if ((m = l.match(/^Your opponents can['’]t cast spells named (.+)/)) && kind === 'cast' && q.playerId !== player.playerId && nameIs(def, quoted(m[1]))) return `${by}: ${def.name} can't be cast.`;
      if ((m = l.match(/^Spells named (".+") can['’]t be cast( and lands named .+ can['’]t be played)?/)) && (kind === 'cast' || m[2]) && nameIs(def, quoted(m[1]))) return `${by}: ${def.name} can't be ${kind === 'cast' ? 'cast' : 'played'}.`;
    }
  }
  return null;
}
/** casting.js costChanges: what one line of a permanent changes ([amount, handled]), or null when it is not one of these lines. */
export function costEntry(player, def, owner, line) {
  let m;
  const l = strip(line).trim();
  if ((m = l.match(/^Spells your opponents cast (?:named (".+")|with the chosen name) cost \{(\d+)\} more to cast/))) return m[1] && owner.playerId !== player.playerId && nameIs(def, quoted(m[1])) ? Number(m[2]) : 0;
  if ((m = l.match(/^Spells (?:named (".+")|with the chosen name) you cast cost \{(\d+)\} less to cast/))) return m[1] && owner.playerId === player.playerId && nameIs(def, quoted(m[1])) ? -Number(m[2]) : 0;
  if ((m = l.match(/^Each spell you cast costs \{(\d+)\} less to cast for each of (?:(white|blue|black|red|green) and (white|blue|black|red|green)|the chosen colors) it is/))) return m[2] && owner.playerId === player.playerId ? -Number(m[1]) * [m[2], m[3]].filter(c => (def?.colors || []).includes(COLOR[c])).length : 0;
  if (/of the chosen type cost|cast of the chosen type cost/.test(l)) return 0;   // nothing was chosen
  return null;
}
/** legal.js activationBlock: "Activated abilities of sources with the chosen name can't be activated unless they're mana abilities." and of the chosen permanent. */
export function cantActivateEntry(game, card, ability) {
  const def = nowDef(game, card);
  for (const { card: src } of field(game)) {
    if (!src.entry && !src.chosenCardName) continue;
    for (const l of lines(game, src)) {
      const by = nowDef(game, src)?.name || 'A permanent';
      if (src.entry?.permanentId === card?.instanceId && /^Activated abilities of the chosen permanent can['’]t be activated/.test(l)) return `${by}: its activated abilities can't be activated.`;
      const m = l.match(/^Activated abilities of sources named (".+") can['’]t be activated( unless they['’]re mana abilities)?/);
      if (m && !(m[2] && ability?.manaAbility) && nameIs(def, quoted(m[1]))) return `${by}: activated abilities of ${def?.name} can't be activated.`;
    }
  }
  return null;
}
/** rules.js activationIncrease: "Activated abilities of sources with the chosen name cost {2} more to activate unless they're mana abilities." */
export function activationMoreEntry(game, sourceDef, ability) {
  if (!game || ability?.manaAbility) return 0;
  let n = 0;
  for (const { card: src } of field(game)) {
    if (!src.entry?.names) continue;
    for (const l of lines(game, src)) { const m = l.match(/^Activated abilities of sources named (".+") cost \{(\d+)\} more to activate/); if (m && nameIs(sourceDef, quoted(m[1]))) n += Number(m[2]); }
  }
  return n;
}
/** transactions.js: does the mana ability of a source still work? (Scheming Fence stops those too.) */
export const manaStoppedEntry = (game, card) => !!card && field(game).some(({ card: src }) => src.entry?.permanentId === card.instanceId && /Activated abilities of the chosen permanent can['’]t be activated/.test(String(nowDef(game, src)?.oracleText || '')));

/** rules.js validateAttack: Pramikon, Sky Rampart: "Each player may attack only the nearest opponent in the chosen direction …". */
export function attackDirectionBlock(game, attackerId, defenderId) {
  const seats = game.players || [], n = seats.length, at = seats.findIndex(p => p.playerId === attackerId);
  for (const { card } of field(game)) {
    const dir = card.entry?.direction;
    if (!dir || at < 0 || !/may attack only the nearest opponent in the chosen direction/.test(String(nowDef(game, card)?.oracleText || ''))) continue;
    for (let k = 1; k < n; k++) {
      const p = seats[(at + (dir === 'left' ? k : n - k)) % n];
      if (p.eliminated) continue;
      if (p.playerId !== defenderId) return `${nowDef(game, card)?.name}: only the nearest opponent to the ${dir} (${p.displayName}) can be attacked.`;
      break;
    }
  }
  return null;
}

/** Deification: "if damage dealt to a planeswalker you control of the chosen type would result in all loyalty counters on it being removed, instead all but one …". */
export function loyaltyAfterDamage(game, card, left) {
  if (left > 0 || !(Number(card?.counters?.loyalty || 0) > 0)) return left;
  const type = String(nowDef(game, card)?.typeLine || '').split('—')[1] || '';
  for (const { card: src, player } of field(game)) {
    if (!src.entry || player.playerId !== card.controllerId) continue;
    const m = String(nowDef(game, src)?.oracleText || '').match(/As long as you control a creature, if damage dealt to a ([A-Z][A-Za-z'’-]+) planeswalker you control would result in all loyalty counters on it being removed, instead all but one/);
    if (m && new RegExp(`\\b${m[1]}\\b`).test(type) && (player.deck?.battlefield || []).some(c => /\bCreature\b/.test(String(nowDef(game, c)?.typeLine || '')))) return 1;
  }
  return left;
}

// ---------------------------------------------------------------------------------------------
// Protection (702.16): what can't target, block or damage a permanent. requirements.js checks targets; here are blocks and damage.

const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
/** The qualities a permanent has protection from right now: its own keyword lines and what it was given (not what its other abilities grant). */
export function protectionTests(game, card) {
  const def = nowDef(game, card), full = String(def?.name || '').split(',')[0], name = /\bLegendary\b/.test(String(def?.typeLine || '')) ? full.split(' ')[0] : full, out = [];
  const rows = [...String(def?.oracleText || '').split('\n').map(l => strip(l).trim()).filter(l => /protection from/i.test(l) && !/[:"“]|^(?:When|Whenever|At|As|If|Until|Choose)\b|\bgains?\b|\bas long as\b/i.test(l)
    && (/^(?:[a-z -]+, )*protection from /i.test(l) || new RegExp(`^(?:This creature|~|You and creatures you control|${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^.]*?) ha(?:s|ve) (?:[a-z -]+, )*(?:and )?protection from`, 'i').test(l))),
    ...(card?.temporaryEffects || []).filter(e => e?.kind === 'keyword' && e.enabled !== false && /^protection from /i.test(String(e.keyword || ''))).map(e => String(e.keyword))];
  for (const l of rows) for (const m of l.matchAll(/protection from ([^.\n]+?)(?=,? and protection from|\.|$)/gi)) {
    const s = m[1].trim(), mv = s.match(/^each (?:(odd|even) mana value|mana value other than (\d+))$/i);
    if (mv) { out.push(src => (src.isObject !== false) && (mv[1] ? parityOf(src) === mv[1].toLowerCase() : manaValueOf(src) !== Number(mv[2]))); continue; }
    for (const part of s.split(/, and from |, from | and from |,| and | or /i)) {
      const w = part.trim().toLowerCase().replace(/^from /, '');
      if (w === 'everything') out.push(() => true);
      else if (COLOR[w]) out.push(src => (src.colors || []).includes(COLOR[w]));
      else if (w === 'all colors' || w === 'each color') out.push(src => (src.colors || []).length > 0);
      else if (w === 'multicolored') out.push(src => (src.colors || []).length > 1);
      else if (w === 'monocolored') out.push(src => (src.colors || []).length === 1);
      else if (w === 'colorless') out.push(src => !(src.colors || []).length);
      else { const t = TYPES.find(x => PLURAL(x) === w); if (t) out.push(src => new RegExp(`\\b${t}\\b`).test(String(src.typeLine || '').split('—')[0]));
        else { const sub = subtypeOfPluralB197C(w); if (sub) out.push(src => new RegExp(`\\b${sub}\\b`).test(String(src.typeLine || '').split('—')[1] || '') || /(?:^|\n)\s*Changeling\b/i.test(String(src.oracleText || ''))); } }   // b197C: "protection from Robots / Dragons / Demons"
    }
  }
  // b206C: "Enchanted creature has protection from the chosen color." (Floating Shield, the Wards, Cho-Manno's Blessing) was never applied.
  for (const { card: aura } of field(game)) {
    if (aura.attachedTo !== card?.instanceId || !aura.chosenColor || !/(?:^|\n)Enchanted creature has protection from the chosen color\./.test(String(nowDef(game, aura)?.oracleText || ''))) continue;
    out.push(src => (src.colors || []).includes(aura.chosenColor));
  }
  return out;
}
export const protectedFromDef = (game, card, src) => !!src && (fromChosenPlayerB205B(game, card, src.controllerId || src.ownerId) /* b205B */ || protectionTests(game, card).some(f => f(src)));
/** A player with protection from a card type (Serra's Emissary). */
export function playerProtected(game, player, src) {
  if (!src || !player) return false;
  return (player.deck?.battlefield || []).some(c => { const m = c.entry && String(nowDef(game, c)?.oracleText || '').match(/(?:^|\n)You and creatures you control have protection from ([a-z]+)\./); const t = m && TYPES.find(x => PLURAL(x) === m[1]); return !!t && new RegExp(`\\b${t}\\b`).test(String(src.typeLine || '').split('—')[0]); });
}
/** Is damage from this source to this player or permanent prevented by protection? */
export function damageStopped(game, targetId, sourceId) {
  if (!sourceId || !targetId || game.unpreventableTurn === game.turnNumber) return false;
  const player = (game.players || []).find(p => p.playerId === targetId), hit = player ? null : onField(game, targetId);
  if (!player && !hit) return false;
  if (hit && hit.card.chosenPlayerId && fromChosenPlayerB205B(game, hit.card, controllerOfSourceB205B(game, sourceId))) return true;   // b205B: True-Name Nemesis
  if (player && !(player.deck?.battlefield || []).some(c => c.entry)) return false;
  const src = sourceDef(game, sourceId);
  return player ? playerProtected(game, player, src) : protectedFromDef(game, hit.card, src);
}
function sourceDef(game, id) {
  for (const p of game.players || []) for (const z of ['battlefield', 'graveyard', 'exile', 'hand', 'commandZone']) for (const c of p.deck?.[z] || []) if (c.instanceId === id) return nowDef(game, c);
  const s = (game.stack || []).find(x => x?.card?.instanceId === id || x?.id === id);
  if (s?.card) return nowDef(game, s.card);
  return game.resolvingSpellId === id ? game.resolvingSpellDef || null : null;
}

const CDA = [
  // [line, what it counts, added toughness]
  [/['’]s power is equal to the number of creature cards in your graveyard and its toughness is equal to that number plus 1\./, (game, me) => (me.deck?.graveyard || []).filter(c => /\bCreature\b/.test(String(game.cardDefinitions?.[c.definitionId]?.typeLine || ''))).length, 1],
  [/['’]s power and toughness are each equal to the greatest mana value among cards in your graveyard\./, (game, me) => Math.max(0, ...(me.deck?.graveyard || []).map(c => manaValueOf(game.cardDefinitions?.[c.definitionId]))), 0],
  [/['’]s power and toughness are each equal to the number of face-down creatures on the battlefield\./, game => field(game).filter(({ card }) => card.realDefinitionId && /\bCreature\b/.test(String(nowDef(game, card)?.typeLine || ''))).length, 0]
];
/** combat.js: sizes these cards count ("*" in the corner). A printed "1+*" already holds its 1. */
export function cdaEntry(game, card, def) {
  const text = String(def?.oracleText || '');
  if (!game || !/toughness/.test(text)) return null;
  for (const [re, count, plus] of CDA) {
    if (!re.test(text)) continue;
    const me = (onField(game, card.instanceId) || {}).player || (game.players || []).find(p => p.playerId === (card.controllerId || card.ownerId));
    if (!me) return null;
    const n = count(game, me);
    return { power: n, toughness: n + (plus && !/1/.test(String(def.toughness ?? '')) ? plus : 0) };
  }
  return null;
}

/** abilities.js: the static lines above, for the support report. */
const STATIC = [/^Spells you cast of the chosen type cost \{1\} less to cast$/, /^Spells of the chosen type cost \{1\} more to cast$/, /^Players can['’]t cast spells of the chosen type$/, /^You and creatures you control have protection from the chosen card type$/,
  /^This land is the chosen type(?: in addition to its other types)?$/, /^Mana abilities of this land cost an additional 1 life to activate$/, /^Humans you control have each of the chosen abilities$/, /^As long as you control four or more Humans, Humans you control get \+2\/\+2$/,
  /^Each player may attack only the nearest opponent in the chosen direction/, /^Planeswalkers you control of the chosen type have hexproof$/, /^As long as you control a creature, if damage dealt to a planeswalker you control of the chosen type/, /^Noncreature spells with mana value equal to the chosen number can['’]t be cast$/,
  /^Each spell you cast costs \{1\} less to cast for each of the chosen colors it is$/, /^Activated abilities of the chosen permanent can['’]t be activated$/, /^This creature has all activated abilities of the chosen permanent except for loyalty abilities/, /^Enchanted creature has landwalk of the chosen type$/,
  /^Activated abilities of sources with the chosen name (?:can['’]t be activated|cost \{2\} more to activate) unless they['’]re mana abilities$/, /^Your opponents can['’]t cast spells with the chosen name$/, /^Spells (?:your opponents cast )?with the chosen names? (?:you cast cost \{2\} less to cast|cost \{2\} more to cast|can['’]t be cast)/,
  /^Each creature with(?:out)? mana value of the chosen quality/, /has protection from each mana value (?:of the chosen quality|other than the chosen number)$/, /^Creatures controlled by players who chose (?:war|peace) get/, /^Lands you control are the chosen type in addition/, /^Each land of the chosen type has phasing$/,
  /^Lands your opponents control with the chosen name lose all land types/, /^Enchanted land is the chosen type$/, /^Basic lands of the first chosen type are the second chosen type$/, /^Enchanted creature is a copy of the chosen creature$/, /equal to the (?:life paid as it entered|exiled card's mana value|number of Forests sacrificed as it entered|total power of the exiled cards)/];
export const isEntryStatic = line => { const s = strip(line).trim().replace(/\.$/, ''); return STATIC.some(r => r.test(s)); };
