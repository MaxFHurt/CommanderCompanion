// Phase 14 batch 40 (agent B): Ratadrabik of Urborg, Astral Dragon, Fangs of Kalonia, Spectacular Showdown, Teferi's Time Twist,
// Thousand-Faced Shadow, Ilharg the Raze-Boar, Sovereign Okinec Ahau. Each wording is played through the real engine.   node tests/node/b222.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(22);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', collector_number: String(uid), layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b222-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const def = (t, c) => definitionFor(t.game, c);
const pw = (t, c) => effectivePower(c, def(t, c), t.game);
const cnt = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const tokens = t => bf(t, 0).filter(c => c.token);
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const autoOf = (name, oracle, type = 'Creature — Test', extra = {}) => analyzeDefinitionSupport(scryfallToDefinition({ ...SC(name, type, oracle, { p: 2, t: 2 }), ...extra })).fullyAutomated;
function play(t, text, name, src, answers = {}, pre = {}) {
  const r = comp(text, name), bindings = { sourceId: src ? src.instanceId : null, onEvent: e => queueTriggers(t.game, e), ...pre };
  const ask = (key, build) => { const b = build(); const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k)); if (a) return typeof a[1] === 'function' ? a[1](b) : a[1]; if (b.kind === 'confirm') return true; return b.options[0].id; };
  gatherRequirements(t.game, { player: t.P(0), sourceName: name }, r.requirements, bindings, ask, 'k');
  applyEffects(t.game, t.P(0).playerId, r.effects, bindings);
  return { r, bindings };
}

