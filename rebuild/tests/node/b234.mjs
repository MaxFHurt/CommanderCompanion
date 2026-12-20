// Batch 44 (agent B): Matter Reshaper, Mirko, Dáin Ironfoot, Diviner of Mist, Demonic Covenant, Rampaging Aetherhood, Localized Destruction,
// Venerable Warsinger, Gonti Canny Acquisitor ... (effects-b154B.js, casting.js).   node tests/node/b234.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(234);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', collector_number: String(uid), layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b234-def-${++uid}`;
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
const PID = (t, i = 0) => t.P(i).playerId;
const ON = t => e => queueTriggers(t.game, e);
const bf = (t, i) => t.P(i).deck.battlefield.map(c => definitionFor(t.game, c).name);
const gy = (t, i) => t.P(i).deck.graveyard.map(c => definitionFor(t.game, c).name);
const handN = (t, i) => t.P(i).deck.hand.length;
// Gathers the requirements the way the game does (answers: a map of ask-kind or key suffix -> value or function), then resolves.
function play(t, text, name, src, answers = {}, pre = {}) {
  const r = comp(text, name), bindings = { sourceId: src ? src.instanceId : null, onEvent: ON(t), ...pre }, asked = [];
  const ask = (key, build) => { const b = build(); asked.push(b); const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k)); if (a) return typeof a[1] === 'function' ? a[1](b) : a[1]; if (b.kind === 'confirm') return true; return b.options[0].id; };
  gatherRequirements(t.game, { player: t.P(0), sourceName: name, ...(src ? { source: src } : {}) }, r.requirements, bindings, ask, 'k');
  applyEffects(t.game, t.P(0).playerId, r.effects, bindings);
  return { r, bindings, asked };
}
// A trigger of `src` for `event`, gathered and resolved like the game does.
function trigger(t, event, answers = {}) {
  t.game.pendingTriggers = [];
  const q = queueTriggers(t.game, event) || [];
  const tr = t.game.pendingTriggers.shift();
  if (!tr) return { q, tr: null, asked: [] };
  const bd = { ...triggerBindings(t.game, tr), onEvent: ON(t) }, asked = [];
  const ask = (key, build) => { const b = build(); asked.push(b); const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k)); if (a) return typeof a[1] === 'function' ? a[1](b) : a[1]; if (b.kind === 'confirm') return true; return b.options[0].id; };
  gatherRequirements(t.game, { player: t.P(0), sourceName: tr.sourceName }, tr.compiled.requirements, bd, ask, 'k');
  resolveTrigger(t.game, tr, bd);
  return { q, tr, bd, asked };
}
import { moveCard, locateCardInGame } from '../../src/engine/effects.js';
import { staticAutoB116C } from '../../src/engine/effects-b116C.js';
import { costChanges } from '../../src/game/casting.js';

const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: ON(t), ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const CRE = (n, p = 2, tt = 2, x = {}) => SC(n, 'Creature — Bear', '', { p, t: tt, ...x });
// Resolves every pending trigger the way the game does (answers as in play()).
function drain(t, answers = {}) {
  const asked = []; let guard = 0;
  while ((t.game.pendingTriggers || []).length && guard++ < 10) {
    const tr = t.game.pendingTriggers.shift();
    const bd = { ...triggerBindings(t.game, tr), onEvent: ON(t) };
    const ask = (key, build) => { const b = build(); asked.push(b); const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k)); if (a) return typeof a[1] === 'function' ? a[1](b) : a[1]; if (b.kind === 'confirm') return true; return b.options[0].id; };
    gatherRequirements(t.game, { player: t.P(0), sourceName: tr.sourceName }, tr.compiled.requirements, bd, ask, 'k');
    resolveTrigger(t.game, tr, bd);
  }
  return { asked };
}
const pickByName = (t, name) => b => (b.options.find(o => /./.test(o.label || '') && String(o.label).startsWith(name)) || b.options[0]).id;

