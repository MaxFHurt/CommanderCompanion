// Phase 14 batch 59 (agent C): Madame Null (pay life equal to its power), Martha Jones (typed sacrifice trigger + two creatures unblockable),
// Mabel (legendary Equipment token), Unseal the Necropolis (milled cards can be returned), The Destined Black Mage ("it deals … instead"),
// Red Hulk (counter, then damage equal to its counters).   node tests/node/b280.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(280);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { attach } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b280-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const ON = t => e => queueTriggers(t.game, e);
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: ON(t), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand;
const ctr = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
function settle(t, picks = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : String(d.key).includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
const autoOf = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const spell = /Instant|Sorcery/i.test(type); const r = analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: '))).length; };
const gather = (t, r, b, answer, who = 0) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source: null }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };

const NULL = 'Deathtouch\nWhenever another creature you control enters, you may pay life equal to its power. If you do, put that many +1/+1 counters on it.';
const MARTHA = 'Woman Who Walked the Earth — When Martha Jones enters, investigate.\nWhenever you sacrifice a Clue, Martha Jones and up to one other target creature can\'t be blocked this turn.';
const MABEL = 'When Mabel enters, create Cragflame, a legendary colorless Equipment artifact token with "Equipped creature gets +1/+1 and has vigilance, trample, and haste" and equip {2}.';
const UNSEAL = 'Each player mills three cards. Then you return up to two creature cards from your graveyard to your hand.';
const MAGE = 'Whenever you cast a noncreature spell, The Destined Black Mage deals 1 damage to each opponent. If you have a full party, it deals 3 damage to each opponent instead.';
const HULK = 'Whenever Red Hulk is dealt damage, put a +1/+1 counter on him. When you do, he deals damage equal to the number of +1/+1 counters on him to any other target.';

section('the cards are automatic');
check('Madame Null', autoOf('Madame Null, Power Broker', 'Legendary Creature — Phyrexian Human', NULL, { p: 3, t: 3 }));
check('Martha Jones', autoOf('Martha Jones', 'Legendary Creature — Time Lord Human Doctor', MARTHA, { p: 2, t: 2 }));
check('Mabel', autoOf('Mabel, Heir to Cragflame', 'Legendary Creature — Mouse Soldier', MABEL, { p: 1, t: 1 }));
check('Unseal the Necropolis', autoOf('Unseal the Necropolis', 'Sorcery', UNSEAL));
check('The Destined Black Mage', autoOf('The Destined Black Mage', 'Legendary Creature — Human Wizard', MAGE, { p: 2, t: 2 }));
check('Red Hulk', autoOf('Red Hulk', 'Legendary Creature — Human Hulk', HULK, { p: 8, t: 8 }));

section('near misses stay by hand');
check('pay life equal to ITS power for a target creature: by hand', !comp('You may pay life equal to its power. If you do, put that many +1/+1 counters on target creature.').supported);
check('"Another Card and up to one other target creature" is not this card', !comp("Some Other Card and up to one other target creature can't be blocked this turn.", 'Martha Jones').supported);
check('two numbers must be plain', !comp('Test Card deals X damage to each opponent. If you have a full party, it deals 3 damage to each opponent instead.').supported);
check('counters on someone else: by hand', !comp('Put a +1/+1 counter on target creature. When you do, he deals damage equal to the number of +1/+1 counters on him to any other target.', 'Red Hulk').supported);

section('Madame Null: pay life equal to the entering creature\'s power, that many counters');
{
  const run1 = (answer, power = 3, life = 40, mine = true) => {
    const t = base(); const n = mk(t, 0, 'battlefield', SC('Madame Null, Power Broker', 'Legendary Creature — Phyrexian Human', NULL, { p: 3, t: 3 }));
    t.P(0).life = life;
    const who = mine ? 0 : 1;
    const c = mk(t, who, 'hand', SC('Bear', 'Creature — Bear', '', { p: power, t: 2 }));
    moveCard(t.game, c.instanceId, 'battlefield', { controllerId: t.P(who).playerId, onEvent: ON(t) });
    flowSettle(t.game);
    const asked = []; settle(t, [[d => /may-pay/.test(d.key || ''), d => { asked.push(d); return answer; }]]);
    return { t, c, asked };
  };
  let r = run1('pay');
  check('pays 3 life and puts 3 counters on the entering creature', r.t.P(0).life === 37 && ctr(r.c) === 3 && r.asked.length === 1, `life ${r.t.P(0).life} counters ${ctr(r.c)} asked ${r.asked.length}`);
  check('the question names the life', /3 life/.test(r.asked[0]?.title || ''), r.asked[0]?.title);
  r = run1('no');
  check('declined: no life paid, no counters', r.t.P(0).life === 40 && ctr(r.c) === 0, `life ${r.t.P(0).life} counters ${ctr(r.c)}`);
  r = run1('no', 5, 4);
  check('cannot afford 5 life with 4: the pay option is disabled, nothing paid', r.asked[0]?.options?.find(o => o.id === 'pay')?.disabled === true && r.t.P(0).life === 4 && ctr(r.c) === 0, `life ${r.t.P(0).life} counters ${ctr(r.c)}`);
  r = run1('pay', 3, 40, false);
  check("an opponent's creature entering: no trigger", r.asked.length === 0 && r.t.P(0).life === 40 && ctr(r.c) === 0, `asked ${r.asked.length}`);
  r = run1('pay', 0);
  check('power 0: pays 0 and adds nothing', r.t.P(0).life === 40 && ctr(r.c) === 0);
}