section('Ratadrabik of Urborg: a non-legendary 2/2 black Zombie copy of the legendary creature that died');
{
  const txt = "create a token that's a copy of that creature, except it's not legendary and it's a 2/2 black Zombie in addition to its other colors and types.";
  check('compiles', comp(txt, 'Ratadrabik of Urborg').supported, JSON.stringify(comp(txt)));
  const t = base();
  const rat = mk(t, 0, 'battlefield', SC('Ratadrabik of Urborg', 'Legendary Creature — Zombie Wizard', 'Whenever another legendary creature you control dies, ' + txt, { p: 3, t: 3, colors: ['B'] }));
  const leg = mk(t, 0, 'battlefield', SC('Big Elf', 'Legendary Creature — Elf Druid', 'Vigilance', { p: 5, t: 6, colors: ['G'], keywords: ['Vigilance'] }));
  const plain = mk(t, 0, 'battlefield', SC('Plain Elf', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] }));
  moveCard(t.game, plain.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('a non-legendary creature dying does not trigger it', !(t.game.pendingTriggers || []).some(r => r.sourceId === rat.instanceId));
  moveCard(t.game, leg.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const row = (t.game.pendingTriggers || []).find(r => r.sourceId === rat.instanceId);
  check('a legendary creature dying triggers it', !!row);
  const b = triggerBindings(t.game, row);
  applyEffects(t.game, t.P(0).playerId, comp(txt, 'Ratadrabik of Urborg').effects, { ...b, onEvent: e => queueTriggers(t.game, e) });
  const tk = tokens(t);
  check('one token', tk.length === 1, String(tk.length));
  const d = tk[0] && def(t, tk[0]);
  check('it is a copy of the dead creature (name), not legendary', d?.name === 'Big Elf' && !/Legendary/.test(d.typeLine), JSON.stringify(d?.typeLine));
  check('it is also a Zombie, 2/2, black, with the copied Vigilance', /Zombie/.test(d?.typeLine) && /Elf/.test(d?.typeLine) && pw(t, tk[0]) === 2 && String(d.toughness) !== '6' && hasKeyword(tk[0], d, 'Vigilance', t.game), JSON.stringify([d?.typeLine, d?.power, d?.toughness, d?.colors]));
  check('colours: black in addition to green', (d?.colors || []).includes('B') && (d?.colors || []).includes('G'), JSON.stringify(d?.colors));
  check('a Zombie rider needs a real creature type', !comp("Create a token that's a copy of that creature, except it's not legendary and it's a 2/2 black Zomb in addition to its other colors and types.").supported);
}

section("Astral Dragon: two 3/3 flying Dragon copies of a noncreature permanent");
{
  const txt = "create two tokens that are copies of target noncreature permanent, except they're 3/3 Dragon creatures in addition to their other types, and they have flying.";
  const t = base();
  const art = mk(t, 1, 'battlefield', SC('Fancy Relic', 'Artifact', '{T}: Add {C}.'));
  const { r } = play(t, txt, 'Astral Dragon', null, { target: () => art.instanceId });
  check('the requirement is a noncreature permanent', r.requirements.length === 1 && /noncreature/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const tk = tokens(t);
  check('two tokens (mine)', tk.length === 2, String(tk.length));
  const d = tk[0] && def(t, tk[0]);
  check('copies of the relic: name, artifact creature Dragon', d?.name === 'Fancy Relic' && /Artifact/.test(d.typeLine) && /Creature/.test(d.typeLine) && /Dragon/.test(d.typeLine), JSON.stringify(d?.typeLine));
  check('3/3 with flying', tk.every(c => pw(t, c) === 3 && def(t, c).toughness === '3' && hasKeyword(c, def(t, c), 'Flying', t.game)), JSON.stringify([d?.power, d?.toughness, d?.keywords]));
  check('the original relic is unchanged', !/Creature/.test(def(t, art).typeLine));
  const ench = mk(t, 1, 'battlefield', SC('Sigil', 'Enchantment', ''));
  const t2 = base(); const en2 = mk(t2, 1, 'battlefield', SC('Sigil', 'Enchantment', ''));
  play(t2, txt, 'Astral Dragon', null, { target: () => en2.instanceId });
  check('an enchantment copy becomes an Enchantment Creature — Dragon', /Enchantment/.test(def(t2, tokens(t2)[0]).typeLine) && /Creature/.test(def(t2, tokens(t2)[0]).typeLine));
  check('a creature target is not offered by the scope', /noncreature/.test(comp(txt).requirements[0].scope));
}

section('Fangs of Kalonia: a +1/+1 counter, then double the counters');
{
  const one = 'Put a +1/+1 counter on target creature you control, then double the number of +1/+1 counters on each creature that had a +1/+1 counter put on it this way.';
  const each = one.replace('target creature you control', 'each creature you control');
  check('both compile', comp(one, 'Fangs of Kalonia').supported && comp(each, 'Fangs of Kalonia').supported);
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })), f = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
  a.counters = { '+1/+1': 3 }; b.counters = { '+1/+1': 2 };
  play(t, one, 'Fangs of Kalonia', null, { target: () => a.instanceId });
  check('target with 3: gets 1 then doubles to 8', cnt(a) === 8, String(cnt(a)));
  check('other creatures are untouched', cnt(b) === 2 && cnt(f) === 0);
  const t2 = base();
  const c = mk(t2, 0, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 })), d = mk(t2, 0, 'battlefield', SC('D', 'Creature — Bear', '', { p: 2, t: 2 })), e = mk(t2, 1, 'battlefield', SC('E', 'Creature — Bear', '', { p: 2, t: 2 }));
  const land = mk(t2, 0, 'battlefield', SC('Forest', 'Land'));
  c.counters = { '+1/+1': 1 }; e.counters = { '+1/+1': 4 };
  play(t2, each, 'Fangs of Kalonia', null);
  check('overload: C 1 -> 2 -> 4, D 0 -> 1 -> 2', cnt(c) === 4 && cnt(d) === 2, `${cnt(c)} ${cnt(d)}`);
  check('overload: opponent creature and land untouched', cnt(e) === 4 && cnt(land) === 0);
}

section('Spectacular Showdown: a double strike counter, then goad');
{
  const one = 'Put a double strike counter on target creature, then goad each creature that had a double strike counter put on it this way.';
  const each = one.replace('target creature,', 'each creature,');
  check('both compile', comp(one, 'Spectacular Showdown').supported && comp(each, 'Spectacular Showdown').supported);
  const t = base();
  const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 }));
  play(t, one, 'Spectacular Showdown', null, { target: () => a.instanceId });
  const goaded = c => (c.temporaryEffects || []).some(x => x.kind === 'goad');
  check('target: has a double strike counter, goaded', cnt(a, 'double strike') === 1 && goaded(a) && hasKeyword(a, def(t, a), 'Double strike', t.game));
  check('other creature: neither', cnt(b, 'double strike') === 0 && !goaded(b));
  const t2 = base();
  const c = mk(t2, 0, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 })), d = mk(t2, 1, 'battlefield', SC('D', 'Creature — Bear', '', { p: 2, t: 2 })), l = mk(t2, 1, 'battlefield', SC('Forest', 'Land'));
  play(t2, each, 'Spectacular Showdown', null);
  check('overload: every creature gets a counter and is goaded, the land does not', [c, d].every(x => cnt(x, 'double strike') === 1 && goaded(x)) && cnt(l, 'double strike') === 0 && !goaded(l));
}