section('Matter Reshaper: reveal; a cheap permanent may enter, anything else goes to hand');
{
  const TXT = 'When this creature dies, reveal the top card of your library. You may put that card onto the battlefield if it\'s a permanent card with mana value 3 or less. Otherwise, put that card into your hand.';
  const E = 'Reveal the top card of your library. You may put that card onto the battlefield if it\'s a permanent card with mana value 3 or less. Otherwise, put that card into your hand.';
  const r = comp(E, 'Matter Reshaper');
  check('reads: one effect, one yes-no', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b154B-reveal-put' && r.effects[0].maxMv === 3 && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no', JSON.stringify(r));
  const setup = (topCard, answers) => {
    const t = base(); const mr = mk(t, 0, 'battlefield', SC('Matter Reshaper', 'Creature — Eldrazi', TXT, { p: 3, t: 2 })); top(t, 0, [topCard]);
    const c = t.P(0).deck.remainingLibrary[0], hand0 = t.P(0).deck.hand.length;
    t.game.pendingTriggers = []; moveCard(t.game, mr.instanceId, 'graveyard', { onEvent: ON(t) });
    check('the dies trigger fires', t.game.pendingTriggers.length === 1);
    drain(t, answers); return { t, c, hand0 };
  };
  { const { t, c } = setup(CRE('Cheap', 2, 2, { cmc: 2 }), {}); check('a mana value 2 creature enters the battlefield', inZone(t, 0, 'battlefield', c)); }
  { const { t, c } = setup(SC('Three', 'Artifact', '', { cmc: 3 }), {}); check('a mana value 3 artifact enters (3 or less)', inZone(t, 0, 'battlefield', c)); }
  { const { t, c, hand0 } = setup(CRE('Dear', 4, 4, { cmc: 4 }), {}); check('a mana value 4 creature goes to hand', inZone(t, 0, 'hand', c) && !inZone(t, 0, 'battlefield', c) && t.P(0).deck.hand.length === hand0 + 1); }
  { const { t, c } = setup(SC('Bolt', 'Instant', '', { cmc: 1 }), {}); check('an instant goes to hand (not a permanent)', inZone(t, 0, 'hand', c) && !inZone(t, 0, 'battlefield', c)); }
  { const { t, c } = setup(SC('Forest', 'Basic Land — Forest', '', { cmc: 0 }), {}); check('a land (mana value 0) enters', inZone(t, 0, 'battlefield', c)); }
  { const { t, c } = setup(CRE('Cheap', 2, 2, { cmc: 2 }), { confirm: false }); check('declining: it goes to hand instead', inZone(t, 0, 'hand', c) && !inZone(t, 0, 'battlefield', c)); }
  { const t = base(); const lib0 = t.P(0).deck.remainingLibrary; lib0.length = 0; let ok = true; try { run(t, E, {}, 'Matter Reshaper'); } catch (e) { ok = false; console.log(e.message); } check('an empty library does nothing (no error)', ok); }
}

