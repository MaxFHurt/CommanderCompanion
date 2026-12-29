// "As this enters, …" (owner, 29 Dec 2026: "Fix all 88"): each of the 88 cards that skipped that line, put onto the battlefield or played in the
// real game, its choice answered, and what follows from the choice checked.   node tests/node/b312.mjs
import { readFileSync } from 'node:fs';
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(312);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { parseActivatedAbilities, validateBlock, validateAttack } from '../../src/engine/rules.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { applyEffects } from '../../src/engine/effects.js';
import { defOf } from '../../src/game/helpers.js';
import { playCheck, abilityRows } from '../../src/game/legal.js';
import { costChanges } from '../../src/game/casting.js';
import { canTarget, canTargetPlayer } from '../../src/game/requirements.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

const CARDS = JSON.parse(readFileSync(new URL('../fixtures/as-enters-cards.json', import.meta.url), 'utf8'));
const seen88 = new Set();
let uid = 0;
/** A plain card for the test: "Name | type | cost | mv | colors | p/t | text" */
const plain = (name, type, o = {}) => ({ name, combinedName: name, typeLine: type, oracleText: o.text || '', manaCost: o.cost || '', manaValue: o.mv ?? 0, colors: o.colors || [], colorIdentity: [], keywords: o.kw || [], power: o.pt?.[0], toughness: o.pt?.[1], loyalty: o.loyalty, cardFaces: [], layout: 'normal', legalities: {}, hydrationStatus: 'complete' });
const BEAR = plain('Test Bear', 'Creature — Bear', { mv: 2, cost: '{1}{G}', colors: ['G'], pt: ['2', '2'] });
function put(t, i, what, zone = 'battlefield') {
  const d = typeof what === 'string' ? (seen88.add(what), scryfallToDefinition(CARDS.find(c => c.name === what))) : what, id = `b312-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const p = t.P(i), c = p.deck.remainingLibrary.shift();
  Object.assign(c, { definitionId: id, zone, controllerId: p.playerId, ownerId: p.playerId, enteredTurn: 0, controlSinceTurn: 0, counters: d.loyalty ? { loyalty: Number(d.loyalty) } : {}, temporaryEffects: [] });
  p.deck[zone].push(c);
  return c;
}
function setup(n = 3) {
  const t = newGame(Array(n).fill('simic')); t.keepAll(); t.autoPass = false;
  for (const p of t.game.players) { p.deck.hand.splice(0).forEach(c => { c.zone = 'graveyard'; }); for (const k of p.commanders) t.game.cardDefinitions[k.cardId] = { ...t.game.cardDefinitions[k.cardId], colorIdentity: ['W', 'U', 'B', 'R', 'G'] }; }
  return t;
}
/** Answers every question; `a` maps a part of the key to an answer (or a function of the decision). Returns the questions asked. */
function settle(t, a = {}) {
  const asked = [];
  for (let n = 0; n < 60; n++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.kind === 'text' ? (d.suggestions?.[0] || 'Elf') : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  return asked;
}
const mana = (t, i) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(i).playerId, color: c, delta: 9, amount: 9 }); };
/** Puts a card onto the battlefield from the hand (no cost): the same event as any other way in. */
function enter(t, i, name, a) { const c = put(t, i, name, 'hand'); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); c.asked = settle(t, a); return c; }
function cast(t, i, name, a) { const c = put(t, i, name, 'hand'); mana(t, i); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (!r.ok) throw new Error(`${name}: ${r.error}`); c.asked = settle(t, a); return c; }
const D = (t, c) => defOf(t.game, c), pt = (t, c) => `${effectivePower(c, D(t, c), t.game)}/${effectiveToughness(c, D(t, c), t.game)}`, kw = (t, c, k) => cardHasKeyword(c, D(t, c), k, t.game);
const where = (t, c) => t.game.players.flatMap(p => Object.entries(p.deck).filter(([, z]) => Array.isArray(z) && z.some(x => x.instanceId === c.instanceId)).map(([z]) => z))[0];
const delta = (t, i, d) => costChanges(t.game, t.P(i), d, null).delta;
const canPlay = (t, i, c) => playCheck(t.game, t.P(i), c);
const manaOf = (t, i, c) => [...(c.manaCapacityOptions || [])].sort().join('');
const spell = (type, o = {}) => plain(`Test ${type}`, type, { mv: 2, cost: '{2}', ...o });
const run = (name, fn) => { try { fn(); } catch (e) { check(`${name} runs`, false, String(e.stack).split('\n').slice(0, 3).join(' | ')); } };

section('reveal lands');
const REVEAL = CARDS.filter(c => /Land/.test(c.type_line) && /you may (?:reveal|behold)/.test(c.oracle_text));
check('22 reveal lands', REVEAL.length === 22, String(REVEAL.length));
for (const card of REVEAL) run(card.name, () => {
  const n = card.name, word = card.oracle_text.match(/(?:reveal an?|behold an?) ([A-Z][a-z]+)/)[1], land = /^(?:Plains|Island|Swamp|Mountain|Forest)$/.test(word);
  const shown = plain('Shown Card', land ? `Basic Land — ${word}` : word === 'Jace' ? 'Legendary Planeswalker — Jace' : `Creature — ${word}`, { pt: land ? undefined : ['1', '1'] });
  let t = setup(), c = cast(t, 0, n);
  check(`${n}: nothing to reveal, tapped`, c.tapped === true && !c.asked.some(d => d.key.includes('reveal')));
  t = setup(); let s = put(t, 0, shown, 'hand'); c = cast(t, 0, n, { 'as-enters:reveal': s.instanceId });
  check(`${n}: revealed, untapped`, c.tapped === false && c.asked.some(d => d.key.includes('as-enters:reveal')) && where(t, s) === 'hand', JSON.stringify(c.asked.map(d => d.key)));
  t = setup(); put(t, 0, shown, 'hand'); c = cast(t, 0, n, { 'as-enters:reveal': null });
  check(`${n}: not revealed, tapped`, c.tapped === true);
  if (/you control a|behold/.test(card.oracle_text)) { t = setup(); put(t, 0, shown); c = cast(t, 0, n); check(`${n}: one on the battlefield is enough`, c.tapped === false); }
});

section('chosen card types');
run('Cloud Key', () => { const t = setup(), c = enter(t, 0, 'Cloud Key', { type: 'Artifact' }); check('Cloud Key: artifacts {1} less', delta(t, 0, spell('Artifact')) === -1 && delta(t, 0, spell('Instant')) === 0 && delta(t, 1, spell('Artifact')) === 0, D(t, c).oracleText); check('Cloud Key offers five types', c.asked[0].options.length === 5); });
run('Stenn', () => { const t = setup(), c = enter(t, 0, 'Stenn, Paranoid Partisan', { type: 'Instant' }); check('Stenn: instants {1} less, not creature or land', delta(t, 0, spell('Instant')) === -1 && !c.asked[0].options.some(o => /Creature|Land/.test(o.id))); });
run('Serra', () => {
  const t = setup(), c = enter(t, 0, "Serra's Emissary", { type: 'Creature' }), mine = put(t, 0, BEAR), theirs = put(t, 1, BEAR); settle(t);
  check('Emissary: a creature can’t block or damage your creatures', !validateBlock({ blocker: theirs, definition: D(t, theirs), attackerDefinition: D(t, mine), attacker: mine, game: t.game }).legal && !validateBlock({ blocker: theirs, definition: D(t, theirs), attackerDefinition: D(t, c), attacker: c, game: t.game }).legal);
  check('Emissary: you can’t be targeted by creatures, can by instants', !canTargetPlayer(t.game, t.P(0), t.P(1), D(t, theirs)) && canTargetPlayer(t.game, t.P(0), t.P(1), spell('Instant')));
  const life = t.P(0).life; applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: 3, bind: 'x' }], { x: t.P(0).playerId, sourceId: theirs.instanceId });
  check('Emissary: no damage to you from a creature', t.P(0).life === life, `${life} ${t.P(0).life}`);
});
run('Archon', () => { const t = setup(); enter(t, 0, "Archon of Valor's Reach", { type: 'Sorcery' }); mana(t, 0); mana(t, 1); check('Archon: nobody casts sorceries', !canPlay(t, 0, put(t, 0, spell('Sorcery'), 'hand')).legal && canPlay(t, 0, put(t, 0, spell('Artifact'), 'hand')).legal); });
run('Arachne', () => { const t = setup(); put(t, 1, spell('Instant'), 'hand'); const c = enter(t, 0, 'Arachne, Psionic Weaver', { who: t.P(1).playerId, type: 'Instant' }); check('Arachne: shows the hand, instants {1} more for everyone', c.asked.some(d => /Test Instant/.test(d.prompt)) && delta(t, 1, spell('Instant')) === 1 && delta(t, 0, spell('Instant')) === 1); });

section('chosen land types');
run('Passage', () => {
  let t = setup(), c = cast(t, 0, 'Multiversal Passage', { basic: 'Swamp', life: 'pay' });
  check('Multiversal Passage: a Swamp, 2 life, untapped', /Swamp/.test(D(t, c).typeLine) && t.P(0).life === 38 && !c.tapped && manaOf(t, 0, c) === 'B', `${D(t, c).typeLine} ${t.P(0).life} ${c.tapped} ${manaOf(t, 0, c)}`);
  t = setup(); c = cast(t, 0, 'Multiversal Passage', { basic: 'Island', life: 'no' }); check('Multiversal Passage: no life, tapped', c.tapped && t.P(0).life === 40 && manaOf(t, 0, c) === 'U');
});
run('Thran Portal', () => { const t = setup(), c = cast(t, 0, 'Thran Portal', { basic: 'Forest' }); check('Thran Portal: a Forest Gate, its mana costs 1 life', /Gate/.test(D(t, c).typeLine) && /Forest/.test(D(t, c).typeLine) && parseActivatedAbilities(D(t, c)).some(a => a.manaAbility && a.lifeCost === 1), D(t, c).oracleText); });
run('Realmwright', () => { const t = setup(), l = put(t, 0, plain('Old Forest', 'Basic Land — Forest', { text: '({T}: Add {G}.)' })); enter(t, 0, 'Realmwright', { basic: 'Plains' }); check('Realmwright: your lands are also Plains', /Forest/.test(D(t, l).typeLine) && /Plains/.test(D(t, l).typeLine), D(t, l).typeLine); });
for (const n of ['Phantasmal Terrain', 'Convincing Mirage']) run(n, () => { const t = setup(), l = put(t, 1, plain('Old Forest', 'Basic Land — Forest', { text: '({T}: Add {G}.)' })); const c = cast(t, 0, n, { attach: l.instanceId, enchant: l.instanceId, basic: 'Island', aura: l.instanceId }); check(`${n}: the land is an Island`, c.attachedTo && /— Island$/.test(D(t, l).typeLine), `${c.attachedTo} ${l.instanceId} ${D(t, l).typeLine} ${JSON.stringify(c.asked.map(d => d.key))}`); });
run('Illusionary', () => { const t = setup(), l = put(t, 1, plain('Forest', 'Basic Land — Forest', { text: '({T}: Add {G}.)' })), o = put(t, 1, plain('Dual', 'Land — Forest')); enter(t, 0, 'Illusionary Terrain', { first: 'Forest', second: 'Mountain' }); check('Illusionary Terrain: basic Forests are Mountains', /— Mountain$/.test(D(t, l).typeLine) && /Forest/.test(D(t, o).typeLine)); });
run('Shimmer', () => { const t = setup(), l = put(t, 1, plain('Forest', 'Basic Land — Forest')); enter(t, 0, 'Shimmer', { 'land-type': 'Forest' }); check('Shimmer: Forests have phasing', /Phasing/.test(D(t, l).oracleText)); });
run('Cloak', () => { const t = setup(), h = put(t, 0, BEAR), b = put(t, 1, BEAR); put(t, 1, plain('Desert', 'Land — Desert')); const c = cast(t, 0, "Traveler's Cloak", { attach: h.instanceId, enchant: h.instanceId, aura: h.instanceId, 'land-type': 'Desert' }); check('Traveler’s Cloak: desertwalk', !validateBlock({ blocker: b, definition: D(t, b), attackerDefinition: D(t, h), attacker: h, game: t.game }).legal, `${c.attachedTo} ${JSON.stringify(h.temporaryEffects)}`); });
run('Alpine', () => { const t = setup(), l = put(t, 1, plain('Cabal Coffers', 'Land', { text: '{2}, {T}: Add {B} for each Swamp you control.' })), m = put(t, 0, plain('Cabal Coffers', 'Land', { text: '{2}, {T}: Add {B} for each Swamp you control.' })); enter(t, 0, 'Alpine Moon', { name: 'Cabal Coffers' }); check('Alpine Moon: theirs makes one mana of any color, yours is untouched', D(t, l).oracleText === '{T}: Add one mana of any color.' && /Swamp/.test(D(t, m).oracleText), D(t, l).oracleText); });

section('creature types, abilities, directions, numbers');
run('Eclipsed', () => { const t = setup(), c = cast(t, 0, 'Eclipsed Realms', { creature: 'Elf' }); check('Eclipsed Realms: mana for Elf spells', /Spend this mana only to cast an Elf spell or activate an ability of an Elf/.test(D(t, c).oracleText), D(t, c).oracleText); });
run('Greymond', () => { const t = setup(), h = put(t, 0, plain('Human', 'Creature — Human', { pt: ['1', '1'] })), b = put(t, 0, BEAR), c = enter(t, 0, "Greymond, Avacyn's Stalwart", { abilities: ['vigilance', 'lifelink'] }); check('Greymond: Humans have both abilities', kw(t, h, 'Vigilance') && kw(t, h, 'Lifelink') && !kw(t, h, 'First strike') && !kw(t, b, 'Vigilance') && kw(t, c, 'Lifelink')); check('Greymond: no bonus yet', pt(t, h) === '1/1'); put(t, 0, plain('Human B', 'Creature — Human', { pt: ['1', '1'] })); put(t, 0, plain('Human C', 'Creature — Human', { pt: ['1', '1'] })); settle(t); check('Greymond: four Humans get +2/+2', pt(t, h) === '3/3' && pt(t, b) === '2/2', pt(t, h)); });
run('Pramikon', () => { const t = setup(4), a = put(t, 0, BEAR); enter(t, 0, 'Pramikon, Sky Rampart', { direction: 'left' }); t.game.phase = 'declare-attackers'; const ok = k => validateAttack({ game: t.game, attackerId: t.P(0).playerId, defenderId: t.P(k).playerId, instance: a, definition: D(t, a) }).legal; check('Pramikon: only the next player', ok(1) && !ok(2) && !ok(3), `${ok(1)} ${ok(2)} ${ok(3)}`); });
run('Deification', () => { const t = setup(), w = put(t, 0, plain('Jace Test', 'Legendary Planeswalker — Jace', { loyalty: '4' })); enter(t, 0, 'Deification', { walker: 'Jace' }); check('Deification: Jace has hexproof', !canTarget(t.game, w, t.P(1), spell('Instant')) && canTarget(t.game, w, t.P(0), spell('Instant'))); put(t, 0, BEAR); const src = put(t, 1, BEAR); applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: 9, bind: 'x' }], { x: w.instanceId, sourceId: src.instanceId }); check('Deification: one loyalty counter stays', w.counters.loyalty === 1, String(w.counters.loyalty)); });
run('Prelate', () => { const t = setup(); enter(t, 0, 'Sanctum Prelate', { number: 2 }); mana(t, 0); check('Sanctum Prelate: noncreature spells with mana value 2', !canPlay(t, 0, put(t, 0, spell('Artifact'), 'hand')).legal && canPlay(t, 0, put(t, 0, BEAR, 'hand')).legal && canPlay(t, 0, put(t, 0, spell('Artifact', { mv: 3 }), 'hand')).legal); });
run('Haktos', () => { const t = setup(), c = enter(t, 0, 'Haktos the Unscarred'), n = Number(c.entry.label); check('Haktos: 2, 3 or 4 at random, protection from the others', [2, 3, 4].includes(n) && canTarget(t.game, c, t.P(1), spell('Instant', { mv: n })) && !canTarget(t.game, c, t.P(1), spell('Instant', { mv: n + 1 })), String(n)); });
run('Lavabrink', () => { const t = setup(), c = enter(t, 0, 'Lavabrink Venturer', { parity: 'even' }), b = put(t, 1, BEAR), o = put(t, 1, { ...BEAR, manaValue: 3 }), bl = x => validateBlock({ blocker: x, definition: D(t, x), attackerDefinition: D(t, c), attacker: c, game: t.game }).legal; check('Lavabrink Venturer: protection from even mana values', !bl(b) && bl(o) && !canTarget(t.game, c, t.P(1), spell('Instant', { mv: 0 }))); });
run('Ashling', () => { const t = setup(); enter(t, 0, "Ashling's Prerogative", { parity: 'odd' }); const e = put(t, 1, BEAR, 'hand'), o = put(t, 1, { ...BEAR, manaValue: 3 }, 'hand'); for (const c of [e, o]) { t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); settle(t); } check('Ashling’s Prerogative: odd has haste, even enters tapped', kw(t, o, 'Haste') && !o.tapped && !kw(t, e, 'Haste') && e.tapped, `${kw(t, o, 'Haste')} ${o.tapped} ${kw(t, e, 'Haste')} ${e.tapped}`); });
run('Seal', () => { const t = setup(); enter(t, 0, 'Seal of the Guildpact', { colors: ['W', 'U'] }); check('Seal of the Guildpact: {1} less per colour', delta(t, 0, spell('Instant', { colors: ['W', 'U'] })) === -2 && delta(t, 0, spell('Instant', { colors: ['W', 'B'] })) === -1 && delta(t, 1, spell('Instant', { colors: ['W'] })) === 0, D(t, t.P(0).deck.battlefield.at(-1)).oracleText); });
run('Oppressor', () => { const t = setup(), b = put(t, 1, BEAR), c = enter(t, 0, 'Callous Oppressor', { who: t.P(1).playerId, creature: 'Bear' }); check('Callous Oppressor: the opponent chooses', c.chosenCreatureType === 'Bear' && c.asked.find(d => d.key.includes('creature')).playerId === t.P(1).playerId); check('Callous Oppressor: may choose, b is a Bear', /Bear/.test(D(t, b).typeLine)); });
run('Archangel', () => { const t = setup(), a = put(t, 0, BEAR), b = put(t, 1, BEAR); enter(t, 0, 'Archangel of Strife', { [`side:${t.P(0).playerId}`]: 'war', [`side:${t.P(1).playerId}`]: 'peace' }); check('Archangel of Strife: war +3/+0, peace +0/+3', pt(t, a) === '5/2' && pt(t, b) === '2/5', `${pt(t, a)} ${pt(t, b)}`); });

section('chosen names and permanents');
const ROCK = plain('Test Rock', 'Artifact', { mv: 2, cost: '{2}', text: '{T}: Add {C}.\n{1}, {T}: You gain 1 life.' });
const rows = (t, i, c) => abilityRows(t.game, t.P(i), c);
run('Fence', () => { const t = setup(), r = put(t, 1, { ...ROCK, oracleText: '{T}: Add {R}.\n{R}{R}, {T}: Test Rock deals 2 damage to any target.' }), c = enter(t, 0, 'Scheming Fence', { permanent: null }); check('Scheming Fence: may choose none', !c.entry?.permanentId); const d = enter(t, 0, 'Scheming Fence', { permanent: r.instanceId }); c.zone = c.zone; const a = parseActivatedAbilities(D(t, d)); check('Scheming Fence: has its abilities, any mana', a.length === 2 && /^\{1\}\{1\}, \{T\}: this creature deals 2 damage/i.test(a[1].text), JSON.stringify(a.map(x => x.text))); check('Scheming Fence: the rock’s own abilities stop', rows(t, 1, r).every(x => !x.legal)); });
run('Spyglass', () => { const t = setup(), r = put(t, 1, ROCK); put(t, 1, ROCK, 'hand'); mana(t, 1); const c = enter(t, 0, 'Sorcerous Spyglass', { who: t.P(1).playerId, name: 'Test Rock' }); const rr = rows(t, 1, r); check('Sorcerous Spyglass: only mana abilities', c.asked.some(d => /Test Rock/.test(d.prompt)) && rr.find(x => x.ability.manaAbility).legal && !rr.find(x => !x.ability.manaAbility).legal, JSON.stringify(rr.map(x => [x.ability.text, x.legal, x.reasons]))); });
run('Peacekeeper', () => { const t = setup(), r = put(t, 1, ROCK), m = put(t, 0, ROCK); enter(t, 0, 'Anointed Peacekeeper', { who: t.P(1).playerId, name: 'Test Rock' }); check('Anointed Peacekeeper: {2} more for opponents', delta(t, 1, ROCK) === 2 && delta(t, 0, ROCK) === 0); const ab = i => rows(t, i, i ? r : m).find(x => !x.ability.manaAbility); check('Anointed Peacekeeper: abilities cost {2} more', !ab(1).legal, JSON.stringify(ab(1).reasons)); t.edit({ kind: 'mana', playerId: t.P(1).playerId, color: 'C', delta: 3, amount: 3 }); check('… and can be paid', ab(1).legal, JSON.stringify(ab(1).reasons)); const before = t.P(1).mana.available.C, res = t.ctl.dispatch({ type: 'activate', instanceId: r.instanceId, abilityId: ab(1).ability.id, force: true }, t.as(1)); settle(t); check('… for {3} in all', res.ok && before - t.P(1).mana.available.C >= 3, `${res.error} ${before} ${t.P(1).mana.available.C}`); });
run('Alhammarret', () => { const t = setup(); put(t, 1, spell('Instant'), 'hand'); const h = t.P(1).deck.hand[0]; enter(t, 0, 'Alhammarret, High Arbiter', { name: h.instanceId }); mana(t, 1); mana(t, 0); check('Alhammarret: opponents can’t cast it', !canPlay(t, 1, h).legal && /can't be cast/.test(canPlay(t, 1, h).reasons.join()) && !/can't be cast/.test(canPlay(t, 0, put(t, 0, spell('Instant'), 'hand')).reasons?.join() || '')); });
run('Council', () => { const t = setup(); enter(t, 0, 'Council of the Absolute', { name: 'Test Instant' }); check('Council of the Absolute: {2} less for you, not for opponents to cast', delta(t, 0, spell('Instant')) === -2 && /can't be cast/.test(canPlay(t, 1, put(t, 1, spell('Instant'), 'hand')).reasons.join())); });
run('Null Chamber', () => { const t = setup(); enter(t, 0, 'Null Chamber', { 'enters:name2': 'Test Dual', 'who': t.P(1).playerId, name: d => (d.key.includes('name2') ? 'Test Dual' : 'Test Instant') }); check('Null Chamber: both names', /can't be cast/.test(canPlay(t, 0, put(t, 0, spell('Instant'), 'hand')).reasons.join()) && /can't be played/.test(canPlay(t, 0, put(t, 0, plain('Test Dual', 'Land'), 'hand')).reasons.join())); });
run('Blade', () => { const t = setup(), b = put(t, 0, BEAR), c = enter(t, 0, "Grifter's Blade", { host: b.instanceId }); check('Grifter’s Blade: attached as it enters', c.attachedTo === b.instanceId && pt(t, b) === '3/3'); });
run('Metamorphic', () => { const t = setup(), b = put(t, 1, BEAR), big = put(t, 1, plain('Big', 'Creature — Giant', { pt: ['7', '7'], text: 'Trample' })), c = cast(t, 0, 'Metamorphic Alteration', { attach: b.instanceId, enchant: b.instanceId, aura: b.instanceId, 'as-enters:creature': big.instanceId }); check('Metamorphic Alteration: a copy of the chosen creature', D(t, b).name === 'Big' && pt(t, b) === '7/7', `${c.attachedTo} ${D(t, b).name}`); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'graveyard' }); settle(t); check('… until the Aura leaves', D(t, b).name === 'Test Bear'); });

section('pay, discard, sacrifice, exile, mill');
run('Sin', () => { const t = setup(), a = put(t, 0, BEAR), b = put(t, 1, BEAR), w = put(t, 1, plain('Jace', 'Planeswalker — Jace', { loyalty: '3' })); a.counters = { '+1/+1': 2 }; b.counters = { '-1/-1': 1 }; const c = enter(t, 0, 'Sin, Unending Cataclysm', { counters: d => d.options.map(o => o.id) }); check('Sin: twice the counters removed', c.counters['+1/+1'] === 6 && !a.counters['+1/+1'] && w.counters.loyalty === 3 && pt(t, c) === '11/11', JSON.stringify(c.counters)); });
run('Thief', () => { const t = setup(), a = put(t, 0, BEAR), w = put(t, 1, plain('Jace', 'Planeswalker — Jace', { loyalty: '3' })); a.counters = { '+1/+1': 2 }; const c = enter(t, 0, 'Thief of Blood'); check('Thief of Blood: all counters', c.counters['+1/+1'] === 5 && where(t, w) === 'graveyard', `${JSON.stringify(c.counters)} ${where(t, w)}`); });
run('Mimeoplasm', () => { const t = setup(), a = put(t, 0, plain('Flyer', 'Creature — Bird', { pt: ['1', '1'], text: 'Flying\nWhen Flyer enters, you gain 5 life.' }), 'graveyard'), b = put(t, 1, plain('Big', 'Creature — Giant', { pt: ['7', '7'] }), 'graveyard'); const c = cast(t, 0, 'The Mimeoplasm', { 'as-enters:copy': a.instanceId, power: b.instanceId }); check('The Mimeoplasm: a copy with the other’s power in counters', D(t, c).name === 'Flyer' && pt(t, c) === '8/8' && where(t, a) === 'exile' && where(t, b) === 'exile', `${D(t, c).name} ${pt(t, c)}`); check('… and the copy’s own enters ability works', t.P(0).life === 45, String(t.P(0).life)); });
run('Mimeoplasm none', () => { const t = setup(), c = enter(t, 0, 'The Mimeoplasm'); check('The Mimeoplasm: nothing exiled, a 0/0 dies', where(t, c) !== 'battlefield', where(t, c)); });
run('Indominus', () => { const t = setup(), a = put(t, 0, plain('Flyer', 'Creature — Bird', { pt: ['1', '1'], text: 'Flying, haste', kw: ['Flying', 'Haste'] }), 'hand'), b = put(t, 0, BEAR, 'hand'); const c = enter(t, 0, 'Indominus Rex, Alpha', { discard: [a.instanceId, b.instanceId] }); check('Indominus Rex: flying and haste counters, then two cards', c.counters.flying === 1 && c.counters.haste === 1 && where(t, a) === 'graveyard' && where(t, b) === 'graveyard' && t.P(0).deck.hand.length === 2 && kw(t, c, 'Flying'), `${JSON.stringify(c.counters)} ${t.P(0).deck.hand.length}`); });
run('Lhurgoyf', () => { const t = setup(), n = t.P(0).deck.graveyard.length, c = cast(t, 0, 'Urborg Lhurgoyf', { kicker: 'kick', kicker2: 'kick' }); check('Urborg Lhurgoyf: kicked twice, six cards', t.P(0).deck.graveyard.length === n + 6 || where(t, c) !== 'battlefield' && t.P(0).deck.graveyard.length === n + 7, `${t.P(0).deck.graveyard.length - n} ${JSON.stringify(c.asked.map(d => d.key))}`); const cr = t.P(0).deck.graveyard.filter(x => /Creature/.test(D(t, x)?.typeLine)).length; check('Urborg Lhurgoyf: its size', pt(t, c) === `${cr}/${cr + 1}`, `${pt(t, c)} ${cr}`); });
run('War-Leech', () => { const t = setup(), n = t.P(0).deck.graveyard.length; put(t, 0, spell('Sorcery', { mv: 9 }), 'graveyard'); const c = cast(t, 0, 'Monstrous War-Leech', { kicker: 'kick' }); check('Monstrous War-Leech: four cards milled, greatest mana value', t.P(0).deck.graveyard.length === n + 5 && pt(t, c) === '9/9', `${t.P(0).deck.graveyard.length - n} ${pt(t, c)}`); });
run('Despoiler', () => { const t = setup(), a = put(t, 1, BEAR, 'exile'), b = put(t, 2, BEAR, 'exile'), c = enter(t, 0, "Ulamog's Despoiler", { process: [a.instanceId, b.instanceId] }); check('Ulamog’s Despoiler: four counters', pt(t, c) === '9/9' && where(t, a) === 'graveyard'); });
run('Overlaid', () => { const t = setup(), a = put(t, 0, plain('Forest', 'Basic Land — Forest')); enter(t, 0, 'Overlaid Terrain'); const l = put(t, 0, plain('Forest', 'Basic Land — Forest')); settle(t); check('Overlaid Terrain: lands sacrificed, new ones make two', where(t, a) === 'graveyard' && /Add two mana of any one color/.test(D(t, l).oracleText)); });
run('Rescuer', () => { const t = setup(), a = put(t, 0, BEAR), c = enter(t, 0, 'Rescuer Sphinx', { return: a.instanceId }); check('Rescuer Sphinx: returned, +1/+1', where(t, a) === 'hand' && pt(t, c) === '4/3'); });
run('Living Lore', () => { const t = setup(), a = put(t, 0, spell('Sorcery', { mv: 6, text: 'You gain 4 life.' }), 'graveyard'), c = enter(t, 0, 'Living Lore', { exile: a.instanceId }); check('Living Lore: 6/6', pt(t, c) === '6/6' && where(t, a) === 'exile' && c.linkedExile?.includes(a.instanceId), pt(t, c)); });
run('Minion', () => { const t = setup(), c = cast(t, 0, 'Minion of the Wastes', { 'as-enters:life': 7 }); check('Minion of the Wastes: 7 life, 7/7', pt(t, c) === '7/7' && t.P(0).life === 33, `${pt(t, c)} ${t.P(0).life}`); });
run('Nameless', () => { const t = setup(); put(t, 1, plain('White', 'Creature — Cat', { colors: ['W'], pt: ['1', '1'] })); put(t, 1, plain('White', 'Creature — Cat', { colors: ['W'], pt: ['1', '1'] }), 'graveyard'); const c = enter(t, 0, 'Nameless Race', { life: d => d.max }); check('Nameless Race: no more than their white cards', pt(t, c) === '2/2' && t.P(0).life === 38, pt(t, c)); });
run('Hellion', () => { const t = setup(), a = put(t, 0, BEAR), b = put(t, 0, BEAR), c = enter(t, 0, 'Devouring Hellion', { sacrifice: [a.instanceId, b.instanceId] }); check('Devouring Hellion: twice the number', pt(t, c) === '6/6' && where(t, a) === 'graveyard'); });
run('Ghoul', () => { const t = setup(), a = put(t, 0, BEAR, 'graveyard'), b = put(t, 0, plain('Wall', 'Creature — Wall', { pt: ['0', '5'] }), 'graveyard'), c = enter(t, 0, 'Sutured Ghoul', { exile: [a.instanceId, b.instanceId] }); check('Sutured Ghoul: 2/7', pt(t, c) === '2/7', pt(t, c)); });
run('Shimatsu', () => { const t = setup(), a = put(t, 0, BEAR), l = put(t, 0, plain('Forest', 'Basic Land — Forest')), c = enter(t, 0, 'Shimatsu the Bloodcloaked', { sacrifice: [a.instanceId, l.instanceId] }); check('Shimatsu: 2/2', pt(t, c) === '2/2' && where(t, c) === 'battlefield', where(t, c)); });
run('Awareness', () => { const t = setup(), a = put(t, 0, BEAR, 'hand'); enter(t, 0, 'Heightened Awareness'); check('Heightened Awareness: hand discarded', where(t, a) === 'graveyard' && !t.P(0).deck.hand.length); });
run('Frankenstein', () => { let t = setup(); const a = put(t, 0, BEAR, 'graveyard'), b = put(t, 0, BEAR, 'graveyard'); let c = cast(t, 0, "Frankenstein's Monster", { x: 2, exile: [a.instanceId, b.instanceId], 'counter:0': '+2/+0', 'counter:1': '+0/+2' }); check('Frankenstein’s Monster: two cards, 2/3', pt(t, c) === '2/3' && where(t, a) === 'exile', `${pt(t, c)} ${where(t, a)} ${c.castX} ${JSON.stringify(c.asked.map(d => d.key))}`); t = setup(); t.P(0).deck.graveyard.length = 0; c = cast(t, 0, "Frankenstein's Monster", { x: 2 }); check('Frankenstein’s Monster: can’t exile, graveyard', where(t, c) === 'graveyard', where(t, c)); });
run('Wood', () => { const t = setup(), f = [0, 1, 2].map(() => put(t, 0, plain('Forest', 'Basic Land — Forest'))); f[2].tapped = true; const c = enter(t, 0, 'Wood Elemental', { sacrifice: d => d.options.map(o => o.id) }); check('Wood Elemental: two untapped Forests, 2/2', pt(t, c) === '2/2' && where(t, f[2]) === 'battlefield', pt(t, c)); });

section('copies and sizes');
run('Mirror', () => { const t = setup(), b = put(t, 1, plain('Big', 'Creature — Giant', { pt: ['7', '7'] })), c = cast(t, 0, 'Cursed Mirror', { 'as-enters:copy': b.instanceId }); check('Cursed Mirror: a 7/7 with haste', D(t, c).name === 'Big' && kw(t, c, 'Haste') && pt(t, c) === '7/7'); t.do(0, { type: 'end-turn' }); settle(t); check('… until end of turn', D(t, c).name === 'Cursed Mirror' && manaOf(t, 0, c) === 'R', `${D(t, c).name} ${manaOf(t, 0, c)}`); });
run('Dinosaurs', () => { const t = setup(); enter(t, 0, 'Displaced Dinosaurs'); const r = put(t, 0, ROCK, 'hand'), b = put(t, 0, BEAR, 'hand'), o = put(t, 1, ROCK, 'hand'); for (const c of [r, b, o]) { t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); settle(t); } check('Displaced Dinosaurs: your artifact is a 7/7 Dinosaur', /Artifact Creature — .*Dinosaur|Artifact Creature — Dinosaur/.test(D(t, r).typeLine) && pt(t, r) === '7/7' && !/Dinosaur/.test(D(t, b).typeLine) && !/Dinosaur/.test(D(t, o).typeLine), D(t, r).typeLine); });
run('Hydra', () => { const t = setup(), c = cast(t, 0, 'Neverwinter Hydra', { x: 3 }), n = c.counters['+1/+1']; check('Neverwinter Hydra: three dice', n >= 3 && n <= 18, String(n)); });
run('Vesuvan', () => { const t = setup(), b = put(t, 1, plain('Big', 'Creature — Giant', { pt: ['7', '7'] })), c = cast(t, 0, 'Vesuvan Shapeshifter', { castMode: 'normal', 'as-enters:copy': b.instanceId }); check('Vesuvan Shapeshifter: a copy that may turn face down', D(t, c).name === 'Big' && /turn this creature face down/.test(D(t, c).oracleText), `${D(t, c)?.name} ${where(t, c)}`);
  for (let n = 0; n < 5 && !c.realDefinitionId; n++) { const k = t.game.players.findIndex(p => p.playerId === t.game.activePlayerId); settle(t); t.do(k, { type: 'end-turn' }); settle(t); t.discardIfNeeded(k); settle(t); }
  check('… face down in your upkeep', !!c.realDefinitionId && pt(t, c) === '2/2', D(t, c)?.name);
  if (c.realDefinitionId) { mana(t, 0); const up = rows(t, 0, c).find(x => /face up/i.test(x.ability.text || x.ability.label || x.ability.id)); const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: up?.ability.id, force: true }, t.as(0)); const asked = settle(t, { 'as-enters:copy': b.instanceId }); check('… and asked again face up', r.ok && asked.some(d => d.key.includes('as-enters:copy')) && D(t, c).name === 'Big', `${r.error} ${D(t, c).name}`); } });
run('Ixidron', () => { const t = setup(), a = put(t, 0, BEAR), b = put(t, 1, plain('Big', 'Creature — Giant', { pt: ['7', '7'] })), c = enter(t, 0, 'Ixidron'); check('Ixidron: others face down, 2/2', a.realDefinitionId && b.realDefinitionId && pt(t, b) === '2/2' && pt(t, c) === '2/2', `${pt(t, b)} ${pt(t, c)}`); });
const SHAPES = [['Corrupted Shapeshifter', '2', '0/12', 'Defender'], ['Primal Clay', '1', '2/2', 'Flying'], ['Primal Plasma', '2', '1/6', 'Defender'], ['Aquamorph Entity', '0', '5/1', null]];
for (const [n, pick, size, k] of SHAPES) run(n, () => { const t = setup(), c = enter(t, 0, n, { shape: pick }); check(`${n}: ${size}`, pt(t, c) === size && (!k || kw(t, c, k)) && !(k === 'Flying' && kw(t, c, 'Defender')), `${pt(t, c)}`); });
run('Clay', () => { const t = setup(), c = enter(t, 0, 'Primal Clay', { shape: '2' }); check('Primal Clay: a 1/6 Wall', /Wall/.test(D(t, c).typeLine) && pt(t, c) === '1/6' && kw(t, c, 'Defender') && !kw(t, c, 'Flying'), D(t, c).typeLine); const m = cast(t, 0, 'Cursed Mirror', { 'as-enters:copy': c.instanceId, shape: '0' }); check('a copy of it asks for itself', pt(t, m) === '3/3', pt(t, m)); });
run('Whacker', () => { const t = setup(), c = enter(t, 0, 'Vedalken Squirrel-Whacker'), [p, q] = pt(t, c).split('/').map(Number); check('Vedalken Squirrel-Whacker: two dice', p >= 1 && p <= 6 && q >= 1 && q <= 6, pt(t, c)); });
run('Sentry', () => { const t = setup(), c = enter(t, 0, 'Molten Sentry'); check('Molten Sentry: heads or tails', pt(t, c) === '5/2' && kw(t, c, 'Haste') && !kw(t, c, 'Defender') || pt(t, c) === '2/5' && kw(t, c, 'Defender') && !kw(t, c, 'Haste'), pt(t, c)); });
run('Disciple', () => { const dragon = plain('Dragon', 'Creature — Dragon', { pt: ['4', '4'] }); let t = setup(); const a = put(t, 0, dragon, 'hand'); let c = enter(t, 0, "Dragon's Disciple", { reveal: a.instanceId }); check('Dragon’s Disciple: revealed, 2/4', pt(t, c) === '2/4'); t = setup(); c = enter(t, 0, "Dragon's Disciple"); check('Dragon’s Disciple: no Dragon, 1/3', pt(t, c) === '1/3'); });
run('Warden', () => { const t = setup(); put(t, 0, BEAR); put(t, 0, BEAR); put(t, 1, BEAR); const c = enter(t, 0, 'Crowd-Control Warden'); check('Crowd-Control Warden: two others, 6/6', pt(t, c) === '6/6', pt(t, c)); });
run('Thresher', () => { const t = setup(), a = put(t, 0, ROCK, 'hand'), c = enter(t, 0, 'Arsenal Thresher', { reveal: [a.instanceId] }); check('Arsenal Thresher: 3/3', pt(t, c) === '3/3'); });
run('Dracoplasm', () => { const t = setup(), a = put(t, 0, BEAR), b = put(t, 0, plain('Wall', 'Creature — Wall', { pt: ['0', '5'] })), c = enter(t, 0, 'Dracoplasm', { sacrifice: [a.instanceId, b.instanceId] }); check('Dracoplasm: 2/7', pt(t, c) === '2/7'); });

section('protection for every card');
{ const t = setup(), k = put(t, 0, plain('White Knight', 'Creature — Human Knight', { colors: ['W'], pt: ['2', '2'], text: 'First strike\nProtection from black' })), b = put(t, 1, plain('Zombie', 'Creature — Zombie', { colors: ['B'], pt: ['2', '2'] })), g = put(t, 1, BEAR), bl = x => validateBlock({ blocker: x, definition: D(t, x), attackerDefinition: D(t, k), attacker: k, game: t.game }).legal;
  check('protection from black: black can’t block it, green can', !bl(b) && bl(g)); applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: 3, bind: 'x' }], { x: k.instanceId, sourceId: b.instanceId }); check('… or damage it', !k.damageMarked);
  const m = put(t, 0, plain('Giver', 'Creature — Human', { pt: ['1', '1'], text: '{W}: Target creature gains protection from black until end of turn.' })); check('giving protection isn’t having it', validateBlock({ blocker: b, definition: D(t, b), attackerDefinition: D(t, m), attacker: m, game: t.game }).legal); }

section('all 88');
check('every card was played', seen88.size === 88, CARDS.filter(c => !seen88.has(c.name)).map(c => c.name).join(', '));
const left = CARDS.filter(c => analyzeDefinitionSupport(scryfallToDefinition(c)).unsupported.some(u => /as it enters/.test(u)));
check('no line is left out', !left.length, left.map(c => c.name).join(', '));
done();