section("Teferi's Time Twist: back at the next end step, +1/+1 counter only as a creature");
{
  const txt = "Exile target permanent you control. Return that card to the battlefield under its owner's control at the beginning of the next end step. If it enters as a creature, it enters with an additional +1/+1 counter on it.";
  check('compiles', comp(txt, "Teferi's Time Twist").supported);
  const t = base();
  const cr = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), ar = mk(t, 0, 'battlefield', SC('Relic', 'Artifact', ''));
  cr.counters = { '+1/+1': 2, charge: 1 };
  play(t, txt, "Teferi's Time Twist", null, { target: () => cr.instanceId });
  check('the creature is exiled now', t.P(0).deck.exile.some(c => c.instanceId === cr.instanceId) && !bf(t, 0).some(c => c.instanceId === cr.instanceId));
  check('a delayed return is waiting', (t.game.delayedTriggers || []).length === 1);
  const dt = t.game.delayedTriggers[0];
  applyEffects(t.game, t.P(0).playerId, dt.effects, { sourceId: dt.sourceId || null, ...(dt.bindings || {}), onEvent: e => queueTriggers(t.game, e) });
  const back = bf(t, 0).find(c => c.instanceId === cr.instanceId);
  check('it returns with exactly one +1/+1 counter (old counters are gone)', !!back && cnt(back) === 1 && cnt(back, 'charge') === 0, JSON.stringify(back?.counters));
  const t2 = base(); const ar2 = mk(t2, 0, 'battlefield', SC('Relic', 'Artifact', ''));
  play(t2, txt, "Teferi's Time Twist", null, { target: () => ar2.instanceId });
  const dt2 = t2.game.delayedTriggers[0];
  applyEffects(t2.game, t2.P(0).playerId, dt2.effects, { sourceId: dt2.sourceId || null, ...(dt2.bindings || {}), onEvent: e => queueTriggers(t2.game, e) });
  const back2 = bf(t2, 0).find(c => c.instanceId === ar2.instanceId);
  check('a noncreature artifact returns with no counter', !!back2 && cnt(back2) === 0);
  const t3 = base(); const ac = mk(t3, 0, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 1, t: 1 }));
  play(t3, txt, "Teferi's Time Twist", null, { target: () => ac.instanceId });
  const dt3 = t3.game.delayedTriggers[0];
  applyEffects(t3.game, t3.P(0).playerId, dt3.effects, { sourceId: dt3.sourceId || null, ...(dt3.bindings || {}), onEvent: e => queueTriggers(t3.game, e) });
  check('an artifact creature gets the counter', cnt(bf(t3, 0).find(c => c.instanceId === ac.instanceId)) === 1);
}

section('Thousand-Faced Shadow: the copy enters tapped and attacking');
{
  const txt = "create a token that's a copy of another target attacking creature. The token enters tapped and attacking.";
  check('compiles', comp(txt, 'Thousand-Faced Shadow').supported);
  const t = base(); const foe = t.P(1).playerId;
  const sh = mk(t, 0, 'battlefield', SC('Thousand-Faced Shadow', 'Creature — Human Ninja', '', { p: 3, t: 3 }));
  const ally = mk(t, 0, 'battlefield', SC('Ally', 'Creature — Bear', '', { p: 4, t: 4 })), idle = mk(t, 0, 'battlefield', SC('Idle', 'Creature — Bear', '', { p: 4, t: 4 }));
  t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: sh.instanceId, defenderId: foe }, { playerId: t.P(0).playerId, instanceId: ally.instanceId, defenderId: foe }], defenders: [foe] };
  const { r } = play(t, txt, 'Thousand-Faced Shadow', sh, { target: () => ally.instanceId });
  check('the "if it\'s attacking" form compiles', comp("if it's attacking, " + txt.replace(/^create/, 'create')).supported);
  check('target scope: another attacking creature', r.requirements.length === 1 && /attacking/.test(r.requirements[0].scope) && r.requirements[0].notSource, JSON.stringify(r.requirements));
  const tk = tokens(t);
  check('one token, a copy of the Ally, tapped', tk.length === 1 && def(t, tk[0]).name === 'Ally' && !!tk[0].tapped, JSON.stringify(tk.map(c => def(t, c).name)));
  check('and attacking the same player', t.game.combatState.attackers.some(a => a.instanceId === tk[0].instanceId && a.defenderId === foe));
}