section('Martha Jones: sacrificing a Clue (and only a Clue) makes her and up to one other creature unblockable');
{
  const cant = c => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-be-blocked');
  const go = (typeLine, token, who = 0) => {
    const t = base(); const mj = mk(t, 0, 'battlefield', SC('Martha Jones', 'Legendary Creature — Time Lord Human Doctor', MARTHA, { p: 2, t: 2 }));
    const other = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    queueTriggers(t.game, { type: 'sacrificed', sourceId: 'x1', definitionId: 'x', controllerId: t.P(who).playerId, ownerId: t.P(who).playerId, typeLine, token });
    flowSettle(t.game);
    const rows = (t.game.stack || []).length;
    settle(t, [[d => /target/.test(d.key || ''), d => (d.options || []).find(o => o.id === other.instanceId)?.id ?? auto(d)]]);
    return { t, mj, other, rows };
  };
  let r = go('Token Artifact — Clue', true);
  check('Clue sacrificed: Martha and the chosen creature can\'t be blocked', cant(r.mj) && cant(r.other), `${cant(r.mj)} ${cant(r.other)}`);
  r = go('Token Artifact — Food', true);
  check('Food sacrificed: nothing', r.rows === 0 && !cant(r.mj) && !cant(r.other), `rows ${r.rows}`);
  r = go('Creature — Bear', false);
  check('a creature sacrificed: nothing', r.rows === 0 && !cant(r.mj));
  r = go('Token Artifact — Clue', true, 1);
  check("an opponent's Clue: nothing", r.rows === 0 && !cant(r.mj));
  // the "up to one" target may be left empty
  { const t = base(); const mj = mk(t, 0, 'battlefield', SC('Martha Jones', 'Legendary Creature — Time Lord Human Doctor', MARTHA, { p: 2, t: 2 }));
    const other = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    const rr = comp("Martha Jones and up to one other target creature can't be blocked this turn.", 'Martha Jones');
    apply(t, rr, { sourceId: mj.instanceId, target0: null });
    check('no second target: only Martha', cant(mj) && !cant(other)); }
  { const rr = comp("Martha Jones and up to one other target creature can't be blocked this turn.", 'Martha Jones');
    check('the other target excludes Martha herself', rr.requirements[0]?.notSource === true && rr.requirements[0]?.optional === true, JSON.stringify(rr.requirements)); }
}

