// Phase 14 batch 70 review: activation costs the game used to skip (counters, exile itself, tap other creatures, loyalty −X).   node tests/node/b316.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(316);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { compileEffectText, resolveAmount, applyEffects } from '../../src/engine/effects.js';
import { defOf } from '../../src/game/helpers.js';
import { abilityRows } from '../../src/game/legal.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { staticExtraLandsB94r, oneBlockerB95r } from '../../src/engine/rules.js';
import { faceDownDefinition } from '../../src/engine/face-down.js';
import { attach } from '../../src/game/attachments.js';

let uid = 0;
const card = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.pt?.[0] ?? null, toughness: x.pt?.[1] ?? null, loyalty: x.loyalty, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const BEAR = card('Test Bear', 'Creature — Bear', '', { mv: 2, pt: ['2', '2'], colors: ['G'] });
const BIG = card('Test Giant', 'Creature — Giant', '', { mv: 6, pt: ['6', '6'], colors: ['R'] });
const ROCK = card('Test Rock', 'Artifact', '', { mv: 2 });
const CHARM = card('Test Charm', 'Enchantment', '', { mv: 2, colors: ['W'] });
const BOLT = card('Test Bolt', 'Instant', '', { mv: 1, colors: ['R'] });
const LAND = card('Test Waste', 'Land', '');
function put(t, i, s, zone = 'battlefield') {
  const d = scryfallToDefinition(s), id = `b316-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const p = t.P(i), c = p.deck.remainingLibrary.pop();
  Object.assign(c, { definitionId: id, zone, controllerId: p.playerId, ownerId: p.playerId, enteredTurn: 0, controlSinceTurn: 0, counters: d.loyalty ? { loyalty: Number(d.loyalty) } : {}, temporaryEffects: [] });
  const z = zone === 'library' ? p.deck.remainingLibrary : p.deck[zone];
  if (zone === 'library') z.unshift(c); else z.push(c);
  return c;
}
function setup(n = 3) {
  const t = newGame(Array(n).fill('simic')); t.keepAll(); t.autoPass = false;
  for (const p of t.game.players) { p.deck.hand.splice(0).forEach(c => { c.zone = 'graveyard'; }); p.deck.graveyard.splice(0).forEach(c => { c.zone = 'library'; p.deck.remainingLibrary.push(c); }); }
  return t;
}
/** Answers every question; `a` maps a part of the key to an answer (or a function of the decision). Returns the questions asked. */
function settle(t, a = {}) {
  const asked = [];
  for (let n = 0; n < 80; n++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = (t, i) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(i).playerId, color: c, delta: 20, amount: 20 }); };
const enter = (t, i, s, a) => { const c = put(t, i, s, 'hand'); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); c.asked = settle(t, a); return c; };
const cast = (t, i, s, a) => { const c = put(t, i, s, 'hand'); mana(t, i); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (!r.ok) throw new Error(`${s.name}: ${r.error}`); c.asked = settle(t, a); return c; };
const activate = (t, i, c, re, a) => { mana(t, i); const row = abilityRows(t.game, t.P(i), c).find(x => re.test(x.ability.text || x.ability.label || '')); if (!row) throw new Error(`no ability ${re}`); const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(i)); if (!r.ok) throw new Error(`activate: ${r.error}`); return settle(t, a); };
const zoneOf = (t, c) => t.game.players.flatMap(p => Object.entries(p.deck).filter(([, z]) => Array.isArray(z) && z.some(x => x.instanceId === c.instanceId)).map(([z]) => z))[0];
const D = (t, c) => defOf(t.game, c), pt = (t, c) => `${effectivePower(c, D(t, c), t.game)}/${effectiveToughness(c, D(t, c), t.game)}`;
const tokens = (t, i) => t.P(i).deck.battlefield.filter(c => c.token);
const life = (t, i) => t.P(i).life, hand = (t, i) => t.P(i).deck.hand.length, pid = (t, i) => t.P(i).playerId;
const run = (label, fn) => { try { fn(); } catch (e) { check(`${label}: ran`, false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
// (a spell's own lines are not "static" lines: the rules audit drops those)
const auto = (name, s) => { const a = analyzeDefinitionSupport(scryfallToDefinition(s)); const gaps = a.unsupported.filter(u => !(/Instant|Sorcery/.test(s.type_line) && u.startsWith('Static: '))).filter(u => u !== 'Static: Demons you control have menace, lifelink, and haste.' /* the audit reads this anthem */); check(`${name}: automatic`, !gaps.length, JSON.stringify(gaps)); };

const at = (t, c) => t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);

section('"Remove N counters from this …" costs are paid (was free: Umezawa\'s Jitte and many more)');
for (const [nm, type, txt, ctr] of [['Charge Rock', 'Artifact', '{1}, Remove a charge counter from this artifact: You gain 3 life.', 'charge'], ['Plus Bear', 'Creature — Bear', '{1}, Remove a +1/+1 counter from this creature: You gain 3 life.', '+1/+1']]) run(nm, () => {
  const t = setup(), f = put(t, 0, card(nm, type, txt, { pt: /Creature/.test(type) ? ['1', '1'] : undefined })); f.counters = { [ctr]: 2 };
  const l = life(t, 0); activate(t, 0, f, /gain/, {});
  check(`${nm}: the effect happens`, life(t, 0) === l + 3, `${life(t, 0) - l}`);
  check(`${nm}: one ${ctr} counter is removed`, at(t, f).counters[ctr] === 1, JSON.stringify(at(t, f).counters));
});

section('"Exile this artifact" and "Tap two untapped creatures you control" costs are paid');
run('exile itself', () => {
  const t = setup(), f = put(t, 0, card('Exile Rock', 'Artifact', '{1}, Exile this artifact: You gain 3 life.')); const l = life(t, 0);
  activate(t, 0, f, /gain/, {});
  check('Exile Rock: life gained and the rock is exiled', life(t, 0) === l + 3 && zoneOf(t, f) === 'exile', `${zoneOf(t, f)}`);
});
run('tap two creatures', () => {
  const t = setup(), f = put(t, 0, card('Tapper Rock', 'Artifact', 'Tap two untapped creatures you control: You gain 3 life.')), b1 = put(t, 0, BEAR), b2 = put(t, 0, BEAR);
  activate(t, 0, f, /gain/, {});
  check('Tapper Rock: both creatures are tapped', at(t, b1).tapped && at(t, b2).tapped);
});

section('Loyalty "−X" is a loyalty ability: X counters removed, once a turn');
run('minus X', () => {
  const t = setup(), w = put(t, 0, card('X Walker', 'Legendary Planeswalker — Test', '+1: You gain 1 life.\n−X: You gain X life.', { loyalty: '5' })); w.counters = { loyalty: 5 };
  const l = life(t, 0); activate(t, 0, w, /gain X life/, { x: 2 });
  check('X Walker −2: two loyalty counters removed', at(t, w).counters.loyalty === 3, JSON.stringify(at(t, w).counters));
  check('X Walker −2: gains 2 life', life(t, 0) === l + 2, `${life(t, 0) - l}`);
  const row = abilityRows(t.game, t.P(0), at(t, w)).find(x => /You gain 1 life/.test(x.ability.text || ''));
  check('X Walker: a second loyalty ability this turn is refused', row && row.legal === false, JSON.stringify(row?.reasons));
});
section('batch 71 review: graveyard targets "with power N or less" are limited');
run('power limit', () => {
  const t = setup(), small = put(t, 0, BEAR, 'graveyard'), big = put(t, 0, BIG, 'graveyard');
  const r = compileEffectText('Return target creature card with power 2 or less from your graveyard to the battlefield.', { sourceName: 'Card' });
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(o => o.id || o.instanceId);
  check('only the 2-power card is offered', ids.includes(small.instanceId) && !ids.includes(big.instanceId), JSON.stringify(ids));
});
section('batch 71 review: "the greatest power among …" reads only your creatures, and "other" leaves the card out');
{
  for (const [txt, ok] of [
    ['Draw cards equal to the greatest power among creatures you control.', true],
    ['You gain life equal to the greatest toughness among other creatures you control.', true],
    ['You gain life equal to the greatest power among creatures sacrificed this way.', false],
    ['You gain life equal to the greatest power among creature cards exiled this way.', false],
  ]) {
    const r = compileEffectText(txt, { sourceName: 'Card' });
    const read = r.effects.length > 0 && !r.unsupported?.length;
    check(`${ok ? 'reads' : 'stays by hand'}: ${txt}`, read === ok, JSON.stringify(r.effects));
  }
  const fx = compileEffectText('You gain life equal to the greatest toughness among other creatures you control.', { sourceName: 'Card' }).effects;
  check('"other" is kept', fx[0]?.amount?.other === true, JSON.stringify(fx));
}
section('batch 73 review: "Counter target spell unless its controller pays {N} for each …" offers the payment');
{
  for (const [txt, base, per] of [['Counter target spell unless its controller pays {1} for each artifact you control.', 0, 1], ['Counter target spell unless its controller pays {2} plus an additional {1} for each Faerie you control.', 2, 1], ['Counter target spell unless its controller pays {2} plus an additional {2} for each card named Rune Snag in each graveyard.', 2, 2]]) {
    const r = compileEffectText(txt, { sourceName: 'Card' }), x = r.effects.find(e => e.kind === 'set-x');
    check(`pay first: ${txt.slice(52, 110)}`, r.effects.some(e => e.kind === 'unless-pays') && x?.amount?.parts?.[0] === base && x?.amount?.parts?.[1]?.n === per, JSON.stringify(r.effects));
  }
  const t = setup(2); put(t, 0, ROCK); put(t, 0, ROCK); put(t, 0, ROCK);
  const r = compileEffectText('Counter target spell unless its controller pays {1} for each artifact you control.', { sourceName: 'Card' });
  const x = r.effects.find(e => e.kind === 'set-x');
  check('three artifacts: pay three', resolveAmount(t.game, t.P(0).playerId, x.amount, {}) === 3, String(resolveAmount(t.game, t.P(0).playerId, x.amount, {})));
}
section('batch 73 review: "up to one target X and up to one target Y" stays by hand; "Until your next end step" lasts into your turn');
{
  const r = compileEffectText('Untap up to one target creature and up to one target land.', { sourceName: 'Card' });
  check('Kiora +1 wording stays by hand', !r.supported, JSON.stringify(r.requirements));
  const txt = 'Exile the top three cards of your library. Until your next end step, you may play those cards.';
  for (const mine of [true, false]) {
    const t = setup(2), me = t.P(0).playerId, lib = t.P(0).deck.remainingLibrary;
    t.game.activePlayerId = mine ? me : t.P(1).playerId;
    const top = lib.slice(-3).map(c => c.instanceId).concat(lib.slice(0, 3).map(c => c.instanceId));
    applyEffects(t.game, me, compileEffectText(txt, { sourceName: 'Card' }).effects, { sourceId: null });
    const ex = t.P(0).deck.exile.filter(c => c.playPermission);
    const want = mine ? 'turn' : 'next-turn';
    check(`cast on ${mine ? 'your' : "an opponent's"} turn: lasts until ${want}`, ex.length === 3 && ex.every(c => c.playPermission.until === want), JSON.stringify(ex.map(c => c.playPermission)));
  }
}
section('batch 73 review: "target Vehicle you control" offers your Vehicles');
{
  const t = setup(2), v = put(t, 0, card('Test Cart', 'Artifact — Vehicle', 'Crew 1', { mv: 2, pt: ['3', '3'] })), r = put(t, 0, ROCK);
  const q = compileEffectText('Target Vehicle you control becomes an artifact creature until end of turn.', { sourceName: 'Card' }).requirements[0];
  const ids = candidatesFor(t.game, q, t.P(0), null).map(o => o.id || o.instanceId);
  check('the Vehicle is offered, the plain artifact is not', ids.includes(v.instanceId) && !ids.includes(r.instanceId), JSON.stringify(ids));
}
section('batch 74 review: "Equipped creature gets +1/+1 for each …" counts (was a flat +1/+1)');
{
  const t = setup(2), host = put(t, 0, BEAR);
  const pw = () => effectivePower(host, defOf(t.game, host), t.game);
  const before = pw();
  const lands = t.P(0).deck.battlefield.filter(c => /Land/.test(defOf(t.game, c)?.typeLine || '')).length;
  const blade = put(t, 0, card('Test Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+1 for each land you control.\nEquip {7}', { mv: 1 }));
  attach(t.game, blade.instanceId, host.instanceId);
  check(`+1 for each of ${lands} lands`, pw() === before + lands, `${before} -> ${pw()}`);
  put(t, 0, LAND); attach(t.game, blade.instanceId, host.instanceId);
  check('one more land, one more power', pw() === before + lands + 1, `${pw()}`);
  const sash = put(t, 0, card('Test Sash', 'Artifact — Equipment', 'Equipped creature gets +1/+1 for each +1/+1 counter on this Equipment.\nEquip {2}', { mv: 2 }));
  sash.counters = { '+1/+1': 2 }; attach(t.game, sash.instanceId, host.instanceId);
  check('counters on the Equipment count', pw() === before + lands + 1 + 2, `${pw()}`);
  const fx = analyzeDefinitionSupport(scryfallToDefinition(card('Test Gleam', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1 for each +1/+1 counter on other creatures you control.', { mv: 2 })));
  check('a count the game cannot read stays by hand', !fx.fullyAutomated && (fx.unsupported || []).some(g => /for each \+1\/\+1 counter on other/.test(g)), JSON.stringify(fx.unsupported));
}
section('batch 75 review: a loyalty ability that adds mana is a loyalty ability, not a free mana tap');
run('mana walker', () => {
  const t = setup(), w = put(t, 0, card('Mana Walker', 'Legendary Planeswalker — Test', '+1: Add {R}{R}.\n−3: You gain 3 life.', { loyalty: '4' })); w.counters = { loyalty: 4 };
  activate(t, 0, w, /Add \{R\}\{R\}/);
  check('+1: one loyalty counter added', at(t, w).counters.loyalty === 5, JSON.stringify(at(t, w).counters));
  { const f = t.P(0).mana?.floating || {}; check('+1: two red mana', Number(f.R || 0) - Number(f.W || 0) === 2, JSON.stringify(f)); }
  const row = abilityRows(t.game, t.P(0), at(t, w)).find(x => /gain 3 life/.test(x.ability.text || ''));
  check('a second loyalty ability this turn is refused', row && row.legal === false, JSON.stringify(row?.reasons));
});
run('mana walker, colour asked', () => {
  const t = setup(), w = put(t, 0, card('Any Walker', 'Legendary Planeswalker — Test', '+1: Add one mana of any color.\n−1: You gain 1 life.', { loyalty: '2' })); w.counters = { loyalty: 2 };
  activate(t, 0, w, /any color/, { mana: 'G' });
  check('colour asked: one loyalty counter added, once', at(t, w).counters.loyalty === 3, JSON.stringify(at(t, w).counters));
  { const f = t.P(0).mana?.floating || {}; check('colour asked: one green mana', Number(f.G || 0) - Number(f.W || 0) === 1, JSON.stringify(f)); }
});
section('batch 75 review: "target cards from a single graveyard" offers graveyard cards, from one graveyard');
run('single graveyard', () => {
  const t = setup(), a = put(t, 1, BEAR, 'graveyard'), b = put(t, 1, ROCK, 'graveyard'), mine = put(t, 0, BIG, 'graveyard'), onField = put(t, 1, CHARM);
  const w = put(t, 0, card('Grave Walker', 'Legendary Planeswalker — Test', '+1: Exile up to two target cards from a single graveyard. You gain 2 life if at least one creature card was exiled this way.', { loyalty: '3' })); w.counters = { loyalty: 3 };
  const l = life(t, 0); let opts = null;
  const asked = activate(t, 0, w, /single graveyard/, { 'b101-gy-cards': d => (/:who$/.test(d.key) ? d.options.find(o => o.id === pid(t, 1)).id : (opts = d.options.map(o => o.id)).slice(0, 2)) });
  check('the cards come from the chosen graveyard only', opts && opts.length === 2 && opts.includes(a.instanceId) && opts.includes(b.instanceId), JSON.stringify(asked.map(d => d.key)));
  check('both exiled', zoneOf(t, a) === 'exile' && zoneOf(t, b) === 'exile' && zoneOf(t, mine) === 'graveyard' && zoneOf(t, onField) === 'battlefield', `${zoneOf(t, a)} ${zoneOf(t, b)}`);
  check('a creature card was exiled: gain 2', life(t, 0) === l + 2, `${life(t, 0) - l}`);
});
section('batch 76 review: a conditional "this spell can\'t be countered" (Banefire) only counts when it holds');
run('banefire', () => {
  for (const [x, can] of [[2, true], [6, false]]) {
    const t = setup(), fire = put(t, 1, card('Test Banefire', 'Sorcery', 'Test Banefire deals X damage to any target.\nIf X is 5 or more, this spell can\'t be countered and the damage can\'t be prevented.', { cost: '{X}{R}' }), 'hand');
    t.P(1).deck.hand = t.P(1).deck.hand.filter(c => c.instanceId !== fire.instanceId);
    t.game.stack = [...(t.game.stack || []), { id: 'stk-bf', kind: 'spell', card: fire, controllerId: pid(t, 1), effectBindings: { X: x }, cantBeCountered: x >= 5 }];
    let err = null; try { applyEffects(t.game, pid(t, 0), [{ kind: 'counter-spell', bind: 'stack0' }], { stack0: 'stk-bf' }); } catch (e) { err = e.message; }
    const still = (t.game.stack || []).some(o => o.id === 'stk-bf');
    check(`X=${x}: ${can ? 'countered' : 'not countered'}`, still === !can, `${err || ''} still=${still}`);
  }
});
check('"Untap up to two target creatures and up to two target lands" reads as two separate groups (Nissa, Genesis Mage; batch 96, played in b393)', compileEffectText('Untap up to two target creatures and up to two target lands.', { sourceName: 'N' }).requirements.length === 2);   // b206C
section('batch 76 review: "creatures you control of the chosen type get +N/+N" applies (Vanquisher\'s Banner, Adaptive Automaton, Door of Destinies)');
run('chosen type anthem', () => {
  const t = setup(), b = put(t, 0, BEAR), g = put(t, 0, BIG), theirs = put(t, 1, BEAR);
  const banner = put(t, 0, card('Test Banner', 'Artifact', 'As this artifact enters, choose a creature type.\nCreatures you control of the chosen type get +1/+1.', { mv: 5 })); banner.chosenCreatureType = 'Bear';
  check('banner: your Bear 3/3, Giant 6/6, their Bear 2/2', pt(t, b) === '3/3' && pt(t, g) === '6/6' && pt(t, theirs) === '2/2', `${pt(t, b)} ${pt(t, g)} ${pt(t, theirs)}`);
  const auto = put(t, 0, card('Test Automaton', 'Artifact Creature — Bear', 'As this creature enters, choose a creature type.\nOther creatures you control of the chosen type get +1/+1.', { mv: 3, pt: ['2', '2'] })); auto.chosenCreatureType = 'Bear';
  check('automaton: other Bear 4/4, itself 3/3 (banner only)', pt(t, b) === '4/4' && pt(t, auto) === '3/3', `${pt(t, b)} ${pt(t, auto)}`);
  const door = put(t, 0, card('Test Door', 'Artifact', 'As this artifact enters, choose a creature type.\nCreatures you control of the chosen type get +1/+1 for each charge counter on this artifact.', { mv: 4 })); door.chosenCreatureType = 'Giant'; door.counters = { charge: 2 };
  check('door: Giant +2/+2 for two charge counters', pt(t, g) === '8/8', pt(t, g));
});
section('batch 77 review: "Choose a color. Target creature gains protection from the chosen color" protects from that colour');
run('chosen colour protection', () => {
  const t = setup(), b = put(t, 0, BEAR);
  cast(t, 0, card('Test Ward', 'Instant', 'Choose a color. Target creature gains protection from the chosen color until end of turn.', { mv: 1, cost: '{1}' }), { '': d => (d.options || []).some(o => o.id === 'red') ? 'red' : undefined });
  const kw = cardHasKeyword(at(t, b), D(t, at(t, b)), 'protection from red', t.game);
  check('protection from red', kw === true, JSON.stringify(at(t, b).grantedKeywords || at(t, b).keywordGrants || null));
  check('no literal "protection from the chosen color"', !cardHasKeyword(at(t, b), D(t, at(t, b)), 'protection from the chosen color', t.game));
});
section('batch 79 review: "hexproof from blue and from black" keeps "hexproof" on the second colour');
{
  const r = compileEffectText('Target creature gains hexproof from blue and from black until end of turn.', { sourceName: 'H' });
  check('two hexproof keywords, no bare "from black"', r.supported && r.effects.map(e => e.keyword).join('|') === 'hexproof from blue|hexproof from black', JSON.stringify(r.effects.map(e => e.keyword)));
  run('hexproof from black applied', () => {
    const t = setup(), b = put(t, 0, BEAR);
    applyEffects(t.game, pid(t, 0), r.effects, { target0: b.instanceId, sourceId: b.instanceId });
    check('the creature has hexproof from black', cardHasKeyword(at(t, b), D(t, at(t, b)), 'hexproof from black', t.game), JSON.stringify(at(t, b).temporaryEffects));
  });
}
section('r51 read: "any number of target … with different controllers / controlled by different players" offered nothing');
import { gatherRequirements } from '../../src/game/requirements.js';
for (const [text, mk, want] of [
  ['Destroy any number of target tapped creatures with different controllers.', t => { const a = put(t, 1, BEAR), b = put(t, 1, BIG), c = put(t, 2, BEAR), u = put(t, 2, BIG); [a, b, c].forEach(x => { x.tapped = true; }); return { offer: [a, b, c], not: [u], pick: [a, b, c], keep: [a, c] }; }],
  ['Exile any number of target creatures controlled by different players.', t => { const a = put(t, 1, BEAR), b = put(t, 1, BIG), c = put(t, 2, BEAR); return { offer: [a, b, c], not: [], pick: [a, b, c], keep: [a, c] }; }],
  ['Exile up to two target artifacts and/or enchantments controlled by different players.', t => { const a = put(t, 1, ROCK), b = put(t, 2, CHARM), u = put(t, 2, BEAR); return { offer: [a, b], not: [u], pick: [a, b], keep: [a, b] }; }],
]) {
  run(text, () => {
    const r = compileEffectText(text, { sourceName: 'C' }), t = setup(), w = mk(t), req = r.requirements[0];
    const ids = candidatesFor(t.game, { kind: 'target', scope: req.scope.replace(/\s+(?:with different controllers?|controlled by different players?)$/i, '') }, t.P(0)).map(o => o.id);
    check(`${text.slice(0, 40)}: offers the right permanents`, w.offer.every(x => ids.includes(x.instanceId)) && w.not.every(x => !ids.includes(x.instanceId)), JSON.stringify(ids));
    const b = {};
    let asked = null;
    gatherRequirements(t.game, { player: t.P(0), sourceName: 'C' }, r.requirements, b, (k, mkq) => { asked = mkq(); return w.pick.map(x => x.instanceId); });
    check(`${text.slice(0, 40)}: one kept for each player`, JSON.stringify(b[req.bind]) === JSON.stringify(w.keep.map(x => x.instanceId)) && asked?.options?.length === w.offer.length, JSON.stringify([b[req.bind], asked?.options?.length]));
  });
}
section('older "stays by hand" readings now read: their targets are right');
run('non-Human and creature-or-enchantment-you-own targets', () => {
  const HU = card('Test Human', 'Creature — Human', '', { mv: 2, pt: ['2', '2'] });
  const t = setup(), h = put(t, 0, HU), b = put(t, 0, BEAR), e = put(t, 0, CHARM), o = put(t, 1, BEAR), r = put(t, 0, ROCK);
  const ids1 = candidatesFor(t.game, { kind: 'target', scope: 'target non-human creature you control' }, t.P(0)).map(x => x.id);
  check('non-Human: my bear only', ids1.includes(b.instanceId) && !ids1.includes(h.instanceId) && !ids1.includes(o.instanceId), JSON.stringify(ids1));
  const ids2 = candidatesFor(t.game, { kind: 'target', scope: 'target creature or enchantment you own' }, t.P(0)).map(x => x.id);
  const ids3 = candidatesFor(t.game, { kind: 'target', scope: 'target non-spacecraft creature' }, t.P(0)).map(x => x.id);
  check('non-Spacecraft creature: every creature', ids3.includes(b.instanceId) && ids3.includes(h.instanceId) && ids3.includes(o.instanceId) && !ids3.includes(r.instanceId), JSON.stringify(ids3));
  check('creature or enchantment I own', ids2.includes(b.instanceId) && ids2.includes(e.instanceId) && !ids2.includes(o.instanceId) && !ids2.includes(r.instanceId), JSON.stringify(ids2));
});
section('Control Magic: "You control enchanted creature" takes the creature');
run('Control Magic', () => {
  const CM = card('Control Magic', 'Enchantment — Aura', 'Enchant creature\nYou control enchanted creature.', { mv: 4, cost: '{4}' });
  const t = setup(), b = put(t, 1, BEAR);
  const c = cast(t, 0, CM, { target: b.instanceId });
  settle(t); const where = [0, 1].map(i => t.P(i).deck.battlefield.some(x => x.instanceId === b.instanceId));
  check('the bear is on my battlefield', where[0] && !where[1], JSON.stringify(where));
  check('I control it', at(t, b)?.controllerId === t.P(0).playerId);
  t.edit({ kind: 'move', instanceId: c.instanceId, to: 'graveyard' }); settle(t);
  check('the Aura leaves: the bear goes back', t.P(1).deck.battlefield.some(x => x.instanceId === b.instanceId) && !t.P(0).deck.battlefield.some(x => x.instanceId === b.instanceId));
});
section('batch 81 review: "with flying" in other words is not flying (Giant Spider, Dragon Egg)');
run('with flying', () => {
  const SP = card('Giant Spider', 'Creature — Spider', 'Reach (This creature can block creatures with flying.)', { mv: 4, pt: ['2', '4'], keywords: ['Reach'] });
  const EG = card('Dragon Egg', 'Creature — Dragon Egg', 'Defender\nWhen this creature dies, create a 2/2 red Dragon creature token with flying.', { mv: 3, pt: ['0', '2'], keywords: ['Defender'] });
  const FL = card('Test Bird', 'Creature — Bird', 'Flying', { mv: 1, pt: ['1', '1'], keywords: ['Flying'] });
  const t = setup(), a = put(t, 0, SP), b = put(t, 0, EG), c = put(t, 0, FL);
  check('Giant Spider and Dragon Egg do not fly; the bird does', JSON.stringify([a, b, c].map(x => cardHasKeyword(at(t, x), D(t, at(t, x)), 'flying', t.game))) === '[false,false,true]');
  const HG = card('Hagra Constrictor', 'Creature — Snake', 'Each creature you control with a +1/+1 counter on it has menace.', { mv: 3, pt: ['0', '0'] });
  const h = put(t, 0, HG), o = put(t, 0, BEAR), o2 = put(t, 0, BEAR); h.counters = { '+1/+1': 2 }; o.counters = { '+1/+1': 1 };
  check('Hagra: creatures with a +1/+1 counter have menace, others not', JSON.stringify([h, o, o2].map(x => cardHasKeyword(at(t, x), D(t, at(t, x)), 'menace', t.game))) === '[true,true,false]');
});
section('batch 82 review: "When you next cast an instant or sorcery spell this turn" ends with the turn');
run('next-cast copy expires', () => {
  const r = compileEffectText('When you next cast an instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy.', { sourceName: 'N' });
  const t = setup(); applyEffects(t.game, pid(t, 0), r.effects, {});
  check('the watcher is set', (t.game.delayedTriggers || []).length === 1);
  t.game.turnNumber += 2;
  cast(t, 0, card('Test Cantrip', 'Instant', 'Draw a card.', { mv: 1, cost: '{1}' }));
  check('two turns later it is gone and does not copy', !(t.game.delayedTriggers || []).length && !t.game.stack?.length, JSON.stringify((t.game.delayedTriggers || []).length));
});
section('batch 82 review: with power greater than this creature power, targets');
run('greater power scope', () => {
  const EW = card('Test Knight', 'Creature — Knight', '', { mv: 4, pt: ['4', '4'] });
  const t = setup(), me = put(t, 0, EW), small = put(t, 1, BEAR), big = put(t, 1, BIG);
  const ids = candidatesFor(t.game, { kind: 'target', scope: "target creature an opponent controls with power greater than this creature's power" }, t.P(0), at(t, me)).map(o => o.id);
  check('only the bigger creature', ids.includes(big.instanceId) && !ids.includes(small.instanceId), JSON.stringify(ids));
});
section('batch 83 review: Other Goblins you control get +1/+1 (type named without the word creatures)');
run('type lords', () => {
  const GL = card('Goblin Trashmaster', 'Creature — Goblin Warrior', 'Other Goblins you control get +1/+1.', { mv: 4, pt: ['3', '3'] });
  const EL = card('Imperious Perfect', 'Creature — Elf Warrior', 'Other Elves you control get +1/+1.', { mv: 3, pt: ['2', '2'] });
  const MS = card('Test Mouse Lord', 'Creature — Mouse', 'Other Mice you control get +1/+1.', { mv: 3, pt: ['2', '2'] });
  const GB = card('Test Goblin', 'Creature — Goblin', '', { mv: 1, pt: ['1', '1'] });
  const EF = card('Test Elf', 'Creature — Elf', '', { mv: 1, pt: ['1', '1'] });
  const MO = card('Test Mouse', 'Creature — Mouse', '', { mv: 1, pt: ['1', '1'] });
  const t = setup(), gl = put(t, 0, GL), el = put(t, 0, EL), ms = put(t, 0, MS), g = put(t, 0, GB), e = put(t, 0, EF), mo = put(t, 0, MO), og = put(t, 1, GB), b = put(t, 0, BEAR);
  const pw = x => effectivePower(x, D(t, x), t.game);
  check('Goblin, Elf and Mouse get +1, the lords and the bear do not', JSON.stringify([g, e, mo, gl, el, ms, b].map(pw)) === '[2,2,2,3,2,2,2]', JSON.stringify([g, e, mo, gl, el, ms, b].map(pw)));
  check('an opponent Goblin gets nothing', pw(og) === 1, String(pw(og)));
});
section('batch 84 review: plural targets that you control (target creatures you control, target lands you control)');
run('plural you-control targets', () => {
  const t = setup(), a = put(t, 0, BEAR), b = put(t, 0, BIG), o = put(t, 1, BEAR), l = put(t, 0, LAND), ol = put(t, 1, LAND);
  const r = compileEffectText('Put a +1/+1 counter on each of up to two target creatures you control.', { sourceName: 'N' });
  const req = (r.requirements || []).find(q => q.kind === 'multi-target');
  const ids = candidatesFor(t.game, { kind: 'target', scope: req.scope }, t.P(0)).map(x => x.id);
  check('your two creatures, not the opponent one', ids.includes(a.instanceId) && ids.includes(b.instanceId) && !ids.includes(o.instanceId), req.scope + ' ' + JSON.stringify(ids));
  const li = candidatesFor(t.game, { kind: 'target', scope: 'target lands you control' }, t.P(0)).map(x => x.id);
  check('target lands you control: your land only', li.includes(l.instanceId) && !li.includes(ol.instanceId), JSON.stringify(li));
});
section('batch 85 review: Trench Behemoth untaps and gains hexproof');
run('trench hexproof', () => {
  const TB = card('Trench Behemoth', 'Creature — Kraken', "Return a land you control to its owner's hand: Untap this creature. It gains hexproof until end of turn.", { mv: 7, pt: ['7', '7'] });
  const t = setup(), b = put(t, 0, TB), l = put(t, 0, LAND); b.tapped = true;
  activate(t, 0, b, /Untap/, {});
  const now = at(t, b);
  check('untapped and hexproof', now && !now.tapped && cardHasKeyword(now, D(t, now), 'hexproof', t.game), JSON.stringify({ tapped: now?.tapped }));
});
section('batch 87 review: a card is not indestructible just because its text mentions indestructible');
run('indestructible text', () => {
  const SS = card('Selfless Spirit', 'Creature — Spirit', 'Flying\nSacrifice this creature: Creatures you control gain indestructible until end of turn.', { mv: 2, pt: ['2', '1'] });
  const VB = card('Test Voice', 'Creature — Human', 'As long as this creature has ten or more +1/+1 counters on it, it has flying and indestructible.', { mv: 2, pt: ['2', '2'] });
  const DS = card('Test Darksteel', 'Artifact Creature — Golem', 'Indestructible', { mv: 3, pt: ['2', '2'], keywords: ['Indestructible'] });
  const t = setup(), a = put(t, 0, SS), b = put(t, 0, VB), c = put(t, 0, DS);
  applyEffects(t.game, pid(t, 1), compileEffectText('Destroy all creatures.', { sourceName: 'W' }).effects, {});
  check('the Spirit and the Voice die, the printed indestructible one stays', zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'graveyard' && zoneOf(t, c) === 'battlefield', JSON.stringify([a, b, c].map(x => zoneOf(t, x))));
});
section('batch 89 review: gain control with a longer duration is not read as permanent control');
run('control durations', () => {
  check('until the end of your next turn: not read here', !compileEffectText('Gain control of target creature until the end of your next turn.', { sourceName: 'N' }).supported);
  const r = compileEffectText('Gain control of target creature until end of turn.', { sourceName: 'N' });
  check('until end of turn still reads', r.supported && r.effects[0]?.untilEndOfTurn === true && r.requirements[0]?.scope === 'target creature', JSON.stringify(r.requirements));
});
section('batch 91 review: "target face-down creature" offers only face-down creatures');
run('face-down targets', () => {
  const t = setup(), b = put(t, 0, BEAR), o = put(t, 1, BEAR), f = put(t, 1, BEAR);
  t.game.cardDefinitions['face-down-2-2'] = faceDownDefinition(); f.definitionId = 'face-down-2-2'; f.faceDownKind = 'morph';
  const ids = candidatesFor(t.game, { kind: 'target', scope: 'target face-down creature' }, t.P(0)).map(x => x.id);
  check('only the face-down one', ids.includes(f.instanceId) && !ids.includes(b.instanceId) && !ids.includes(o.instanceId), JSON.stringify(ids));
});
run('defending player\'s graveyard', () => {
  const t = setup(), mine = put(t, 0, BEAR, 'graveyard'), theirs = put(t, 1, BEAR, 'graveyard');
  const ids = candidatesFor(t.game, { kind: 'graveyard-target', scope: "target card from defending player's graveyard" }, t.P(0)).map(x => x.id);
  check('not my own graveyard', ids.includes(theirs.instanceId) && !ids.includes(mine.instanceId), JSON.stringify(ids));
});
section('batch 92 review: "search your library for any number of …" stays by hand (the plain search found one card)');
run('any-number searches', () => {
  const mk = (name, type, text) => analyzeDefinitionSupport(scryfallToDefinition({ name, type_line: type, oracle_text: text, mana_cost: '{3}', cmc: 3, colors: [], color_identity: [], legalities: { commander: 'legal' } })).fullyAutomated;
  check('Sarkhan-style loyalty search reads since batch 101', mk('Test Walker', 'Legendary Planeswalker — Test', '+1: Draw a card.\n−8: Search your library for any number of Dragon creature cards, put them onto the battlefield, then shuffle.\nLoyalty: 4'.replace('\nLoyalty: 4', '')));
  check('Hulk-style trigger by hand', !mk('Test Hulk', 'Creature — Golem', 'When this creature dies, search your library for any number of creature cards with total mana value 6 or less, put them onto the battlefield, then shuffle.'));
  check('a plain one-card search still reads', mk('Test Tutor', 'Artifact', '{2}, {T}: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'));
});
section('batch 93 review, b204C: a Case whose To solve condition is not read stays by hand');
run('Cases', () => {
  const d = scryfallToDefinition({ name: 'Case of the Test', type_line: 'Enchantment — Case', oracle_text: 'When this Case enters, draw a card.\nTo solve — You have visited every plane. (If unsolved, solve at the beginning of your end step.)\nSolved — {T}: Add {G}.', mana_cost: '{1}{G}', cmc: 2, colors: ['G'], color_identity: ['G'], legalities: { commander: 'legal' } });
  check('a Case is by hand', !analyzeDefinitionSupport(d).fullyAutomated);
});
section('batch 94 review: "You may play an additional land on each of your turns" counts');
run('extra land drops', () => {
  const EXP = card('Exploration', 'Enchantment', 'You may play an additional land on each of your turns.', { mv: 1, cost: '{G}' });
  const AZ = card('Azusa', 'Legendary Creature — Human Monk', 'You may play two additional lands on each of your turns.', { mv: 3, pt: ['1', '2'] });
  const RITES = card('Rites', 'Enchantment', 'Each player may play an additional land on each of their turns.', { mv: 3 });
  const t = setup(); put(t, 0, EXP); put(t, 0, AZ); put(t, 1, RITES);
  check('mine: 1 + 2 + 1', staticExtraLandsB94r(t.game, t.P(0)) === 4, String(staticExtraLandsB94r(t.game, t.P(0))));
  check('theirs: only the each-player one', staticExtraLandsB94r(t.game, t.P(1)) === 1, String(staticExtraLandsB94r(t.game, t.P(1))));
});
run('each creature deals damage', () => {
  check('"Each creature you control deals 1 damage to target creature" is not one damage', !compileEffectText("Each creature you control deals 1 damage to target creature you don't control.", { sourceName: 'N' }).supported);
});
section('batch 95 review: "can\'t be blocked by more than one creature" from another permanent');
run('one blocker', () => {
  const FG = card('Familiar Ground', 'Enchantment', "Each creature you control can't be blocked by more than one creature.", { mv: 3 });
  const TROLL = card('Challenger Troll', 'Creature — Troll', "Each creature you control with power 4 or greater can't be blocked by more than one creature.", { mv: 5, pt: ['6', '5'] });
  const BOARS = card('Rocksteady', 'Legendary Creature — Boar', "Boars you control can't be blocked by more than one creature.", { mv: 4, pt: ['4', '4'] });
  const BOAR = card('Test Boar', 'Creature — Boar', '', { mv: 2, pt: ['2', '2'] });
  let t = setup(); const b = put(t, 0, BEAR); put(t, 1, FG);
  check('an opponent\'s Familiar Ground gives my bear nothing', !oneBlockerB95r(t.game, b, defOf(t.game, b), t.P(0)));
  put(t, 0, FG);
  check('my Familiar Ground limits my bear', oneBlockerB95r(t.game, b, defOf(t.game, b), t.P(0)));
  t = setup(); const b2 = put(t, 0, BEAR), g = put(t, 0, BIG); put(t, 0, TROLL);
  check('Troll: not the 2-power bear', !oneBlockerB95r(t.game, b2, defOf(t.game, b2), t.P(0)));
  check('Troll: the 6-power giant', oneBlockerB95r(t.game, g, defOf(t.game, g), t.P(0)));
  t = setup(); const bo = put(t, 0, BOAR), be = put(t, 0, BEAR); put(t, 0, BOARS);
  check('Boars: the boar', oneBlockerB95r(t.game, bo, defOf(t.game, bo), t.P(0)));
  check('Boars: not the bear', !oneBlockerB95r(t.game, be, defOf(t.game, be), t.P(0)));
  const AKA = card('Akawalli, the Seething Tower', 'Legendary Creature — Fungus Horror', "Descend 8 — As long as there are eight or more permanent cards in your graveyard, Akawalli gets an additional +2/+2 and can't be blocked by more than one creature.", { mv: 3, pt: ['4', '4'] });
  t = setup(); const ak = put(t, 0, AKA);
  check('Akawalli: not with an empty graveyard', !oneBlockerB95r(t.game, ak, defOf(t.game, ak), t.P(0)));
  for (let i = 0; i < 8; i++) put(t, 0, ROCK, 'graveyard');
  check('Akawalli: with eight permanent cards', oneBlockerB95r(t.game, ak, defOf(t.game, ak), t.P(0)));
  const GLOR = scryfallToDefinition({ name: 'Glorfindel, Dauntless Rescuer', type_line: 'Legendary Creature — Elf Noble', mana_cost: '{2}{G}', oracle_text: 'Whenever you scry, choose one and Glorfindel gets +1/+1 until end of turn.\n• Glorfindel must be blocked this turn if able.\n• Glorfindel can\'t be blocked by more than one creature each combat this turn.', power: '3', toughness: '2', colors: ['G'], color_identity: ['G'], keywords: [], cmc: 3 });
  check('Glorfindel reads since batch 105 (both modes and the +1/+1)', analyzeDefinitionSupport(GLOR).fullyAutomated);
});
section('batch 97 review: "target unblocked creature" offers only unblocked attackers');
run('unblocked', () => {
  const t = setup(); const a = put(t, 0, BEAR), b = put(t, 0, BIG), bl = put(t, 1, BEAR), idle = put(t, 0, BEAR);
  const def = t.P(1).playerId;
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: def }, { instanceId: b.instanceId, defenderId: def }], blocks: { [def]: { confirmed: true, assignments: [{ attackerId: b.instanceId, blockerId: bl.instanceId }] } } };
  const ids = candidatesFor(t.game, { kind: 'target', bind: 't', scope: 'target unblocked attacking creature' }, t.P(1)).map(o => o.id ?? o.instanceId ?? o);
  check('the unblocked attacker is offered', ids.includes(a.instanceId), JSON.stringify(ids));
  check('the blocked one and a non-attacker are not', !ids.includes(b.instanceId) && !ids.includes(idle.instanceId));
  const ids2 = candidatesFor(t.game, { kind: 'target', bind: 't', scope: 'target blocked creature' }, t.P(1)).map(o => o.id ?? o.instanceId ?? o);
  check('"target blocked creature": only the blocked one', ids2.includes(b.instanceId) && !ids2.includes(a.instanceId), JSON.stringify(ids2));
});
section('batch 99 review: "target creature with a +1/+1 counter on it" offers only those');
run('+1/+1 counter scope', () => {
  const t = setup(); const a = put(t, 0, BEAR), b = put(t, 0, BIG); a.counters = { '+1/+1': 1 }; b.counters = { charge: 2 };
  const ids = candidatesFor(t.game, { kind: 'target', bind: 't', scope: 'target creature with a +1/+1 counter on it' }, t.P(0)).map(o => o.id ?? o.instanceId ?? o);
  check('the creature with a +1/+1 counter only', ids.includes(a.instanceId) && !ids.includes(b.instanceId), JSON.stringify(ids));
});
section('batch 101 review: Conduit of Ruin stays by hand (its cast trigger compiles to no effects)');
run('Conduit of Ruin', () => {
  const d = scryfallToDefinition({ name: 'Conduit of Ruin', type_line: 'Creature — Eldrazi', oracle_text: 'When you cast this spell, you may search your library for a colorless creature card with mana value 7 or greater, reveal it, then shuffle and put that card on top.\nThe first creature spell you cast each turn costs {2} less to cast.', mana_cost: '{6}', cmc: 6, colors: [], color_identity: [], power: '5', toughness: '5', legalities: { commander: 'legal' } });
  check('by hand', !analyzeDefinitionSupport(d).fullyAutomated);
});
section('batch 102 review: "Add {G} for each …" mana abilities add the counted mana');
run('for-each mana', () => {
  const t = setup(2); [1, 2, 3].forEach(() => put(t, 0, BEAR)); put(t, 0, card('Test Elf', 'Creature — Elf Druid', '', { pt: ['1', '1'] }));
  const tapFor = (c) => { const row = abilityRows(t.game, t.P(0), c).find(x => /^Add/i.test(x.ability.effect || '')); const g0 = Number(t.P(0).mana.floating.G || 0); const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0)); return [r.ok, Number(t.P(0).mana.floating.G || 0) - g0]; };
  const cradle = put(t, 0, card("Test Cradle", 'Legendary Land', '{T}: Add {G} for each creature you control.'));
  check("Gaea's Cradle style: 4 creatures give {G}{G}{G}{G}", tapFor(cradle).join() === 'true,4');
  const elves = put(t, 0, card('Test Archdruid', 'Artifact', '{T}: Add {G} for each Elf you control.'));
  check('Elvish Archdruid style: 1 Elf gives {G}', tapFor(elves).join() === 'true,1');
  const priest = put(t, 0, card('Test Priest', 'Artifact', '{T}: Add {G} for each Elf on the battlefield.')); put(t, 1, card('Their Elf', 'Creature — Elf', '', { pt: ['1', '1'] }));
  check('Priest of Titania style: every Elf on the battlefield counts (2)', tapFor(priest).join() === 'true,2');
  const chalice = put(t, 0, card('Test Chalice', 'Artifact', '{T}: Add {G} for each charge counter on this artifact.')); chalice.counters = { charge: 3 };
  check('Everflowing Chalice style: 3 charge counters give 3', tapFor(chalice).join() === 'true,3');
});
section('batch 104 review: a planeswalker that enters other than by being cast has its loyalty');
run('flip-walker loyalty', () => {
  const t = setup(2);
  const flip = { id: `y${++uid}`, name: 'Test Prodigy // Test Unbound', layout: 'transform', mana_cost: '', type_line: 'Legendary Creature — Human Wizard // Legendary Planeswalker — Jace', colors: ['U'], color_identity: ['U'], keywords: [],
    card_faces: [{ name: 'Test Prodigy', mana_cost: '{1}{U}', type_line: 'Legendary Creature — Human Wizard', oracle_text: '', power: '0', toughness: '2' }, { name: 'Test Unbound', mana_cost: '', type_line: 'Legendary Planeswalker — Jace', oracle_text: '+1: Scry 1.', loyalty: '5' }] };
  check('the back face keeps its loyalty in the card data', scryfallToDefinition(flip).cardFaces[1].loyalty === '5');
  const c = put(t, 0, flip);
  const r = compileEffectText('Exile Test Prodigy, then return him to the battlefield transformed under his owner\'s control.', { sourceName: 'Test Prodigy' });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId });
  const j = t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
  check('returns transformed with 5 loyalty (it had none and died)', j && j.activeFaceIndex === 1 && j.counters?.loyalty === 5, JSON.stringify(j?.counters));
  const w = put(t, 0, card('Test Walker', 'Legendary Planeswalker — Test', '+1: Scry 1.', { loyalty: '4' }), 'graveyard'); delete w.counters.loyalty;
  const back = compileEffectText('Return target planeswalker card from your graveyard to the battlefield.', { sourceName: 'Test Spell' });
  applyEffects(t.game, t.P(0).playerId, back.effects, { sourceId: null, [back.requirements[0]?.bind]: w.instanceId });
  const w2 = t.P(0).deck.battlefield.find(x => x.instanceId === w.instanceId);
  check('a planeswalker returned from the graveyard enters with its loyalty', w2 && w2.counters?.loyalty === 4, JSON.stringify(w2?.counters));
});
done();