section('Ilharg, the Raze-Boar: a creature card from hand attacks, then returns to hand at the end step');
{
  const txt = 'you may put a creature card from your hand onto the battlefield tapped and attacking. Return that creature to your hand at the beginning of the next end step.';
  check('compiles', comp(txt, 'Ilharg, the Raze-Boar').supported);
  const t = base(); const foe = t.P(1).playerId;
  const il = mk(t, 0, 'battlefield', SC('Ilharg, the Raze-Boar', 'Legendary Creature — Boar God', '', { p: 6, t: 6 }));
  const bear = mk(t, 0, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), spell = mk(t, 0, 'hand', SC('Bolt', 'Instant'));
  t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: il.instanceId, defenderId: foe }], defenders: [foe] };
  let offered = [];
  play(t, txt.replace(/^you may /, ''), 'Ilharg, the Raze-Boar', il, { 'choose-one': b => { offered = b.options.map(o => o.id); return bear.instanceId; } });
  check('only creature cards are offered', offered.includes(bear.instanceId) && !offered.includes(spell.instanceId), JSON.stringify(offered));
  check('the Bear is on the battlefield tapped and attacking', bf(t, 0).some(c => c.instanceId === bear.instanceId && c.tapped) && t.game.combatState.attackers.some(a => a.instanceId === bear.instanceId));
  check('one delayed return is set', (t.game.delayedTriggers || []).length === 1);
  const dt = t.game.delayedTriggers[0];
  applyEffects(t.game, t.P(0).playerId, dt.effects, { sourceId: dt.sourceId || il.instanceId, ...(dt.bindings || {}), eventCard: il.instanceId });
  check('at the end step the Bear (only) returns to hand; Ilharg stays', t.P(0).deck.hand.some(c => c.instanceId === bear.instanceId) && bf(t, 0).some(c => c.instanceId === il.instanceId) && !bf(t, 0).some(c => c.instanceId === bear.instanceId));
  // nothing chosen: nothing is returned, and Ilharg is not bounced
  const t2 = base(); const il2 = mk(t2, 0, 'battlefield', SC('Ilharg, the Raze-Boar', 'Legendary Creature — Boar God', '', { p: 6, t: 6 }));
  t2.game.phase = 'declare-attackers'; t2.game.combatState = { attackers: [{ playerId: t2.P(0).playerId, instanceId: il2.instanceId, defenderId: t2.P(1).playerId }], defenders: [t2.P(1).playerId] };
  try { play(t2, txt.replace(/^you may /, ''), 'Ilharg, the Raze-Boar', il2); } catch { /* nothing to choose */ }
  const dts = t2.game.delayedTriggers || [];
  for (const dt of dts) applyEffects(t2.game, t2.P(0).playerId, dt.effects, { sourceId: il2.instanceId, eventCard: il2.instanceId });
  check('with no creature in hand Ilharg stays on the battlefield', bf(t2, 0).some(c => c.instanceId === il2.instanceId));
  // the creature died meanwhile: it is not returned from the graveyard
  const t3 = base(); const il3 = mk(t3, 0, 'battlefield', SC('Ilharg, the Raze-Boar', 'Legendary Creature — Boar God', '', { p: 6, t: 6 }));
  const bear3 = mk(t3, 0, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t3.game.phase = 'declare-attackers'; t3.game.combatState = { attackers: [{ playerId: t3.P(0).playerId, instanceId: il3.instanceId, defenderId: t3.P(1).playerId }], defenders: [t3.P(1).playerId] };
  play(t3, txt.replace(/^you may /, ''), 'Ilharg, the Raze-Boar', il3, { 'choose-one': () => bear3.instanceId });
  moveCard(t3.game, bear3.instanceId, 'graveyard', {});
  for (const dt of t3.game.delayedTriggers || []) applyEffects(t3.game, t3.P(0).playerId, dt.effects, { sourceId: il3.instanceId, eventCard: il3.instanceId });
  check('a Bear that already died stays in the graveyard', t3.P(0).deck.graveyard.some(c => c.instanceId === bear3.instanceId) && !t3.P(0).deck.hand.some(c => c.instanceId === bear3.instanceId));
}