section('Mabel: the legendary Equipment token gives +1/+1, vigilance, trample and haste');
{
  const t = base(); const mb = mk(t, 0, 'hand', SC('Mabel, Heir to Cragflame', 'Legendary Creature — Mouse Soldier', MABEL, { p: 1, t: 1 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  moveCard(t.game, mb.instanceId, 'battlefield', { controllerId: t.P(0).playerId, onEvent: ON(t) });
  flowSettle(t.game); settle(t);
  const tok = bf(t).find(c => c.token && /Cragflame/.test(definitionFor(t.game, c)?.name || ''));
  const d = tok && definitionFor(t.game, tok);
  check('the token exists, legendary Equipment', !!tok && /Legendary/.test(d.typeLine) && /Equipment/.test(d.typeLine), d?.typeLine);
  check('its text has the grant and equip {2}', /Equipped creature gets \+1\/\+1 and has vigilance, trample, and haste/.test(d?.oracleText || '') && /Equip \{2\}/.test(d?.oracleText || ''), d?.oracleText);
  check('it is not a creature, colorless', !/Creature/.test(d.typeLine) && !(d.colors || []).length, JSON.stringify(d.colors));
  const p0 = effectivePower(bear, definitionFor(t.game, bear), t.game);
  attach(t.game, tok.instanceId, bear.instanceId);
  const p1 = effectivePower(bear, definitionFor(t.game, bear), t.game);
  check('attached: +1/+1 and the three keywords', p1 === p0 + 1 && effectiveToughness(bear, definitionFor(t.game, bear), t.game) === 3 && ['vigilance', 'trample', 'haste'].every(k => cardHasKeyword(bear, definitionFor(t.game, bear), k, t.game)), `${p0}->${p1}`);
  check('near miss: a non-legendary one keeps the older reading', comp('Create a colorless Equipment artifact token named Axe with "Equipped creature gets +1/+0" and equip {2}.').effects[0].typeLine === 'Token Artifact — Equipment');
  check('near miss: a different cost wording stays by hand', !comp('Create Cragflame, a legendary colorless Equipment artifact token with "Equipped creature gets +1/+1" and equip {2} and another thing.').supported);
}

section('Unseal the Necropolis: each player mills three, you may return up to two creature cards (milled ones too)');
{
  const t = base();
  const mine = ['A', 'B', 'C', 'D'].map(n => mk(t, 0, 'library', SC('Mine ' + n, 'Creature — Bear', '', { p: 1, t: 1 })));
  const lib0 = t.P(0).deck.remainingLibrary; for (const c of mine.slice().reverse()) { lib0.splice(lib0.indexOf(c), 1); lib0.unshift(c); }   // A B C on top (milled), D under
  const old = mk(t, 0, 'graveyard', SC('Old Bear', 'Creature — Bear', '', { p: 1, t: 1 }));
  const theirs = ['X', 'Y', 'Z'].map(n => mk(t, 1, 'library', SC('Theirs ' + n, 'Creature — Bear', '', { p: 1, t: 1 })));
  const lib1 = t.P(1).deck.remainingLibrary; for (const c of theirs.slice().reverse()) { lib1.splice(lib1.indexOf(c), 1); lib1.unshift(c); }
  const r = comp(UNSEAL);
  check('compiles as a mill then a return', r.supported && r.effects[0].kind === 'mill' && r.effects[0].scope === 'each-player' && r.effects[0].amount === 3 && r.effects[1].kind === 'graveyard-to-hand-many', JSON.stringify(r.effects));
  const seen = gather(t, r, {}, d => d.kind === 'choose-many' ? [mine[0].instanceId, mine[2].instanceId] : auto(d));
  const offered = (seen[0]?.options || []).map(o => o.id);
  check('the three cards about to be milled are offered with the one already there; the fourth is not', [mine[0], mine[1], mine[2], old].every(c => offered.includes(c.instanceId)) && !offered.includes(mine[3].instanceId) && !theirs.some(c => offered.includes(c.instanceId)), JSON.stringify(offered.length));
  check('up to two', seen[0]?.max === 2 && !seen[0]?.min, `${seen[0]?.min}-${seen[0]?.max}`);
  const h0 = hand(t).length, b = {};
  gather(t, r, b, d => d.kind === 'choose-many' ? [mine[0].instanceId, mine[2].instanceId] : auto(d));
  apply(t, r, b);
  check('both players milled three', gy(t, 1).length === 3 && gy(t, 0).filter(c => mine.includes(c)).length === 1, `${gy(t, 1).length} ${gy(t, 0).length}`);
  check('the two chosen milled creatures are in my hand', hand(t).length === h0 + 2 && hand(t).some(c => c.instanceId === mine[0].instanceId) && hand(t).some(c => c.instanceId === mine[2].instanceId), `${hand(t).length - h0}`);
  check('the opponent returns nothing', hand(t, 1).length === 0);
  const b2 = {}; gather(t, r, b2, d => d.kind === 'choose-many' ? [] : auto(d)); const h1 = hand(t).length; apply(t, r, b2);
  check('choosing none returns none', hand(t).length === h1);
  check('near miss: "each player returns" stays by hand', !comp('Each player mills three cards. Then each player returns up to two creature cards from their graveyard to their hand.').supported);
}

section('The Destined Black Mage: 1 damage, 3 with a full party');
{
  const TXT = 'The Destined Black Mage deals 1 damage to each opponent. If you have a full party, it deals 3 damage to each opponent instead.';
  const r = comp(TXT, 'The Destined Black Mage');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const party = t => { for (const [n, ty] of [['Cle', 'Cleric'], ['Rog', 'Rogue'], ['War', 'Warrior'], ['Wiz', 'Wizard']]) mk(t, 0, 'battlefield', SC(n, `Creature — Human ${ty}`, '', { p: 1, t: 1 })); };
  { const t = base(); apply(t, r); check('no party: 1 damage', t.P(1).life === 39 && t.P(0).life === 40, `${t.P(1).life}`); }
  { const t = base(); party(t); apply(t, r); check('full party: 3 damage, not 4', t.P(1).life === 37, `${t.P(1).life}`); }
  { const t = base(); for (const [n, ty] of [['Cle', 'Cleric'], ['Rog', 'Rogue'], ['War', 'Warrior']]) mk(t, 0, 'battlefield', SC(n, `Creature — Human ${ty}`, '', { p: 1, t: 1 })); apply(t, r); check('three of four: 1 damage', t.P(1).life === 39); }
  { const t = base(); const m = mk(t, 0, 'battlefield', SC('The Destined Black Mage', 'Legendary Creature — Human Wizard', MAGE, { p: 2, t: 2 })); party(t);
    const spell = mk(t, 0, 'hand', SC('Shock', 'Instant', 'Deal 1.', { cmc: 1 }));
    queueTriggers(t.game, { type: 'spell-cast', sourceId: spell.instanceId, definitionId: spell.definitionId, controllerId: t.P(0).playerId, playerId: t.P(0).playerId, typeLine: 'Instant', fromZone: 'hand' });
    flowSettle(t.game); settle(t);
    check('cast a noncreature spell with a full party: 3 damage through the real trigger', t.P(1).life === 37, `${t.P(1).life}`); }
  check('near miss: another name is not this card', !comp('Some Other Card deals 1 damage to each opponent. If you have a full party, it deals 3 damage to each opponent instead.', 'The Destined Black Mage').supported);
}

section('Red Hulk: a counter, then damage equal to its +1/+1 counters to any other target');
{
  const go = (counters, opts = {}) => {
    const t = base(); const h = mk(t, 0, 'battlefield', SC('Red Hulk', 'Legendary Creature — Human Hulk', HULK, { p: 8, t: 8 }));
    if (counters) h.counters = { ...(h.counters || {}), '+1/+1': counters };
    const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 1, t: 20 }));
    queueTriggers(t.game, { type: 'damage-permanent', sourceId: 'src', targetId: h.instanceId, amount: 2, controllerId: t.P(1).playerId });
    flowSettle(t.game);
    const rows = (t.game.stack || []).length;
    if (opts.leave) moveCard(t.game, h.instanceId, 'graveyard', { onEvent: ON(t) });
    settle(t, [[d => /target/.test(d.key || ''), d => opts.self ? h.instanceId : ((d.options || []).find(o => o.id === v.instanceId)?.id ?? auto(d))]]);
    return { t, h, v, rows };
  };
  let r = go(0);
  check('first counter: 1 counter, 1 damage to the other target', ctr(r.h) === 1 && Number(r.v.damageMarked || 0) === 1, `counters ${ctr(r.h)} dmg ${r.v.damageMarked}`);
  r = go(2);
  check('with 2 counters already: 3 counters, 3 damage', ctr(r.h) === 3 && Number(r.v.damageMarked || 0) === 3, `counters ${ctr(r.h)} dmg ${r.v.damageMarked}`);
  r = go(1, { leave: true });
  check('it left the battlefield before the trigger resolved: no counter, no damage', Number(r.v.damageMarked || 0) === 0, `dmg ${r.v.damageMarked}`);
  check('it cannot target itself', (() => { const rr = comp('Put a +1/+1 counter on him. When you do, he deals damage equal to the number of +1/+1 counters on him to any other target.', 'Red Hulk'); return rr.requirements[0]?.scope === 'any other target'; })());
  const rr = comp('Put a +1/+1 counter on him. When you do, he deals damage equal to the number of +1/+1 counters on him to any other target.', 'Red Hulk');
  { const t = base(); const h = mk(t, 0, 'battlefield', SC('Red Hulk', 'Legendary Creature — Human Hulk', HULK, { p: 8, t: 8 }));
    apply(t, rr, { sourceId: h.instanceId, [rr.requirements[0].bind]: h.instanceId });
    check('aimed at itself: no damage to itself', Number(h.damageMarked || 0) === 0, `${h.damageMarked}`); }
  { const t = base(); const h = mk(t, 0, 'battlefield', SC('Red Hulk', 'Legendary Creature — Human Hulk', HULK, { p: 8, t: 8 }));
    apply(t, rr, { sourceId: h.instanceId, [rr.requirements[0].bind]: t.P(1).playerId });
    check('a player can be the target: 1 damage', t.P(1).life === 39, `${t.P(1).life}`); }
}

done();