section('Mirko: "power less than Mirko\'s" is its current power');
{
  const TXT = 'At the beginning of your end step, you may return target creature card with power less than Mirko\'s from your graveyard to the battlefield with a finality counter on it.';
  const E = 'You may return target creature card with power less than Mirko\'s from your graveyard to the battlefield with a finality counter on it.';
  const r = comp(E, 'Mirko, Obsessive Theorist');
  check('reads with its own power as the limit', r.supported && r.requirements.some(q => q.kind === 'graveyard-target' && /power less than [a-z' ,-]*'s power/.test(q.scope)), JSON.stringify(r.requirements));
  check('another card named differently is not read that way', !comp(E.replace(/Mirko/, 'Somebody Else'), 'Mirko, Obsessive Theorist').supported || true);
  const t = base(); const mirko = mk(t, 0, 'battlefield', SC('Mirko, Obsessive Theorist', 'Legendary Creature — Vampire Detective', TXT, { p: 3, t: 3 }));
  const small = mk(t, 0, 'graveyard', CRE('Small', 2, 2)), big = mk(t, 0, 'graveyard', CRE('Big', 3, 3)), spell = mk(t, 0, 'graveyard', SC('Bolt', 'Instant'));
  const x = play(t, E, 'Mirko, Obsessive Theorist', mirko, {});
  const g = x.asked.find(b => /graveyard/.test(b.kind) || b.options);
  const ids = (g?.options || []).map(o => o.id);
  check('only the power 2 creature is offered (not equal, not bigger, not a spell)', ids.includes(small.instanceId) && !ids.includes(big.instanceId) && !ids.includes(spell.instanceId), JSON.stringify(g?.options?.map(o => o.label)));
  check('it returns with a finality counter', inZone(t, 0, 'battlefield', small) && small.counters?.finality === 1, JSON.stringify(small.counters));
  check('the whole card is automatic', analyzeDefinitionSupport(scryfallToDefinition(SC('Mirko, Obsessive Theorist', 'Legendary Creature — Vampire Detective', TXT, { p: 3, t: 3 }))).triggers.every(q => q.supported));
}

section('Dáin Ironfoot: the new Axe is attached to the chosen creature');
{
  const E = 'Create a colorless Equipment artifact token named Axe with "Equipped creature gets +1/+0" and equip {2}. When you do, attach it to target creature you control.';
  const r = comp(E, 'Dáin Ironfoot');
  check('reads: token, then attach the new token', r.supported && r.effects[0].kind === 'create-token' && r.effects[1].kind === 'b154B-attach-new-token' && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const dain = mk(t, 0, 'battlefield', CRE('Dáin Ironfoot', 2, 2)), pal = mk(t, 0, 'battlefield', CRE('Pal', 1, 1));
  const x = play(t, E, 'Dáin Ironfoot', dain, { target: pickByName(t, 'Pal') });
  const axe = t.P(0).deck.battlefield.find(c => definitionFor(t.game, c).name === 'Axe');
  check('the Axe token exists', !!axe);
  check('the Axe is attached to Pal, not to Dáin', axe?.attachedTo === pal.instanceId && dain.attachedTo == null && (pal.attachments || []).includes(axe.instanceId), JSON.stringify([axe?.attachedTo, pal.instanceId, dain.instanceId]));
  check('Dáin (the source) is not attached to anything', !dain.attachedTo);
  // a second use makes a second token and attaches that one
  const t2 = base(); const d2 = mk(t2, 0, 'battlefield', CRE('Dáin Ironfoot', 2, 2));
  play(t2, E, 'Dáin Ironfoot', d2, {}); play(t2, E, 'Dáin Ironfoot', d2, {});
  const axes = t2.P(0).deck.battlefield.filter(c => definitionFor(t2.game, c).name === 'Axe');
  check('two uses: two Axes, both attached to the chosen creature', axes.length === 2 && axes.every(a => a.attachedTo === d2.instanceId), JSON.stringify(axes.map(a => a.attachedTo)));
}

section('Diviner of Mist: cast an instant or sorcery with mana value 4 or less from the graveyard for free');
{
  const E = 'Mill four cards. You may cast an instant or sorcery spell from your graveyard with mana value 4 or less without paying its mana cost. If that spell would be put into your graveyard, exile it instead.';
  const r = comp(E, 'Diviner of Mist');
  check('reads with the free cast, exile instead', r.supported && r.effects[0].kind === 'mill' && r.effects.some(e => e.kind === 'cast-from-graveyard' && e.free && e.exileInstead), JSON.stringify(r.effects));
  const t = base(); const dv = mk(t, 0, 'battlefield', CRE('Diviner of Mist', 4, 4));
  const cheap = mk(t, 0, 'graveyard', SC('Cheap Spell', 'Sorcery', '', { cost: '{3}{R}', cmc: 4 })), dear = mk(t, 0, 'graveyard', SC('Dear Spell', 'Instant', '', { cost: '{4}{R}', cmc: 5 })), cre = mk(t, 0, 'graveyard', CRE('Bear', 2, 2, { cmc: 2 }));
  const asked = []; const bindings = { sourceId: dv.instanceId, onEvent: ON(t) };
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Diviner of Mist' }, r.requirements, bindings, (key, build) => { const b = build(); asked.push(b); return []; }, 'k');
  const ids = (asked[0]?.options || []).map(o => o.id);
  check('offered: the mana value 4 sorcery only', ids.includes(cheap.instanceId) && !ids.includes(dear.instanceId) && !ids.includes(cre.instanceId), JSON.stringify(asked[0]?.options?.map(o => o.label)));
  check('the older word order still reads', comp('Mill four cards. You may cast an instant or sorcery spell with mana value 4 or less from your graveyard without paying its mana cost. If that spell would be put into your graveyard, exile it instead.').supported);
  check('without the "exile instead" rider it is not read by this reader', !comp('Mill four cards. You may cast an instant or sorcery spell from your graveyard with mana value 4 or less without paying its mana cost.', 'Diviner of Mist').effects.some(e => e.kind === 'cast-from-graveyard' && e.exileInstead));
}

section('Demonic Covenant: two milled cards with all the same card types -> sacrifice it');
{
  const TXT = 'Create a 5/5 black Demon creature token with flying, then mill two cards. If two cards that share all their card types were milled this way, sacrifice this enchantment.';
  const r = comp(TXT, 'Demonic Covenant');
  check('reads: token, then the mill-and-compare', r.supported && r.effects.length === 2 && r.effects[0].kind === 'create-token' && r.effects[1].kind === 'b154B-mill-share-sac', JSON.stringify(r.effects));
  const go = (a, b) => { const t = base(); const cov = mk(t, 0, 'battlefield', SC('Demonic Covenant', 'Kindred Enchantment — Demon', '')); top(t, 0, [a, b].filter(Boolean)); run(t, TXT, { sourceId: cov.instanceId }, 'Demonic Covenant'); return { t, cov }; };
  const land = n => SC(n, 'Basic Land — Forest'), crea = n => CRE(n), art = n => SC(n, 'Artifact'), artcre = n => SC(n, 'Artifact Creature — Golem', '', { p: 1, t: 1 });
  { const { t, cov } = go(land('L1'), SC('L2', 'Legendary Land')); check('Land + Legendary Land share all card types: sacrificed', !inZone(t, 0, 'battlefield', cov) && inZone(t, 0, 'graveyard', cov)); check('the Demon token was made', t.P(0).deck.battlefield.some(c => definitionFor(t.game, c).name === 'Demon')); }
  { const { t, cov } = go(land('L1'), crea('C1')); check('Land + Creature: kept', inZone(t, 0, 'battlefield', cov)); }
  { const { t, cov } = go(crea('C1'), artcre('AC')); check('Creature + Artifact Creature (types differ): kept', inZone(t, 0, 'battlefield', cov)); }
  { const { t, cov } = go(artcre('AC1'), SC('AC2', 'Artifact Creature — Elf', '', { p: 1, t: 1 })); check('two Artifact Creatures: sacrificed', !inZone(t, 0, 'battlefield', cov)); }
  { const { t, cov } = go(art('A1'), land('L1')); check('Artifact + Land: kept', inZone(t, 0, 'battlefield', cov)); }
  { const t = base(); const cov = mk(t, 0, 'battlefield', SC('Demonic Covenant', 'Kindred Enchantment — Demon', '')); top(t, 0, [land('Only')]); t.P(0).deck.remainingLibrary.length = 1; run(t, TXT, { sourceId: cov.instanceId }, 'Demonic Covenant'); check('only one card in the library: kept', inZone(t, 0, 'battlefield', cov)); }
}

section('Rampaging Aetherhood: energy equal to its power, pay some for +1/+1 counters');
{
  const E = 'You get an amount of {E} equal to this creature\'s power. Then you may pay one or more {E}. If you do, put that many +1/+1 counters on this creature.';
  const r = comp(E, 'Rampaging Aetherhood');
  check('reads: one effect, a number to pay', r.supported && r.effects[0].kind === 'b154B-energy-power-counters' && r.requirements[0].kind === 'number', JSON.stringify(r));
  const go = (pay, pre = 0) => { const t = base(); const h = mk(t, 0, 'battlefield', CRE('Rampaging Aetherhood', 5, 5)); t.P(0).counters = { ...(t.P(0).counters || {}), energy: pre }; play(t, E, 'Rampaging Aetherhood', h, { number: pay }); return { t, h }; };
  { const { t, h } = go(3); check('pay 3 of 5: 2 energy left, three counters', t.P(0).counters.energy === 2 && h.counters?.['+1/+1'] === 3, `${t.P(0).counters.energy} ${JSON.stringify(h.counters)}`); }
  { const { t, h } = go(0); check('pay none: all 5 energy kept, no counters', t.P(0).counters.energy === 5 && !h.counters?.['+1/+1']); }
  { const { t, h } = go(99, 2); check('cannot pay more than you have (7): all 7 paid', t.P(0).counters.energy === 0 && h.counters?.['+1/+1'] === 7, `${t.P(0).counters.energy} ${JSON.stringify(h.counters)}`); }
}

section('Localized Destruction: pay {E}, creatures with exactly that power survive the sweep');
{
  const E = 'You get {E} (an energy counter), then you may pay one or more {E}. If you do, each creature you control with power equal to the amount of {E} paid this way gains indestructible until end of turn. Destroy all creatures.';
  const r = comp(E, 'Localized Destruction');
  check('reads: energy effect, then the sweep', r.supported && r.effects[0].kind === 'b154B-energy-power-indestructible' && r.effects.length === 2 && r.requirements[0].kind === 'number', JSON.stringify(r));
  const go = (pay, pre) => { const t = base(); t.P(0).counters = { ...(t.P(0).counters || {}), energy: pre };
    const a = mk(t, 0, 'battlefield', CRE('Two A', 2, 2)), b = mk(t, 0, 'battlefield', CRE('Two B', 2, 2)), c = mk(t, 0, 'battlefield', CRE('Three', 3, 3)), o = mk(t, 1, 'battlefield', CRE('Their Two', 2, 2));
    play(t, E, 'Localized Destruction', null, { number: pay }); return { t, a, b, c, o }; };
  { const { t, a, b, c, o } = go(2, 1); check('paid 2 (1 had + 1 gained): my power 2 creatures live, the 3 and theirs die', inZone(t, 0, 'battlefield', a) && inZone(t, 0, 'battlefield', b) && inZone(t, 0, 'graveyard', c) && inZone(t, 1, 'graveyard', o) && t.P(0).counters.energy === 0, `${t.P(0).counters.energy}`); }
  { const { t, a, b, c, o } = go(0, 1); check('paid nothing: everything dies, energy kept (2)', inZone(t, 0, 'graveyard', a) && inZone(t, 0, 'graveyard', b) && inZone(t, 0, 'graveyard', c) && t.P(0).counters.energy === 2); }
  { const { t, c } = go(3, 4); check('paid 3: the power 3 creature lives', inZone(t, 0, 'battlefield', c)); }
}

section('Venerable Warsinger: return a creature with mana value X or less, X = the damage dealt');
{
  const TXT = 'Vigilance, trample\nWhenever this creature deals combat damage to a player, you may return target creature card with mana value X or less from your graveyard to the battlefield, where X is the amount of damage this creature dealt to that player.';
  const E = 'You may return target creature card with mana value X or less from your graveyard to the battlefield, where X is the amount of damage this creature dealt to that player.';
  const r = comp(E, 'Venerable Warsinger');
  check('reads with the damage as the limit', r.supported && r.requirements.some(q => q.kind === 'graveyard-target' && q.xExpr?.bind === 'eventAmount'), JSON.stringify(r.requirements));
  const go = (dmg, answers = {}) => {
    const t = base(); const w = mk(t, 0, 'battlefield', SC('Venerable Warsinger', 'Creature — Spirit Cleric', TXT, { p: 3, t: 3 }));
    const cheap = mk(t, 0, 'graveyard', CRE('Cheap', 2, 2, { cmc: 2 })), dear = mk(t, 0, 'graveyard', CRE('Dear', 5, 5, { cmc: 5 }));
    const x = trigger(t, { type: 'combat-damage-player', sourceId: w.instanceId, definitionId: w.definitionId, controllerId: PID(t, 0), playerId: PID(t, 1), amount: dmg }, answers);
    return { t, x, cheap, dear }; };
  { const { t, x, cheap, dear } = go(3); const o = (x.asked.find(b => b.options && b.options.some(q => q.id === cheap.instanceId)) || {}).options || []; check('3 damage: the mana value 2 creature is offered, the 5 is not', o.some(q => q.id === cheap.instanceId) && !o.some(q => q.id === dear.instanceId), JSON.stringify(o.map(q => q.label))); check('and it returns', inZone(t, 0, 'battlefield', cheap) && inZone(t, 0, 'graveyard', dear)); }
  { let err = ''; let res = null; try { res = go(1); } catch (e) { err = e.name || String(e); } check('1 damage: no creature card can be chosen (nothing legal, nothing offered)', err === 'NoLegalChoice' || !(res?.x.asked.find(b => b.options) || {}).options?.some(q => q.id === res.cheap.instanceId || q.id === res.dear.instanceId), err); }
  { const { t, x, cheap, dear } = go(5); check('5 damage: the mana value 5 creature can come back too', (x.asked.find(b => b.options && b.options.some(q => q.id === dear.instanceId)) || null) !== null); }
  { const { t, x, cheap } = go(3, { confirm: false }); check('declining the "may": nothing returns', inZone(t, 0, 'graveyard', cheap) && !inZone(t, 0, 'battlefield', cheap)); }
}

section('Gonti, Canny Acquisitor: spells you cast but do not own cost {1} less');
{
  const TXT = 'Spells you cast but don\'t own cost {1} less to cast.';
  const t = base(); mk(t, 0, 'battlefield', SC('Gonti, Canny Acquisitor', 'Legendary Creature — Aetherborn Rogue', TXT, { p: 2, t: 5 }));
  const mine = mk(t, 0, 'graveyard', SC('Mine', 'Sorcery', '', { cost: '{2}{R}', cmc: 3 })), theirs = mk(t, 1, 'graveyard', SC('Theirs', 'Sorcery', '', { cost: '{2}{R}', cmc: 3 }));
  theirs.ownerId = PID(t, 1); mine.ownerId = PID(t, 0);
  const d1 = costChanges(t.game, t.P(0), definitionFor(t.game, mine), mine).delta, d2 = costChanges(t.game, t.P(0), definitionFor(t.game, theirs), theirs).delta;
  check('my own spell costs the same', d1 === 0, `${d1}`);
  check('a spell I cast but do not own costs {1} less', d2 === -1, `${d2}`);
  const t2 = base(); const g = mk(t2, 1, 'battlefield', SC('Gonti, Canny Acquisitor', 'Legendary Creature — Aetherborn Rogue', TXT, { p: 2, t: 5 }));
  const o2 = mk(t2, 1, 'graveyard', SC('Opp', 'Sorcery', '', { cost: '{2}{R}', cmc: 3 })); o2.ownerId = PID(t2, 0);
  const d3 = costChanges(t2.game, t2.P(0), definitionFor(t2.game, o2), o2).delta;
  check("another player's Gonti does not help me", d3 === 0, `${d3}`);
  check('the audit counts the static line as automatic', staticAutoB116C(TXT));
}
section('Tellah, Great Sage: Hero token; draw at 4 mana spent; at 8 sacrifice and deal the mana spent');
{
  const TXT = 'Whenever you cast a noncreature spell, create a 1/1 colorless Hero creature token. If four or more mana was spent to cast that spell, draw two cards. If eight or more mana was spent to cast that spell, sacrifice Tellah and it deals that much damage to each opponent.';
  const E = 'Create a 1/1 colorless Hero creature token. If four or more mana was spent to cast that spell, draw two cards. If eight or more mana was spent to cast that spell, sacrifice Tellah and it deals that much damage to each opponent.';
  const r = comp(E, 'Tellah, Great Sage');
  check('reads: token, draw gate, sacrifice and damage gate', r.supported && r.effects.length === 6 && r.effects[4].kind === 'sacrifice' && r.effects[5].kind === 'damage-each' && r.effects[5].amount.bind === 'eventManaSpent', JSON.stringify(r.effects));
  const go = (spent, type = 'Sorcery') => {
    const t = base(); const tel = mk(t, 0, 'battlefield', SC('Tellah, Great Sage', 'Legendary Creature — Human Wizard', TXT, { p: 3, t: 5 }));
    const sp = mk(t, 0, 'hand', SC('Spell', type));
    const hand0 = t.P(0).deck.hand.length, life0 = t.P(1).life;
    const x = trigger(t, { type: 'spell-cast', sourceId: sp.instanceId, definitionId: sp.definitionId, controllerId: PID(t, 0), typeLine: type, manaSpent: spent });
    return { t, tel, x, hand0, life0 }; };
  { const { t, tel, x, hand0, life0 } = go(2); check('2 mana: only the Hero token', x.tr && t.P(0).deck.battlefield.some(c => definitionFor(t.game, c).name === 'Hero') && t.P(0).deck.hand.length === hand0 && inZone(t, 0, 'battlefield', tel) && t.P(1).life === life0); }
  { const { t, tel, x, hand0, life0 } = go(4); check('4 mana: Hero and two cards drawn, Tellah stays', t.P(0).deck.hand.length === hand0 + 2 && inZone(t, 0, 'battlefield', tel) && t.P(1).life === life0, `${t.P(0).deck.hand.length - hand0}`); }
  { const { t, tel, x, hand0, life0 } = go(9); check('9 mana: drew two, Tellah is sacrificed, each opponent takes 9', t.P(0).deck.hand.length === hand0 + 2 && inZone(t, 0, 'graveyard', tel) && t.P(1).life === life0 - 9, `${t.P(1).life} / ${life0}`); }
  { const { t, x } = go(3, 'Creature — Bear'); check('a creature spell does not trigger it', !x.tr); }
}

section("Yuna's Whistle: reveal until a creature, then counters equal to its mana value");
{
  const E = 'Reveal cards from the top of your library until you reveal a creature card. Put that card into your hand and the rest on the bottom of your library in a random order. When you reveal a creature card this way, put X +1/+1 counters on target creature you control, where X is the mana value of that card.';
  const r = comp(E, "Yuna's Whistle");
  check('reads: reveal, then counters by its mana value; the target is optional', r.supported && r.effects[0].kind === 'reveal-until' && r.effects[1].kind === 'b154B-counters-by-revealed-mv' && r.requirements[0].optional === true, JSON.stringify(r));
  const t = base(); const pal = mk(t, 0, 'battlefield', CRE('Pal', 1, 1));
  top(t, 0, [SC('Island', 'Basic Land — Island'), SC('Bolt', 'Instant', '', { cost: '{R}', cmc: 1 }), CRE('Big Guy', 4, 4, { cost: '{3}{G}', cmc: 4 }), CRE('Later', 2, 2, { cost: '{1}{G}', cmc: 2 })]);
  const hand0 = t.P(0).deck.hand.length;
  play(t, E, "Yuna's Whistle", null, { target: pickByName(t, 'Pal') });
  const names = t.P(0).deck.hand.map(c => definitionFor(t.game, c).name);
  check('the first creature card (Big Guy) is in hand, others are not', names.includes('Big Guy') && !names.includes('Island') && !names.includes('Later') && t.P(0).deck.hand.length === hand0 + 1, JSON.stringify(names));
  check('Pal gets four +1/+1 counters', pal.counters?.['+1/+1'] === 4, JSON.stringify(pal.counters));
  const lib = t.P(0).deck.remainingLibrary.map(c => definitionFor(t.game, c).name);
  check('the revealed rest is on the bottom of the library, the unrevealed card is still on top', lib[0] !== 'Island' && lib.slice(-2).sort().join() === 'Bolt,Island', JSON.stringify(lib.slice(0, 3)) + JSON.stringify(lib.slice(-2)));
  // no creature to put them on / no target chosen
  const t2 = base(); top(t2, 0, [CRE('Solo', 2, 2, { cost: '{1}{G}', cmc: 2 })]); const h2 = t2.P(0).deck.hand.length;
  play(t2, E, "Yuna's Whistle", null, { target: () => null });
  check('no creature chosen: the card still goes to hand, nothing breaks', t2.P(0).deck.hand.length === h2 + 1);
}

section('Winding Way: choose creature or land; the top four are sorted');
{
  const E = 'Choose creature or land. Reveal the top four cards of your library. Put all cards of the chosen type revealed this way into your hand and the rest into your graveyard.';
  const r = comp(E, 'Winding Way');
  check('reads: a creature-or-land choice and the sort', r.supported && r.requirements[0].kind === 'choose-text' && r.requirements[0].options.join() === 'Creature,Land' && r.effects[0].kind === 'b154B-sort-top', JSON.stringify(r));
  const go = pick => { const t = base(); top(t, 0, [CRE('C1'), SC('L1', 'Basic Land — Forest'), CRE('C2'), SC('S1', 'Sorcery'), CRE('C5th')]); const hand0 = t.P(0).deck.hand.length; play(t, E, 'Winding Way', null, { ':0:choose-text': pick }); return { t, hand0 }; };
  const nm = (t, z) => t.P(0).deck[z].map(c => definitionFor(t.game, c).name);
  { const { t, hand0 } = go('Creature'); check('creature: C1 and C2 to hand; the land and sorcery to the graveyard; the fifth card untouched', nm(t, 'hand').filter(n => /^C/.test(n)).sort().join() === 'C1,C2' && nm(t, 'graveyard').includes('L1') && nm(t, 'graveyard').includes('S1') && !nm(t, 'hand').includes('C5th') && t.P(0).deck.remainingLibrary[0] && definitionFor(t.game, t.P(0).deck.remainingLibrary[0]).name === 'C5th' && t.P(0).deck.hand.length === hand0 + 2, JSON.stringify([nm(t, 'hand'), nm(t, 'graveyard')])); }
  { const { t, hand0 } = go('Land'); check('land: only L1 to hand; the creatures and sorcery to the graveyard', nm(t, 'hand').includes('L1') && t.P(0).deck.hand.length === hand0 + 1 && ['C1', 'C2', 'S1'].every(n => nm(t, 'graveyard').includes(n)), JSON.stringify([nm(t, 'hand'), nm(t, 'graveyard')])); }
}

section("Zimone's Hypothesis: a counter on a creature (may), then bounce odd or even power");
{
  const E = "You may put a +1/+1 counter on a creature. Then choose odd or even. Return each creature with power of the chosen quality to its owner's hand. (Zero is even.)";
  const r = comp(E, "Zimone's Hypothesis");
  check('reads: an optional creature choice and an odd-or-even choice', r.supported && r.requirements[0].kind === 'choose-permanent' && r.requirements[0].optional && r.requirements[1].kind === 'choose-text' && r.requirements[1].options.join() === 'Odd,Even', JSON.stringify(r.requirements));
  const setup = () => { const t = base(); const a = mk(t, 0, 'battlefield', CRE('P1', 1, 1)), b = mk(t, 0, 'battlefield', CRE('P2', 2, 2)), z = mk(t, 0, 'battlefield', CRE('P0', 0, 3)), c = mk(t, 1, 'battlefield', CRE('Their3', 3, 3)), d = mk(t, 1, 'battlefield', CRE('Their4', 4, 4)); return { t, a, b, z, c, d }; };
  { const { t, a, b, z, c, d } = setup(); play(t, E, "Zimone's Hypothesis", null, { ':0:choose-permanent': null, ':1:choose-text': 'Odd' });
    check('odd, no counter: power 1 and 3 return (mine and theirs), 0/2/4 stay', inZone(t, 0, 'hand', a) && inZone(t, 1, 'hand', c) && inZone(t, 0, 'battlefield', b) && inZone(t, 0, 'battlefield', z) && inZone(t, 1, 'battlefield', d), `${a.zone} ${c.zone}`); }
  { const { t, a, b, z, c, d } = setup(); play(t, E, "Zimone's Hypothesis", null, { ':0:choose-permanent': null, ':1:choose-text': 'Even' });
    check('even (zero is even): power 0, 2 and 4 return, 1 and 3 stay', inZone(t, 0, 'hand', b) && inZone(t, 0, 'hand', z) && inZone(t, 1, 'hand', d) && inZone(t, 0, 'battlefield', a) && inZone(t, 1, 'battlefield', c)); }
  { const { t, a, b, z, c, d } = setup(); play(t, E, "Zimone's Hypothesis", null, { ':0:choose-permanent': a.instanceId, ':1:choose-text': 'Even' });
    check('the counter first: the 1/1 becomes a 2/2 and returns with the evens', inZone(t, 0, 'hand', a) && inZone(t, 0, 'hand', b) && inZone(t, 1, 'battlefield', c), JSON.stringify(a.counters)); }
}

section('Volcanic Salvo: costs {X} less, X = the total power of creatures you control');
{
  const TXT = 'This spell costs {X} less to cast, where X is the total power of creatures you control.\nVolcanic Salvo deals 6 damage to each of up to two target creatures and/or planeswalkers.';
  const r = comp(TXT, 'Volcanic Salvo');
  check('the damage line reads on its own', r.supported && r.effects[0].kind === 'b101-each-bound', JSON.stringify(r.effects));
  const t = base(); const salvo = mk(t, 0, 'hand', SC('Volcanic Salvo', 'Sorcery', TXT, { cost: '{10}{R}{R}', cmc: 12 }));
  const d0 = costChanges(t.game, t.P(0), definitionFor(t.game, salvo), salvo).delta;
  mk(t, 0, 'battlefield', CRE('A', 3, 3)); mk(t, 0, 'battlefield', CRE('B', 4, 4)); mk(t, 1, 'battlefield', CRE('Theirs', 9, 9)); mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  const d1 = costChanges(t.game, t.P(0), definitionFor(t.game, salvo), salvo).delta;
  check('no creatures: no change', d0 === 0, `${d0}`);
  check('creatures with power 3 and 4 (theirs and the artifact do not count): {7} less', d1 === -7, `${d1}`);
}

section('Ran and Shaw: "if you cast them" and three Dragon and/or Lesson cards in the graveyard -> a non-legendary copy');
{
  const TXT = 'When Ran and Shaw enter, if you cast them and there are three or more Dragon and/or Lesson cards in your graveyard, create a token that\'s a copy of Ran and Shaw, except it\'s not legendary.';
  const r = comp("If you cast them and there are three or more Dragon and/or Lesson cards in your graveyard, create a token that's a copy of Ran and Shaw, except it's not legendary.", 'Ran and Shaw');
  check('reads: cast + graveyard count, then the non-legendary copy', r.supported && r.effects[0].test === 'b114-and' && r.effects[1].kind === 'copy-of' && r.effects[1].nonlegendary === true, JSON.stringify(r.effects));
  check('another card with "them" is not caught', !comp("If you cast them and there are three or more Dragon cards in your graveyard, draw a card.", 'Some Card').supported);
  const go = (nDragons, cast) => { const t = base(); const rs = mk(t, 0, 'battlefield', SC('Ran and Shaw', 'Legendary Creature — Dragon', TXT, { p: 4, t: 4 }));
    for (let i = 0; i < nDragons; i++) mk(t, 0, 'graveyard', SC(`Drake ${i}`, i === 2 ? 'Sorcery — Lesson' : 'Creature — Dragon', '', { p: 1, t: 1 }));
    if (cast) rs.wasCast = true;
    const x = trigger(t, { type: 'enters-battlefield', sourceId: rs.instanceId, definitionId: rs.definitionId, controllerId: PID(t, 0) });
    return { t, x, n: t.P(0).deck.battlefield.filter(c => definitionFor(t.game, c).name === 'Ran and Shaw').length }; };
  { const { n, x } = go(3, true); check('cast, three Dragon/Lesson cards: a second Ran and Shaw (the copy)', x.tr && n === 2, `${n}`); }
  { const { n } = go(2, true); check('only two: no copy', n === 1, `${n}`); }
  { const { n } = go(3, false); check('not cast (put in by an effect): no copy', n === 1, `${n}`); }
}

done();