section('Sovereign Okinec Ahau: counters equal to the power above base power');
{
  const txt = "for each creature you control with power greater than that creature's base power, put a number of +1/+1 counters on that creature equal to the difference.";
  check('compiles', comp(txt, 'Sovereign Okinec Ahau').supported);
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 3, t: 3 })), c = mk(t, 0, 'battlefield', SC('C', 'Creature — Bear', '', { p: 4, t: 4 })), f = mk(t, 1, 'battlefield', SC('F', 'Creature — Bear', '', { p: 1, t: 1 }));
  a.counters = { '+1/+1': 2 };
  applyEffects(t.game, t.P(0).playerId, comp('Target creature gets +3/+0 until end of turn.').effects, { sourceId: null, target0: b.instanceId });
  f.counters = { '+1/+1': 5 };
  applyEffects(t.game, t.P(0).playerId, comp(txt).effects, { sourceId: null });
  check('A (power 4, base 2): +2 counters', cnt(a) === 4, String(cnt(a)));
  check('B (pumped +3): +3 counters', cnt(b) === 3, String(cnt(b)) + ' ' + pw(t, b));
  check('C at base power: no counters; an opponent creature: none', cnt(c) === 0 && cnt(f) === 5);
}

section('Raging Ravine: until end of turn a 3/3 creature that grows when it attacks');
{
  const txt = 'Until end of turn, this land becomes a 3/3 red and green Elemental creature with "Whenever this creature attacks, put a +1/+1 counter on it." It\'s still a land.';
  const t = base(); const foe = t.P(1).playerId;
  const rav = mk(t, 0, 'battlefield', SC('Raging Ravine', 'Land', ''));
  play(t, txt, 'Raging Ravine', rav);
  const d = def(t, rav);
  check('it is a 3/3 Elemental creature land', /Creature/.test(d.typeLine) && /Land/.test(d.typeLine) && /Elemental/.test(d.typeLine) && pw(t, rav) === 3, JSON.stringify(d.typeLine));
  queueTriggers(t.game, { type: 'attacks', sourceId: rav.instanceId, controllerId: t.P(0).playerId, defenderId: foe });
  const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === rav.instanceId);
  check('the granted attack trigger fires', rows.length === 1, String(rows.length));
  if (rows[0]) { applyEffects(t.game, t.P(0).playerId, comp('Put a +1/+1 counter on it.').effects, triggerBindings(t.game, rows[0])); check('and puts a +1/+1 counter on the Ravine', cnt(rav) === 1, String(cnt(rav))); }
  // a different land never triggered
  const t2 = base(); const other = mk(t2, 0, 'battlefield', SC('Plains', 'Land', '')); const rav2 = mk(t2, 0, 'battlefield', SC('Raging Ravine', 'Land', ''));
  play(t2, txt, 'Raging Ravine', rav2);
  check('only the animated land has the ability', !(def(t2, other).oracleText || '').includes('Whenever'), JSON.stringify(def(t2, other).oracleText));
}

section('Vorpal Sword: the Equipment gains the lose-the-game trigger until end of turn');
{
  const txt = 'Until end of turn, this Equipment gains "Whenever equipped creature deals combat damage to a player, that player loses the game."';
  const t = base(); const foe = t.P(1).playerId;
  const sw = mk(t, 0, 'battlefield', SC('Vorpal Sword', 'Artifact — Equipment', 'Equipped creature gets +2/+0 and has deathtouch.'));
  const cr = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); sw.attachedTo = cr.instanceId;
  const ev = { type: 'combat-damage-player', sourceId: cr.instanceId, controllerId: t.P(0).playerId, playerId: foe, targetPlayerId: foe, amount: 2 };
  queueTriggers(t.game, ev);
  check('before the ability: the Sword has no trigger', !(t.game.pendingTriggers || []).some(r => r.sourceId === sw.instanceId));
  t.game.pendingTriggers = [];
  play(t, txt, 'Vorpal Sword', sw);
  queueTriggers(t.game, ev);
  const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === sw.instanceId);
  check('after it: one trigger when the equipped creature hits a player', rows.length === 1, String(rows.length));
  if (rows[0]) { const b = triggerBindings(t.game, rows[0]); check('"that player" is the damaged player', b.eventPlayer === foe, JSON.stringify(b.eventPlayer)); }
}

section('Kogla and Yidaro: destroy up to one, shuffle itself in from the graveyard, draw');
{
  const txt = 'Destroy up to one target artifact or enchantment. Shuffle this card into your library from your graveyard, then draw a card.';
  const t = base(); top(t, 0, [SC('Top', 'Land')]);
  const art = mk(t, 1, 'battlefield', SC('Relic', 'Artifact', ''));
  const kogla = mk(t, 0, 'graveyard', SC('Kogla and Yidaro', 'Legendary Creature — Dog Elemental', '', { p: 6, t: 6 }));
  const h0 = t.P(0).deck.hand.length;
  play(t, txt, 'Kogla and Yidaro', kogla, { target: () => art.instanceId });
  check('the artifact is destroyed', !bf(t, 1).some(c => c.instanceId === art.instanceId));
  check('Kogla left the graveyard for the library (or the hand if drawn)', !t.P(0).deck.graveyard.some(c => c.instanceId === kogla.instanceId) && (t.P(0).deck.remainingLibrary.some(c => c.instanceId === kogla.instanceId) || t.P(0).deck.hand.some(c => c.instanceId === kogla.instanceId)));
  check('one card drawn', t.P(0).deck.hand.length === h0 + 1, `${h0} -> ${t.P(0).deck.hand.length}`);
  // Kogla not in the graveyard (already gone): still destroys and draws, nothing shuffled
  const t2 = base(); const kog2 = mk(t2, 0, 'exile', SC('Kogla and Yidaro', 'Legendary Creature — Dog Elemental', '', { p: 6, t: 6 }));
  const libN = t2.P(0).deck.remainingLibrary.length;
  play(t2, txt, 'Kogla and Yidaro', kog2, { target: () => null });
  check('card elsewhere: not pulled into the library', t2.P(0).deck.exile.some(c => c.instanceId === kog2.instanceId));
}

section('Gisa, Glorious Resurrector: the creature cards exiled with it return with decayed');
{
  const txt = 'Put all creature cards exiled with Gisa onto the battlefield under your control. They gain decayed.';
  const t = base();
  const gisa = mk(t, 0, 'battlefield', SC('Gisa, Glorious Resurrector', 'Legendary Creature — Human Cleric', '', { p: 4, t: 4 }));
  const c1 = mk(t, 1, 'exile', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 })), l1 = mk(t, 1, 'exile', SC('Dead Land', 'Land')), other = mk(t, 1, 'exile', SC('Other Exile', 'Creature — Bear', '', { p: 2, t: 2 }));
  for (const c of [c1, l1]) c.exiledBy = gisa.instanceId; gisa.linkedExile = [c1.instanceId, l1.instanceId];
  check('compiles', comp(txt, 'Gisa, Glorious Resurrector').supported, JSON.stringify(comp(txt, 'Gisa, Glorious Resurrector')));
  play(t, txt, 'Gisa, Glorious Resurrector', gisa);
  const back = bf(t, 0).find(c => c.instanceId === c1.instanceId);
  check('the exiled creature card returns under my control with decayed', !!back && /Decayed/.test(def(t, back).oracleText || ''), JSON.stringify(def(t, c1)?.oracleText));
  check('the land and the unlinked creature stay in exile', t.P(1).deck.exile.some(c => c.instanceId === l1.instanceId) && t.P(1).deck.exile.some(c => c.instanceId === other.instanceId));
  check('without the second sentence the creature would not have decayed (other cards untouched)', !/Decayed/.test(def(t, gisa).oracleText || ''));
}

section('Howlsquad Heavy: the new Goblin token attacks this combat if able');
{
  const t = base();
  { applyEffects(t.game, t.P(0).playerId, comp('Create a 1/1 red Goblin creature token. That token attacks this combat if able.').effects, { sourceId: null }); }
  const g = tokens(t)[0];
  check('one token with the must-attack restriction (no haste of its own)', tokens(t).length === 1 && (g.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'must-attack') && !hasKeyword(g, def(t, g), 'Haste', t.game), JSON.stringify(g.temporaryEffects));
}

section('Wrenn and Seven: the Treefolk the size of the lands, and the no-maximum-hand-size emblem');
{
  const tf = "Create a green Treefolk creature token with reach and \"This token's power and toughness are each equal to the number of lands you control.\"";
  const t = base();
  mk(t, 0, 'battlefield', SC('Forest', 'Land')); mk(t, 0, 'battlefield', SC('Forest', 'Land')); mk(t, 0, 'battlefield', SC('Forest', 'Land'));
  play(t, tf, 'Wrenn and Seven', null);
  const tk = tokens(t)[0];
  check('one green Treefolk with reach, power = lands (3)', !!tk && /Treefolk/.test(def(t, tk).typeLine) && hasKeyword(tk, def(t, tk), 'Reach', t.game) && pw(t, tk) === 3, tk && String(pw(t, tk)));
  mk(t, 0, 'battlefield', SC('Forest', 'Land'));
  check('and it grows with the lands (4)', pw(t, tk) === 4, String(pw(t, tk)));
  const em = 'Return all permanent cards from your graveyard to your hand. You get an emblem with "You have no maximum hand size."';
  const t2 = base(); const g1 = mk(t2, 0, 'graveyard', SC('Relic', 'Artifact')), g2 = mk(t2, 0, 'graveyard', SC('Bolt', 'Instant'));
  play(t2, em, 'Wrenn and Seven', null);
  check('-8: the permanent card returns to hand, the instant stays', t2.P(0).deck.hand.some(c => c.instanceId === g1.instanceId) && t2.P(0).deck.graveyard.some(c => c.instanceId === g2.instanceId));
  check('and I have no maximum hand size, with an emblem', !!t2.P(0).noMaxHandSize && (t2.P(0).emblems || []).length === 1);
  check('the opponent does not', !t2.P(1).noMaxHandSize);
  check('another emblem text is not read here', !comp('You get an emblem with "You may play lands and cast permanent spells from your graveyard."').supported);
}

section('Toph, Hardheaded Teacher: earthbend 1, +1 more counter if the spell is a Lesson');
{
  const txt = 'Earthbend 1. If that spell is a Lesson, put an additional +1/+1 counter on that land.';
  const go = typeLine => {
    const t = base(); const land = mk(t, 0, 'battlefield', SC('Forest', 'Land')), sp = mk(t, 0, 'hand', SC('Spell', typeLine));
    play(t, txt, 'Toph, Hardheaded Teacher', null, { target: () => land.instanceId }, { eventCard: sp.instanceId, eventTypeLine: typeLine });
    return cnt(land);
  };
  check('a Lesson: two counters', go('Sorcery — Lesson') === 2, String(go('Sorcery — Lesson')));
  check('a Lesson that is also an instant: two counters', go('Instant — Lesson') === 2);
  check('any other spell: one counter', go('Sorcery') === 1 && go('Creature — Bear') === 1);
}

section('whole cards read automatically');
check("Astral Dragon: fully automated", autoOf('Astral Dragon', "Flying\nProject Image — When this creature enters, create two tokens that are copies of target noncreature permanent, except they're 3/3 Dragon creatures in addition to their other types, and they have flying.", 'Creature — Dragon'));
check("Teferi's Time Twist: fully automated", autoOf("Teferi's Time Twist", "Exile target permanent you control. Return that card to the battlefield under its owner's control at the beginning of the next end step. If it enters as a creature, it enters with an additional +1/+1 counter on it.", 'Instant'));
{ // the conditional form: the Shadow itself must be attacking
  const txt = "if it's attacking, create a token that's a copy of another target attacking creature. The token enters tapped and attacking.";
  const t = base(); const foe = t.P(1).playerId;
  const sh = mk(t, 0, 'battlefield', SC('Thousand-Faced Shadow', 'Creature — Human Ninja', '', { p: 3, t: 3 })), ally = mk(t, 0, 'battlefield', SC('Ally', 'Creature — Bear', '', { p: 4, t: 4 }));
  t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: ally.instanceId, defenderId: foe }], defenders: [foe] };
  play(t, txt, 'Thousand-Faced Shadow', sh, { target: () => ally.instanceId });
  check('Shadow not attacking: no token', tokens(t).length === 0);
  t.game.combatState.attackers.push({ playerId: t.P(0).playerId, instanceId: sh.instanceId, defenderId: foe });
  play(t, txt, 'Thousand-Faced Shadow', sh, { target: () => ally.instanceId });
  check('Shadow attacking: the token is made, attacking', tokens(t).length === 1 && t.game.combatState.attackers.some(a => a.instanceId === tokens(t)[0].instanceId));
}
done();
